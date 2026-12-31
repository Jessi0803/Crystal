import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { BlobNotFoundError, head } from "@vercel/blob";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { PRODUCT_VIDEO_CONTENT_TYPE, PRODUCT_VIDEO_MAX_BYTES } from "@shared/productVideo";
import { isBlobConfigured } from "./blobStorage";

const PRODUCT_VIDEO_FOLDER = "product-videos";
export const PRODUCT_VIDEO_URL_PATTERN = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/product-videos\/[0-9a-f-]{36}\.mp4$/;

export async function authorizeProductVideoUpload() {
  if (!isBlobConfigured()) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "此環境尚未設定影片上傳" });
  }
  const pathname = `${PRODUCT_VIDEO_FOLDER}/${randomUUID()}.mp4`;
  const token = await generateClientTokenFromReadWriteToken({
    pathname,
    allowedContentTypes: [PRODUCT_VIDEO_CONTENT_TYPE],
    maximumSizeInBytes: PRODUCT_VIDEO_MAX_BYTES,
    validUntil: Date.now() + 5 * 60 * 1000,
    addRandomSuffix: false,
    allowOverwrite: false,
  });
  return { pathname, token };
}

export async function verifyProductVideo(url: string | null | undefined) {
  if (!url) return;
  const pathname = new URL(url).pathname.slice(1);
  const blob = await head(pathname).catch(error => {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  });
  if (!blob || blob.url !== url || blob.pathname !== pathname ||
      blob.contentType !== PRODUCT_VIDEO_CONTENT_TYPE ||
      blob.size <= 0 || blob.size > PRODUCT_VIDEO_MAX_BYTES) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "找不到商品影片或影片格式有誤，請重新選取並上傳" });
  }
}
