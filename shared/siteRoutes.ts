import { getJournalArticle } from "./journal";
import { GIFT_BUNDLE_2027_FORM_PATH } from "./giftBundle2027";

const standalone = new Set([
  "/", "/products", "/quiz", "/custom", "/knowledge", "/journal", "/shopping-guide",
  "/crystal-workshop", "/contact", "/about", "/checkout", "/checkout/start", "/login",
  "/register", "/forgot-password", "/member", "/reset-password", "/verify-email", "/terms",
  "/privacy", GIFT_BUNDLE_2027_FORM_PATH,
]);

export function isSiteRoute(path: string) {
  const normalized = path.replace(/\/+$/, "") || "/";
  return standalone.has(normalized) ||
    /^\/(?:products|order|balance)\/[^/]+$/.test(normalized) ||
    /^\/custom\/form(?:-[bcd])?$/.test(normalized) ||
    /^\/admin\/(?:orders|revenue|chatbot|inventory|products|members|coupons|promotions|reviews|settings|monitoring)$/.test(normalized) ||
    (normalized.startsWith("/journal/") && Boolean(getJournalArticle(normalized.slice("/journal/".length))));
}
