import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { bankAccountSchema, type BankAccount } from "../shared/bankAccount";
import { siteSettings } from "../drizzle/schema";
import { getDb } from "./db";
import { LEGACY_BANK_INFO } from "./legacyBankAccount";

export const BANK_ACCOUNT_KEY = "transferBankAccount";
async function database() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "資料庫尚未連線" });
  return db;
}
async function read(key: string): Promise<BankAccount | null> {
  const db = await database();
  const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, key)).limit(1);
  if (!row) return null;
  try { return bankAccountSchema.parse(JSON.parse(row.value)); }
  catch { throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "收款帳戶設定有誤，請聯繫客服" }); }
}
export async function getBankAccountSettings() {
  return await read(BANK_ACCOUNT_KEY) ?? { ...LEGACY_BANK_INFO };
}
export async function saveBankAccountSettings(account: BankAccount) {
  const value = bankAccountSchema.parse(account);
  const db = await database();
  await db.insert(siteSettings).values({ key: BANK_ACCOUNT_KEY, value: JSON.stringify(value) })
    .onDuplicateKeyUpdate({ set: { value: JSON.stringify(value) } });
  return value;
}
/** 由已驗證訂單權限的呼叫端使用。INSERT 的唯一鍵保留首次帳戶，並行不覆蓋。 */
export async function paymentBankAccount(tradeNo: string, options: { create?: boolean; legacy?: boolean } = {}) {
  const key = `paymentBank:${tradeNo}`;
  const saved = await read(key);
  if (saved) return saved;
  const account = options.legacy || !options.create ? { ...LEGACY_BANK_INFO } : await getBankAccountSettings();
  if (!options.create) return account;
  const db = await database();
  await db.insert(siteSettings).values({ key, value: JSON.stringify(account) })
    .onDuplicateKeyUpdate({ set: { key } });
  return (await read(key))!;
}
