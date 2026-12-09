import { STORE_BANK_INFO as actualBankInfo } from "@shared/bankAccount";
import { isReviewDemo, reviewBankInfo } from "@/review/config";
export const STORE_BANK_INFO = isReviewDemo ? reviewBankInfo : actualBankInfo;
