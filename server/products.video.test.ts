import { BlobNotFoundError, head } from "@vercel/blob";
import { getPayloadFromClientToken } from "@vercel/blob/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PRODUCT_VIDEO_MAX_BYTES } from "../shared/productVideo";
import { getDb } from "./db";
import { productRouter } from "./routers/products";

vi.mock("@vercel/blob", async importOriginal => ({
  ...await importOriginal<typeof import("@vercel/blob")>(),
  head: vi.fn(),
}));
vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./auditDb", () => ({ recordAuditEventSafely: vi.fn() }));
vi.mock("./crystalKnowledge", () => ({
  removeProductKnowledge: vi.fn(),
  syncProductKnowledge: vi.fn(),
  syncProductKnowledgeById: vi.fn(),
}));

const pathname = "product-videos/0f4687bc-2b9a-4281-a481-b88957a1aca9.mp4";
const url = `https://teststore.public.blob.vercel-storage.com/${pathname}`;
const product = {
  name: "測試手鍊",
  category: "healing",
  categoryLabel: "療癒系列",
  price: 1500,
  image: "/images/d-design/d001.jpg",
  images: ["/images/d-design/d001.jpg"],
};
const values = vi.fn();
const set = vi.fn((_data: Record<string, unknown>) => ({ where: vi.fn() }));

function caller(role = "admin") {
  return productRouter.createCaller({ user: { id: 1, role }, req: { headers: {} }, res: {} } as any);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(head).mockResolvedValue({ pathname, url, contentType: "video/mp4", size: 1024 } as Awaited<ReturnType<typeof head>>);
  vi.mocked(getDb).mockResolvedValue({
    select: () => ({ from: () => ({ where: async () => [] }) }),
    insert: () => ({ values }),
    update: () => ({ set }),
  } as any);
});

afterEach(() => vi.unstubAllEnvs());

describe("商品影片", () => {
  it("只向管理員發出限定路徑、格式、大小及有效期限的上傳憑證", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_teststore_testsecret");
    await expect(caller("user").authorizeProductVideoUpload()).rejects.toMatchObject({ code: "FORBIDDEN" });
    const result = await caller().authorizeProductVideoUpload();
    expect(result.pathname).toMatch(/^product-videos\/[0-9a-f-]{36}\.mp4$/);
    const constraints = getPayloadFromClientToken(result.token);
    expect(constraints).toMatchObject({
      pathname: result.pathname,
      allowedContentTypes: ["video/mp4"],
      maximumSizeInBytes: PRODUCT_VIDEO_MAX_BYTES,
      allowOverwrite: false,
    });
    expect(constraints.validUntil).toBeGreaterThan(Date.now());
    expect(constraints.validUntil).toBeLessThanOrEqual(Date.now() + 5 * 60 * 1000);
  });

  it("新增商品時驗證影片，並獨立儲存照片與影片網址", async () => {
    await caller().create({ ...product, videoUrl: url });
    expect(head).toHaveBeenCalledWith(pathname);
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ image: product.image, images: product.images, videoUrl: url }));
  });

  it("編輯時可更換或移除影片，省略影片欄位時保留原值", async () => {
    const input = { id: "video-test", ...product };
    await caller().update(input);
    expect(set.mock.lastCall?.[0]).not.toHaveProperty("videoUrl");
    await caller().update({ ...input, videoUrl: url });
    expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ videoUrl: url }));
    await caller().update({ ...input, videoUrl: null });
    expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ videoUrl: null }));
    expect(head).toHaveBeenCalledTimes(1);
  });

  it("拒絕外部來源、其他 Blob 商店與不存在的影片", async () => {
    const input = { id: "video-test", ...product };
    await expect(caller().update({ ...input, videoUrl: `https://example.com/${pathname}` })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(head).not.toHaveBeenCalled();
    await expect(caller().update({ ...input, videoUrl: url.replace("teststore", "otherstore") })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    vi.mocked(head).mockRejectedValueOnce(new BlobNotFoundError());
    await expect(caller().update({ ...input, videoUrl: url })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(set).not.toHaveBeenCalled();
  });
});
