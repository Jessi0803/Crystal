import { and, eq, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { BlobNotFoundError, head } from "@vercel/blob";
import { z } from "zod";
import { siteSettings } from "../drizzle/schema";
import {
  HOME_NOTICE_CANONICAL_HOST,
  HOME_NOTICE_UPLOAD_BYTES,
  homeNoticeSettingsSchema,
  homeNoticeSlideSchema,
  normalizeHomeNoticeLink,
  type HomeNoticeSlideInput,
} from "../shared/homeNotice";
import { BlobUploadError, putPublicImage, type UploadableImageType } from "./blobStorage";
import { getDb } from "./db";

const SETTING_KEY = "homeNotice";
const IMAGE_FOLDER = "home-notices";

const storedSettingsSchema = homeNoticeSettingsSchema.extend({
  revision: z.number().int().nonnegative(),
  version: z.number().int().nonnegative(),
  slides: z.array(homeNoticeSlideSchema.extend({ imageUrl: z.string().nullable() })),
});
type StoredSettings = z.infer<typeof storedSettingsSchema>;
const initialSettings: StoredSettings = { enabled: false, slides: [], revision: 0, version: 0 };

export const saveHomeNoticeSchema = homeNoticeSettingsSchema.extend({
  revision: z.number().int().nonnegative(),
});

export const uploadHomeNoticeSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  dataBase64: z.string().min(1).max(4 * Math.ceil(HOME_NOTICE_UPLOAD_BYTES / 3), "最佳化後的圖片最多 2 MB"),
});

function allowedHosts() {
  const hosts = [HOME_NOTICE_CANONICAL_HOST];
  if (process.env.SITE_URL) {
    const value = process.env.SITE_URL.trim();
    if (URL.canParse(value)) {
      const url = new URL(value);
      if (["http:", "https:"].includes(url.protocol)) hosts.push(url.host);
    }
  }
  return Array.from(new Set(hosts));
}

async function database() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "資料庫尚未連線，無法讀取首頁通知" });
  return db;
}

async function read(db: Awaited<ReturnType<typeof database>>) {
  const [row] = await db.select({ value: siteSettings.value }).from(siteSettings).where(eq(siteSettings.key, SETTING_KEY));
  const settings = row ? storedSettingsSchema.parse(JSON.parse(row.value)) : initialSettings;
  return { raw: row?.value, settings };
}

export async function getAdminHomeNotice() {
  return { ...(await read(await database())).settings, allowedHosts: allowedHosts() };
}

export async function getPublishedHomeNotice() {
  const db = await getDb();
  if (!db) return null;
  const { settings } = await read(db);
  if (!settings.enabled || !settings.slides.length) return null;
  return {
    version: settings.version,
    slides: settings.slides.map(({ imageUrl, title, content, buttonText, buttonHref }) => ({
      imageUrl,
      title,
      content,
      buttonText,
      buttonHref,
    })),
  };
}

function sameSlides(settings: StoredSettings, slides: HomeNoticeSlideInput[]) {
  return JSON.stringify(settings.slides.map(({ imagePath, title, content, buttonText, buttonHref }) => ({
    imagePath, title, content, buttonText, buttonHref,
  }))) === JSON.stringify(slides);
}

async function resolveImage(path: string) {
  const blob = await head(path).catch(error => {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  });
  if (
    !blob || blob.pathname !== path || blob.size <= 0 || blob.size > HOME_NOTICE_UPLOAD_BYTES ||
    !["image/jpeg", "image/png", "image/webp"].includes(blob.contentType)
  ) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "找不到通知圖片或圖片格式有誤，請重新選取並上傳" });
  }
  return blob.url;
}

export async function saveHomeNotice(input: z.infer<typeof saveHomeNoticeSchema>) {
  const hosts = allowedHosts();
  if (input.enabled && !input.slides.length) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "啟用前請至少新增一組通知" });
  }
  const slides = input.slides.map((slide, i) => {
    if (!(slide.imagePath || slide.title || slide.content || slide.buttonText)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: `第 ${i + 1} 組請填寫內容或上傳圖片` });
    }
    const buttonHref = normalizeHomeNoticeLink(slide.buttonHref, hosts);
    if (buttonHref === null) throw new TRPCError({ code: "BAD_REQUEST", message: `第 ${i + 1} 組的通知連結須指向本站頁面` });
    return { ...slide, buttonHref };
  });

  const db = await database();
  const { raw, settings } = await read(db);
  const slidesChanged = !sameSlides(settings, slides);
  const conflict = () => new TRPCError({
    code: "CONFLICT",
    message: "另一位管理員已更新首頁通知。你的草稿已保留，可載入最新設定後再編輯。",
  });
  if (!slidesChanged && settings.enabled === input.enabled) return { ...settings, allowedHosts: hosts };
  if (input.revision !== settings.revision) throw conflict();

  const imageUrls = new Map(settings.slides.flatMap(slide =>
    slide.imagePath && slide.imageUrl ? [[slide.imagePath, Promise.resolve(slide.imageUrl)] as const] : [],
  ));
  const next: StoredSettings = {
    enabled: input.enabled,
    revision: settings.revision + 1,
    version: settings.version + Number(slidesChanged),
    slides: await Promise.all(slides.map(async slide => {
      if (!slide.imagePath) return { ...slide, imageUrl: null };
      const url = imageUrls.get(slide.imagePath) ?? resolveImage(slide.imagePath);
      imageUrls.set(slide.imagePath, url);
      return { ...slide, imageUrl: await url };
    })),
  };
  const value = JSON.stringify(next);
  if (raw === undefined) {
    try {
      await db.insert(siteSettings).values({ key: SETTING_KEY, value });
      return { ...next, allowedHosts: hosts };
    } catch (error) {
      const cause = error instanceof Error && error.cause ? error.cause : error;
      if ((cause as { code?: string } | null)?.code !== "ER_DUP_ENTRY") throw error;
    }
  } else {
    const [result] = await db.update(siteSettings).set({ value }).where(and(
      eq(siteSettings.key, SETTING_KEY),
      sql`BINARY ${siteSettings.value} = BINARY ${raw}`,
    ));
    if (result.affectedRows) return { ...next, allowedHosts: hosts };
  }

  const latest = (await read(db)).settings;
  if (latest.enabled === input.enabled && sameSlides(latest, slides)) return { ...latest, allowedHosts: hosts };
  throw conflict();
}

function matchesImageType(data: Buffer, type: UploadableImageType) {
  switch (type) {
    case "image/jpeg": return data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    case "image/png": return data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    case "image/webp": return data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
  }
}

export async function uploadHomeNoticeImage(input: z.infer<typeof uploadHomeNoticeSchema>) {
  const data = Buffer.from(input.dataBase64, "base64");
  if (data.byteLength > HOME_NOTICE_UPLOAD_BYTES) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "最佳化後的圖片最多 2 MB" });
  }
  if (data.toString("base64") !== input.dataBase64 || !matchesImageType(data, input.contentType)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "請上傳有效的 JPG、PNG 或 WebP 圖片" });
  }
  try {
    const { pathname } = await putPublicImage(IMAGE_FOLDER, data, input.contentType);
    return { imagePath: pathname };
  } catch (error) {
    if (error instanceof BlobUploadError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: error.message });
    throw error;
  }
}
