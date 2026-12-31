export const PRODUCT_VIDEO_CONTENT_TYPE = "video/mp4";
export const PRODUCT_VIDEO_MAX_MB = 20;
export const PRODUCT_VIDEO_MAX_BYTES = PRODUCT_VIDEO_MAX_MB * 1024 * 1024;

export const PRODUCT_MOV_MAX_MB = 50;
export const PRODUCT_VIDEO_UPLOAD_FORMATS = {
  mp4: { contentType: PRODUCT_VIDEO_CONTENT_TYPE, maxBytes: PRODUCT_VIDEO_MAX_BYTES, maxMB: PRODUCT_VIDEO_MAX_MB },
  mov: { contentType: "video/quicktime", maxBytes: PRODUCT_MOV_MAX_MB * 1024 * 1024, maxMB: PRODUCT_MOV_MAX_MB },
} as const;

export type ProductVideoUploadFormat = keyof typeof PRODUCT_VIDEO_UPLOAD_FORMATS;
