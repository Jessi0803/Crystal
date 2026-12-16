import { beforeEach, describe, expect, it, vi } from "vitest";

const memory = vi.hoisted(() => new Map<string, string>());
vi.mock("drizzle-orm", async importOriginal => ({
  ...await importOriginal<typeof import("drizzle-orm")>(),
  eq: (_column: unknown, value: string) => ({ value }),
}));
vi.mock("./db", () => ({ getDb: async () => ({
  select: () => ({ from: () => ({ where: ({ value }: { value: string }) => ({ limit: async () => memory.has(value) ? [{ value: memory.get(value) }] : [] }) }) }),
  insert: () => ({ values: ({ key, value }: { key: string; value: string }) => ({ onDuplicateKeyUpdate: async ({ set }: { set: { value?: string } }) => {
    if (!memory.has(key)) memory.set(key, value);
    else if (set.value !== undefined) memory.set(key, set.value);
  } }) }),
}) }));
import { BANK_ACCOUNT_KEY, getBankAccountSettings, paymentBankAccount, saveBankAccountSettings } from "./bankAccountSettings";

const first = { bankName: "銀行甲（001）", accountName: "測試戶", accountNumber: "111111111111" };
const second = { bankName: "銀行乙（002）", accountName: "測試戶", accountNumber: "222222222222" };
describe("server-only transfer account settings", () => {
  beforeEach(() => memory.clear());
  it("stores validated settings and keeps account strings with leading zeros", async () => {
    const account = { ...first, accountNumber: "001234567890" };
    await saveBankAccountSettings(account);
    expect(await getBankAccountSettings()).toEqual(account);
    await expect(saveBankAccountSettings({ ...first, accountNumber: "wrong" })).rejects.toThrow();
    expect(await getBankAccountSettings()).toEqual(account);
  });
  it("pins the first account even after the administrator changes settings", async () => {
    await saveBankAccountSettings(first);
    expect(await paymentBankAccount("ORDER-A", { create: true })).toEqual(first);
    await saveBankAccountSettings(second);
    expect(await paymentBankAccount("ORDER-A", { create: true })).toEqual(first);
    expect(await paymentBankAccount("ORDER-B", { create: true })).toEqual(second);
    expect(await paymentBankAccount("ORDER-A")).toEqual(first);
  });
  it("preserves an older payment account and does not write on customer reads", async () => {
    const legacy = await paymentBankAccount("LEGACY");
    expect(memory.size).toBe(0);
    await saveBankAccountSettings(second);
    expect(await paymentBankAccount("LEGACY")).toEqual(legacy);
    expect(memory.size).toBe(1);
    expect(await paymentBankAccount("OLD-BALANCE", { create: true, legacy: true })).toEqual(legacy);
  });
  it("keeps one account for concurrent payment initializations", async () => {
    await saveBankAccountSettings(first);
    const results = await Promise.all(Array.from({ length: 8 }, () => paymentBankAccount("SAME", { create: true })));
    expect(results.every(account => JSON.stringify(account) === JSON.stringify(first))).toBe(true);
    expect(memory.size).toBe(2);
  });
  it("fails closed for corrupt settings instead of using a different bank account", async () => {
    memory.set(BANK_ACCOUNT_KEY, "{}");
    await expect(getBankAccountSettings()).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
    expect(memory.has("paymentBank:ORDER-C")).toBe(false);
  });
});
