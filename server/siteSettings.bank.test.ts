import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("./bankAccountSettings", () => ({
  getBankAccountSettings: vi.fn().mockResolvedValue({ bankName: "測試銀行", accountName: "", accountNumber: "1234567890" }),
  saveBankAccountSettings: vi.fn().mockImplementation(async value => value),
}));
vi.mock("./db", () => ({ getDb: async () => ({ execute: vi.fn(), select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }) }) }));
import { getBankAccountSettings, saveBankAccountSettings } from "./bankAccountSettings";
import { siteSettingsRouter } from "./routers/siteSettings";
const caller = (user: unknown) => siteSettingsRouter.createCaller({ user, req: {}, res: {} } as any);
describe("bank settings API permissions", () => {
  beforeEach(() => vi.clearAllMocks());
  it("rejects guests and normal members for reading and updating settings", async () => {
    for (const user of [null, { id: 2, role: "user" }]) {
      await expect(caller(user).bankAccount()).rejects.toThrow();
      await expect(caller(user).updateBankAccount({ bankName: "測試銀行", accountName: "", accountNumber: "1234567890" })).rejects.toThrow();
    }
    expect(getBankAccountSettings).not.toHaveBeenCalled();
    expect(saveBankAccountSettings).not.toHaveBeenCalled();
  });
  it("allows the administrator to update bank settings", async () => {
    const admin = caller({ id: 1, role: "admin" });
    expect(await admin.bankAccount()).toHaveProperty("accountNumber");
    expect(await admin.updateBankAccount({ bankName: "測試銀行", accountName: "", accountNumber: "00123456789" })).toHaveProperty("accountNumber", "00123456789");
    await expect(admin.updateBankAccount({ bankName: "測試銀行", accountName: "", accountNumber: "123-456" })).rejects.toThrow();
  });
  it("never includes bank details in public site settings", async () => {
    expect(await caller(null).public()).toEqual({ announcementText: "任選 2 件即免運 ·", announcementEnabled: true });
    expect(getBankAccountSettings).not.toHaveBeenCalled();
  });
});
