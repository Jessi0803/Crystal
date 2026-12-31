import { createHash, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { BlobNotFoundError, del, head, put } from "@vercel/blob";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { PRODUCT_VIDEO_CONTENT_TYPE, PRODUCT_VIDEO_MAX_BYTES, PRODUCT_VIDEO_UPLOAD_FORMATS, type ProductVideoUploadFormat } from "@shared/productVideo";
import { isBlobConfigured } from "./blobStorage";
import { transcodeProductMov } from "./productVideoTranscode";

const PRODUCT_VIDEO_FOLDER = "product-videos";
const PRODUCT_MOV_UPLOAD_FOLDER = "product-video-uploads";
export const PRODUCT_VIDEO_URL_PATTERN = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/product-videos\/[0-9a-f-]{36}\.mp4$/;
export const PRODUCT_MOV_URL_PATTERN = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/product-video-uploads\/[0-9a-f-]{36}\.mov$/;

export async function authorizeProductVideoUpload(format: ProductVideoUploadFormat = "mp4") {
  if (!isBlobConfigured()) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "此環境尚未設定影片上傳" });
  }
  const isMov = format === "mov";
  const { contentType, maxBytes } = PRODUCT_VIDEO_UPLOAD_FORMATS[format];
  const folder = isMov ? PRODUCT_MOV_UPLOAD_FOLDER : PRODUCT_VIDEO_FOLDER;
  const pathname = `${folder}/${randomUUID()}.${format}`;
  const token = await generateClientTokenFromReadWriteToken({
    pathname,
    allowedContentTypes: [contentType],
    maximumSizeInBytes: maxBytes,
    validUntil: Date.now() + 5 * 60 * 1000,
    addRandomSuffix: false,
    allowOverwrite: false,
    ...(isMov && { cacheControlMaxAge: 60 }),
  });
  return { pathname, token };
}

async function findBlob(pathname: string, abortSignal?: AbortSignal) {
  return (abortSignal ? head(pathname, { abortSignal }) : head(pathname)).catch(error => {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  });
}

function isProductVideoBlob(blob: Awaited<ReturnType<typeof findBlob>>, pathname: string): blob is Awaited<ReturnType<typeof head>> {
  return Boolean(blob && blob.pathname === pathname && PRODUCT_VIDEO_URL_PATTERN.test(blob.url) &&
    blob.contentType === PRODUCT_VIDEO_CONTENT_TYPE && blob.size > 0 && blob.size <= PRODUCT_VIDEO_MAX_BYTES);
}

export async function verifyProductVideo(url: string | null | undefined) {
  if (!url) return;
  const pathname = new URL(url).pathname.slice(1);
  const blob = await findBlob(pathname);
  if (!isProductVideoBlob(blob, pathname) || blob.url !== url) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "找不到商品影片或影片格式有誤，請重新選取並上傳" });
  }
}

export async function convertProductMov(url: string) {
  const sourcePath = new URL(url).pathname.slice(1);
  // 同一次上傳重試時可取得既有 MP4，且成品網址不暴露暫存原檔路徑。
  const outputId = createHash("sha256").update(url).digest("hex").slice(0, 36);
  const outputPath = `${PRODUCT_VIDEO_FOLDER}/${outputId}.mp4`;
  const signal = AbortSignal.timeout(110_000);

  try {
    const existing = await findBlob(outputPath, signal);
    if (isProductVideoBlob(existing, outputPath)) return { url: existing.url };

    const source = await findBlob(sourcePath, signal);
    const { contentType, maxBytes } = PRODUCT_VIDEO_UPLOAD_FORMATS.mov;
    if (!source || source.url !== url || source.pathname !== sourcePath ||
        source.contentType !== contentType || source.size <= 0 || source.size > maxBytes) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "找不到有效的 MOV 影片，請重新上傳" });
    }

    try {
      const download = await fetch(source.url, { redirect: "error", signal });
      if (!download.ok || !download.body) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "無法讀取已上傳的 MOV 影片，請重新上傳" });
      }
      const data = await transcodeProductMov(download.body, source.size, signal);
      try {
        const result = await put(outputPath, data, {
          access: "public", contentType: PRODUCT_VIDEO_CONTENT_TYPE,
          addRandomSuffix: false, allowOverwrite: false, abortSignal: signal,
        });
        return { url: result.url };
      } catch (error) {
        const completed = await findBlob(outputPath, signal);
        if (isProductVideoBlob(completed, outputPath)) return { url: completed.url };
        throw error;
      }
    } finally {
      await del(source.url, { abortSignal: AbortSignal.timeout(4_000) }).catch(error => {
        console.warn("[product video] failed to remove temporary MOV", sourcePath, error);
      });
    }
  } catch (error) {
    if (signal.aborted) {
      throw new TRPCError({ code: "TIMEOUT", message: "影片轉檔逾時，請先縮短影片再試" });
    }
    throw error;
  }
}
