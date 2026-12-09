/** Build-time gate: enabled for local development and Vercel Preview only. */
export const reviewEnabled = import.meta.env.VITE_CUSTOMER_REVIEW === "true";
export const isReviewDemo =
  reviewEnabled &&
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("review") === "demo";
export const reviewBankInfo = {
  bankName: "示範銀行（非匯款帳戶）",
  accountName: "僅供畫面確認",
  accountNumber: "000-000000000",
};
export function reviewUrl(path: string) {
  const url = new URL(path, window.location.origin);
  url.searchParams.set("review", "demo");
  return `${url.pathname}${url.search}${url.hash}`;
}
