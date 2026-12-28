import { beforeEach, describe, expect, it, vi } from "vitest";
import { PRODUCT_COLOR_SCHEMES } from "../shared/productColors";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./auditDb", () => ({ recordAuditEventSafely: vi.fn() }));
vi.mock("./storage", () => ({ storagePut: vi.fn() }));
vi.mock("./crystalKnowledge", () => ({
  removeProductKnowledge: vi.fn(),
  syncProductKnowledge: vi.fn(),
  syncProductKnowledgeById: vi.fn(),
}));

import { getDb } from "./db";
import { productRouter } from "./routers/products";

const input = {
  id: "colour-test",
  name: "測試手鍊",
  category: "healing",
  categoryLabel: "療癒系列",
  price: 1500,
  image: "/images/d-design/d001.jpg",
  color: "淡色系" as const,
};

function caller(role = "admin") {
  return productRouter.createCaller({
    user: { id: 1, role },
    req: { headers: {} },
    res: {},
  } as any);
}

let stored: Record<string, unknown>;
beforeEach(() => {
  vi.clearAllMocks();
  stored = { color: "淡色系", secondaryColor: "藍色系" };
  vi.mocked(getDb).mockResolvedValue({
    execute: vi.fn().mockResolvedValue([]),
    select: () => ({ from: () => ({ where: () => Promise.resolve([]) }) }),
    update: () => ({ set: (data: Record<string, unknown>) => ({ where: async () => {
      // Drizzle 忽略 undefined；null 必須確實寫入。
      Object.entries(data).forEach(([key, value]) => { if (value !== undefined) stored[key] = value; });
    } }) }),
  } as any);
});

describe("商品主要與次要色系", () => {
  it.each(PRODUCT_COLOR_SCHEMES)("接受標準主要色系 %s", async (color) => {
    await caller().update({ ...input, color, secondaryColor: null });
    expect(stored.color).toBe(color);
  });

  it("保留次要色系並能清空、重新指定", async () => {
    await caller().update(input);
    expect(stored.secondaryColor).toBe("藍色系");
    await caller().update({ ...input, secondaryColor: null });
    expect(stored.secondaryColor).toBeNull();
    await caller().update({ ...input, secondaryColor: "暖色系" });
    expect(stored.secondaryColor).toBe("暖色系");
    await caller().update({ ...input, secondaryColor: "" });
    expect(stored.secondaryColor).toBeNull();
  });

  it("主要與次要色系可同時留空，也可只指定次要色系", async () => {
    await caller().update({ ...input, color: "", secondaryColor: null });
    expect(stored.color).toBe("");
    expect(stored.secondaryColor).toBeNull();
    await caller().update({ ...input, color: "", secondaryColor: "暖色系" });
    expect(stored.color).toBe("");
    expect(stored.secondaryColor).toBe("暖色系");
  });

  it("拒絕非六種分類與相同主次色系", async () => {
    await expect(caller().update({ ...input, color: "紫色系" as any })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller().update({ ...input, secondaryColor: "粉色" as any })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller().update({ ...input, secondaryColor: "淡色系" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("一般會員不可修改商品色系", async () => {
    await expect(caller("user").update({ ...input, secondaryColor: null })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(stored.secondaryColor).toBe("藍色系");
  });
});

describe("商品圖片來源", () => {
  const driveUrl = "https://drive.google.com/thumbnail?id=image-id&sz=w1600";

  it.each([
    { image: driveUrl },
    { images: ["//drive.usercontent.google.com/download?id=image-id"] },
    { purchaseOptions: [{ id: "standard", label: "標準", price: 1500, image: driveUrl }] },
    { benefits: ['<p>功效</p><img src="https://drive&#46;google.com/file/d/image-id/view">'] },
  ])("拒絕儲存 Drive 圖片 %#", async (fields) => {
    await expect(caller().update({ ...input, ...fields })).rejects.toThrow("商品圖片不能使用 Google Drive 連結");
    expect(getDb).not.toHaveBeenCalled();
  });

  it("接受站內圖片和 Blob 圖片，功效說明仍可附一般 Drive 超連結", async () => {
    const image = "https://store.public.blob.vercel-storage.com/products/bracelet.jpg";
    await caller().update({
      ...input,
      image,
      images: [image, input.image],
      benefits: [`<p><a href="${driveUrl}">檔案</a></p><img src="${image}">`],
    });
    expect(stored).toMatchObject({ image, images: [image, input.image] });
    expect((stored.benefits as string[])[0]).toContain("drive.google.com");
  });
});
