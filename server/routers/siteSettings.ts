import { z } from "zod";
import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { siteSettings } from "../../drizzle/schema";

import { bankAccountSchema } from "../../shared/bankAccount";
import { getBankAccountSettings, saveBankAccountSettings } from "../bankAccountSettings";

import {
  getAdminHomeNotice,
  getPublishedHomeNotice,
  saveHomeNotice,
  saveHomeNoticeSchema,
  uploadHomeNoticeImage,
  uploadHomeNoticeSchema,
} from "../homeNoticeSettings";

const DEFAULT_ANNOUNCEMENT_TEXT = "任選 2 件即免運 ·";
const ANNOUNCEMENT_TEXT_KEY = "announcementText";
const ANNOUNCEMENT_ENABLED_KEY = "announcementEnabled";

async function getSettingValue(key: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(siteSettings).where(eq(siteSettings.key, key)).limit(1);
  return rows[0]?.value ?? null;
}

async function upsertSettingValue(key: string, value: string) {
  const db = await getDb();
  if (!db) {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "資料庫尚未連線，無法儲存網站設定" });
  }
  await db
    .insert(siteSettings)
    .values({ key, value })
    .onDuplicateKeyUpdate({ set: { value } });
}

export const siteSettingsRouter = router({
  homeNotice: publicProcedure.query(() => getPublishedHomeNotice()),
  adminHomeNotice: adminProcedure.query(({ ctx }) => {
    ctx.res.setHeader?.("Cache-Control", "private, no-store");
    return getAdminHomeNotice();
  }),
  updateHomeNotice: adminProcedure.input(saveHomeNoticeSchema).mutation(({ input }) => saveHomeNotice(input)),
  uploadHomeNoticeImage: adminProcedure.input(uploadHomeNoticeSchema).mutation(({ input }) => uploadHomeNoticeImage(input)),
  bankAccount: adminProcedure.query(({ ctx }) => {
    ctx.res.setHeader?.("Cache-Control", "private, no-store");
    return getBankAccountSettings();
  }),
  updateBankAccount: adminProcedure.input(bankAccountSchema).mutation(({ input, ctx }) => {
    ctx.res.setHeader?.("Cache-Control", "private, no-store");
    return saveBankAccountSettings(input);
  }),
  public: publicProcedure.query(async () => {
    const [announcementText, announcementEnabled] = await Promise.all([
      getSettingValue(ANNOUNCEMENT_TEXT_KEY),
      getSettingValue(ANNOUNCEMENT_ENABLED_KEY),
    ]);

    return {
      announcementText: announcementText ?? DEFAULT_ANNOUNCEMENT_TEXT,
      announcementEnabled: announcementEnabled == null ? true : announcementEnabled === "true",
    };
  }),

  admin: adminProcedure.query(async () => {
    const [announcementText, announcementEnabled] = await Promise.all([
      getSettingValue(ANNOUNCEMENT_TEXT_KEY),
      getSettingValue(ANNOUNCEMENT_ENABLED_KEY),
    ]);

    return {
      announcementText: announcementText ?? DEFAULT_ANNOUNCEMENT_TEXT,
      announcementEnabled: announcementEnabled == null ? true : announcementEnabled === "true",
    };
  }),

  update: adminProcedure
    .input(z.object({
      announcementText: z.string().trim().max(200, "公告文字最多 200 字"),
      announcementEnabled: z.boolean(),
    }))
    .mutation(async ({ input }) => {
      await Promise.all([
        upsertSettingValue(ANNOUNCEMENT_TEXT_KEY, input.announcementText),
        upsertSettingValue(ANNOUNCEMENT_ENABLED_KEY, String(input.announcementEnabled)),
      ]);

      return {
        announcementText: input.announcementText,
        announcementEnabled: input.announcementEnabled,
      };
    }),
});
