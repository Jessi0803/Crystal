import { z } from "zod";

export const bankAccountSchema = z.object({
  bankName: z.string().trim().min(1, "請填寫銀行名稱與代碼").max(100),
  accountName: z.string().trim().max(100),
  accountNumber: z.string().trim().regex(/^\d{6,30}$/, "帳號請填寫 6–30 位數字"),
});
export type BankAccount = z.infer<typeof bankAccountSchema>;
