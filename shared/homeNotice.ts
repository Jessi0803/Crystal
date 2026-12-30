import { z } from "zod";

export const HOME_NOTICE_MAX_SLIDES = 5;
export const HOME_NOTICE_ORIGINAL_BYTES = 5 * 1024 * 1024;
export const HOME_NOTICE_UPLOAD_BYTES = 2 * 1024 * 1024;
export const HOME_NOTICE_DEFAULT_LINK = "/products";
export const HOME_NOTICE_CANONICAL_HOST = "goodaytarot.com";

export const HOME_NOTICE_FIELDS = {
  title: { label: "標題", max: 80 },
  content: { label: "內容", max: 500 },
  buttonText: { label: "按鈕文字", max: 30 },
  buttonHref: { label: "通知連結", max: 2048 },
} as const;

const noticeText = (field: keyof typeof HOME_NOTICE_FIELDS) => {
  const { label, max } = HOME_NOTICE_FIELDS[field];
  return z.string().trim().max(max, `${label}最多 ${max} 字`);
};

export const homeNoticeImagePathSchema = z.string().regex(
  /^home-notices\/\d+-[a-f0-9]{8}\.(jpe?g|png|webp)$/,
  "請透過通知圖片欄位上傳圖片",
);

export const homeNoticeSlideSchema = z.object({
  imagePath: homeNoticeImagePathSchema.nullable(),
  title: noticeText("title"),
  content: noticeText("content"),
  buttonText: noticeText("buttonText"),
  buttonHref: noticeText("buttonHref"),
});

export const homeNoticeSettingsSchema = z.object({
  enabled: z.boolean(),
  slides: z.array(homeNoticeSlideSchema).max(HOME_NOTICE_MAX_SLIDES, "最多五組通知"),
});

export type HomeNoticeSlideInput = z.infer<typeof homeNoticeSlideSchema>;
export type HomeNoticeSlide = Omit<HomeNoticeSlideInput, "imagePath"> & { imageUrl: string | null };

export function normalizeHomeNoticeLink(value: string, allowedHosts: readonly string[]): string | null {
  const href = value.trim();
  if (!href) return "";
  if (href.length > HOME_NOTICE_FIELDS.buttonHref.max || /[\\\x00-\x1f\x7f]/.test(href)) return null;
  const relative = href.startsWith("/") && !href.startsWith("//");
  if (!relative && !/^https?:\/\//i.test(href)) return null;

  try {
    const url = new URL(href, `https://${HOME_NOTICE_CANONICAL_HOST}`);
    if (url.username || url.password || (!relative && !allowedHosts.includes(url.host))) return null;
    const decodedPath = decodeURIComponent(url.pathname);
    const normalizedPath = new URL(decodedPath, url.origin);
    // 網站的 API 包含會導向外部服務的入口，通知連結只接受頁面路徑。
    if (
      /[\\\x00-\x1f\x7f]/.test(decodedPath) ||
      /%(?:25|2f|5c)/i.test(url.pathname) ||
      decodedPath.startsWith("//") ||
      normalizedPath.pathname.startsWith("//") ||
      /^\/api(?:\/|$)/i.test(normalizedPath.pathname)
    ) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
