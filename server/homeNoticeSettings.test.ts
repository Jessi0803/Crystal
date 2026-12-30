import { MySqlDialect } from "drizzle-orm/mysql-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getDb: vi.fn(), head: vi.fn(), putPublicImage: vi.fn() }));
vi.mock("./db", () => ({ getDb: mocks.getDb }));
vi.mock("./auditDb", () => ({ recordAuditEventSafely: vi.fn() }));
vi.mock("@vercel/blob", () => ({ head: mocks.head, BlobNotFoundError: class extends Error {} }));
vi.mock("./blobStorage", () => ({
  putPublicImage: mocks.putPublicImage,
  BlobUploadError: class extends Error {},
}));

import { BlobNotFoundError } from "@vercel/blob";
import { siteSettingsRouter } from "./routers/siteSettings";

const caller = (role?: "admin" | "user") => siteSettingsRouter.createCaller({
  user: role ? { id: 1, role } : null, req: {}, res: {},
} as Parameters<typeof siteSettingsRouter.createCaller>[0]);
const announcement = { imagePath: null, title: "活動公告", content: "", buttonText: "", buttonHref: "" };
const path = "home-notices/123456-abcdef12.webp";

beforeEach(() => {
  vi.resetAllMocks();
  let saved: string | undefined;
  mocks.getDb.mockResolvedValue({
    select: () => ({ from: () => ({ where: async () => saved ? [{ value: saved }] : [] }) }),
    insert: () => ({
      values: async ({ value }: { value: string }) => {
        if (saved) throw new Error("duplicate", { cause: { code: "ER_DUP_ENTRY" } });
        saved = value;
      },
    }),
    update: () => ({
      set: ({ value }: { value: string }) => ({
        where: async (condition: Parameters<MySqlDialect["sqlToQuery"]>[0]) => {
          if (new MySqlDialect().sqlToQuery(condition).params[1] !== saved) return [{ affectedRows: 0 }];
          saved = value;
          return [{ affectedRows: 1 }];
        },
      }),
    }),
  });
});

describe("homepage notice settings", () => {
  it("only exposes published notices to visitors and protects admin reads, writes, and uploads", async () => {
    for (const visitor of [caller(), caller("user")]) {
      await expect(visitor.homeNotice()).resolves.toBeNull();
      await expect(visitor.adminHomeNotice()).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(visitor.updateHomeNotice({ enabled: false, revision: 0, slides: [] })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(visitor.uploadHomeNoticeImage({ contentType: "image/png", dataBase64: "AA==" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    const admin = caller("admin");
    const saved = await admin.updateHomeNotice({ enabled: true, revision: 0, slides: [announcement] });
    expect(await caller().homeNotice()).toEqual({
      version: 1,
      slides: [{ title: announcement.title, content: "", buttonText: "", buttonHref: "", imageUrl: null }],
    });
    const disabled = await admin.updateHomeNotice({ enabled: false, revision: saved.revision, slides: [announcement] });
    expect(disabled.version).toBe(saved.version);
    expect(await caller().homeNotice()).toBeNull();
    const enabled = await admin.updateHomeNotice({ enabled: true, revision: disabled.revision, slides: [announcement] });
    expect(enabled.version).toBe(saved.version);
  });

  it("coalesces concurrent identical creation, bumps on reorder, and rejects competing updates", async () => {
    const admin = caller("admin");
    const first = { enabled: true, revision: 0, slides: [announcement, { ...announcement, title: "第二組" }] };
    const [one, two] = await Promise.all([admin.updateHomeNotice(first), admin.updateHomeNotice(first)]);
    expect(one).toEqual(two);
    expect(one.revision).toBe(1);
    const reorder = { ...first, slides: first.slides.slice().reverse(), revision: one.revision };
    const outcomes = await Promise.allSettled([
      admin.updateHomeNotice(reorder),
      admin.updateHomeNotice({ ...reorder, slides: [announcement] }),
    ]);
    expect(outcomes.filter(outcome => outcome.status === "fulfilled")).toHaveLength(1);
    expect(outcomes.find(outcome => outcome.status === "rejected")).toMatchObject({ reason: { code: "CONFLICT" } });
    const latest = await admin.adminHomeNotice();
    expect(latest).toMatchObject({ revision: 2, version: 2 });
    await expect(admin.updateHomeNotice({ enabled: latest.enabled, slides: latest.slides, revision: 1 })).resolves.toEqual(latest);
  });

  it("validates slide content, length, link destinations, and image storage", async () => {
    const admin = caller("admin");
    const update = (slides: typeof announcement[]) => admin.updateHomeNotice({ enabled: true, revision: 0, slides });
    await expect(update([])).rejects.toMatchObject({ code: "BAD_REQUEST", message: "啟用前請至少新增一組通知" });
    await expect(update([{ ...announcement, title: " " }])).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(update([{ ...announcement, title: "字".repeat(81) }])).rejects.toMatchObject({ code: "BAD_REQUEST" });
    for (const buttonHref of ["https://example.org/", "//example.org", "javascript:alert(1)", "/.//example.org", "/%2fexample.org", "/api/oauth/line/start"]) {
      await expect(update([{ ...announcement, buttonHref }])).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    mocks.head.mockRejectedValueOnce(new BlobNotFoundError());
    await expect(admin.updateHomeNotice({
      enabled: true, revision: 0, slides: [{ ...announcement, imagePath: path }],
    })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mocks.head.mockResolvedValue({
      pathname: path, size: 1234, contentType: "image/webp", url: `https://store.public.blob.vercel-storage.com/${path}`,
    });
    const saved = await admin.updateHomeNotice({
      enabled: true, revision: 0,
      slides: [{ ...announcement, imagePath: path, buttonHref: "https://goodaytarot.com/products/bracelet?from=notice#details" }],
    });
    expect(saved.slides[0]).toMatchObject({
      buttonHref: "/products/bracelet?from=notice#details",
      imagePath: path,
      imageUrl: `https://store.public.blob.vercel-storage.com/${path}`,
    });
  });

  it("checks uploaded content type and canonical base64 before storing", async () => {
    const admin = caller("admin");
    await expect(admin.uploadHomeNoticeImage({ contentType: "image/png", dataBase64: "AA==" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/Wr0AAAAASUVORK5CYII=";
    mocks.putPublicImage.mockResolvedValue({ pathname: path });
    await expect(admin.uploadHomeNoticeImage({ contentType: "image/png", dataBase64: png })).resolves.toEqual({ imagePath: path });
    expect(mocks.putPublicImage).toHaveBeenCalledWith("home-notices", Buffer.from(png, "base64"), "image/png");
  });
});
