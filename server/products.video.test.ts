import { execFile, execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { BlobNotFoundError, del, head, put } from "@vercel/blob";
import { getPayloadFromClientToken } from "@vercel/blob/client";
import ffmpeg from "ffmpeg-static";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PRODUCT_VIDEO_MAX_BYTES, PRODUCT_VIDEO_UPLOAD_FORMATS } from "../shared/productVideo";
import { getDb } from "./db";
import { productRouter } from "./routers/products";

vi.mock("@vercel/blob", async importOriginal => ({
  ...await importOriginal<typeof import("@vercel/blob")>(),
  head: vi.fn(),
  del: vi.fn(),
  put: vi.fn(),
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

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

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

describe("MOV 自動轉檔", () => {
  const movPath = "product-video-uploads/0f4687bc-2b9a-4281-a481-b88957a1aca9.mov";
  const movUrl = `https://teststore.public.blob.vercel-storage.com/${movPath}`;

  it("將 MOV 的短效上傳憑證限制在暫存路徑及 QuickTime 格式", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_teststore_testsecret");
    const result = await caller().authorizeProductVideoUpload({ format: "mov" });
    expect(result.pathname).toMatch(/^product-video-uploads\/[0-9a-f-]{36}\.mov$/);
    expect(getPayloadFromClientToken(result.token)).toMatchObject({
      pathname: result.pathname,
      allowedContentTypes: ["video/quicktime"],
      maximumSizeInBytes: PRODUCT_VIDEO_UPLOAD_FORMATS.mov.maxBytes,
      allowOverwrite: false,
    });
  });

  it("拒絕會員與外部影片，商品儲存時也拒絕直接引用暫存 MOV", async () => {
    await expect(caller("user").convertProductMov({ url: movUrl })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller().convertProductMov({ url: `https://example.com/${movPath}` })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller().create({ ...product, videoUrl: movUrl })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(head).not.toHaveBeenCalled();
  });

  it("轉換帶旋轉資訊的 HEVC HDR MOV，清除原檔並讓重試取得同一支 MP4", async () => {
    if (!ffmpeg) throw new Error("FFmpeg 未安裝");
    const directory = await mkdtemp(path.join(tmpdir(), "crystal-product-video-test-"));
    try {
      const source = path.join(directory, "source.mov");
      const rotated = path.join(directory, "rotated.mov");
      const output = path.join(directory, "output.mp4");
      execFileSync(ffmpeg, [
        "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=12:duration=0.5",
        "-c:v", "libx265", "-x265-params", "log-level=error:pools=1:frame-threads=1", "-pix_fmt", "yuv420p10le",
        "-color_trc", "arib-std-b67", "-color_primaries", "bt2020", "-colorspace", "bt2020nc", "-tag:v", "hvc1", source,
      ]);
      execFileSync(ffmpeg, ["-v", "error", "-display_rotation", "90", "-i", source, "-c", "copy", rotated]);
      const original = await readFile(rotated);
      const fetchMov = vi.fn(async () => new Response(new Uint8Array(original)));
      vi.stubGlobal("fetch", fetchMov);

      let published: { url: string; pathname: string; contentType: string; size: number } | undefined;
      vi.mocked(head).mockImplementation(async pathname => {
        if (pathname === movPath) return { pathname, url: movUrl, contentType: "video/quicktime", size: original.length } as Awaited<ReturnType<typeof head>>;
        if (published?.pathname === pathname) return published as Awaited<ReturnType<typeof head>>;
        throw new BlobNotFoundError();
      });
      vi.mocked(del).mockResolvedValue();
      vi.mocked(put).mockImplementation(async (pathname, data, options) => {
        expect(pathname).toMatch(/^product-videos\/[0-9a-f]{36}\.mp4$/);
        expect(options).toMatchObject({ contentType: "video/mp4", allowOverwrite: false });
        expect(Buffer.isBuffer(data)).toBe(true);
        await writeFile(output, data as Buffer);
        published = { url: `https://teststore.public.blob.vercel-storage.com/${pathname}`, pathname, contentType: "video/mp4", size: (data as Buffer).length };
        return published as Awaited<ReturnType<typeof put>>;
      });

      const result = await caller().convertProductMov({ url: movUrl });
      expect(result.url).toBe(published?.url);
      expect(fetchMov).toHaveBeenCalledWith(movUrl, expect.objectContaining({ redirect: "error" }));
      expect(del).toHaveBeenCalledWith(movUrl, expect.any(Object));
      const { stderr } = await promisify(execFile)(ffmpeg, ["-hide_banner", "-i", output, "-frames:v", "1", "-f", "null", "-"]);
      expect(stderr).toMatch(/Video: h264.*yuv420p.*bt709.*180x320/);
      await expect(caller().convertProductMov({ url: movUrl })).resolves.toEqual(result);
      expect(put).toHaveBeenCalledTimes(1);
      expect(fetchMov).toHaveBeenCalledTimes(1);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }, 15_000);
});
