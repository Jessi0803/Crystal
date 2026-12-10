import { useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { SITE_ORIGIN } from "@shared/journal";
import { reviewEnabled } from "@/review/config";

const MEASUREMENT_ID = "G-CX98S7WTSQ";
const OPT_OUT_KEY = `ga-disable-${MEASUREMENT_ID}` as const;
const PUBLIC_PATH =
  /^\/(?:(?:products|journal)(?:\/[a-z0-9_-]+)?|custom|quiz|knowledge|shopping-guide|crystal-workshop|contact|about|terms|privacy)?\/?$/i;
const PRIVATE_QUERY =
  /^(?:token|code|state|email|phone|order|returnTo|paymentId|PayerID)$/i;
const CAMPAIGN_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_id",
  "utm_term",
  "utm_content",
];

type AnalyticsWindow = Window & {
  [OPT_OUT_KEY]?: boolean;
  dataLayer?: unknown[];
  gtag?: (...command: unknown[]) => void;
};

function canTrackPage(url: URL) {
  return (
    PUBLIC_PATH.test(url.pathname) &&
    !Array.from(url.searchParams.keys()).some(key => PRIVATE_QUERY.test(key))
  );
}

function trackPage(browser: AnalyticsWindow, page: Record<string, string>) {
  if (browser.gtag) {
    browser.gtag("set", page);
    browser.gtag("event", "page_view");
    return;
  }

  let optedOut = browser[OPT_OUT_KEY] === true;
  // Google can check the opt-out flag as soon as the URL changes, before React renders.
  Object.defineProperty(browser, OPT_OUT_KEY, {
    configurable: true,
    get: () => optedOut || !canTrackPage(new URL(browser.location.href)),
    set: (value: boolean) => {
      optedOut = value === true;
    },
  });

  const dataLayer = (browser.dataLayer ??= []);
  const gtag: NonNullable<AnalyticsWindow["gtag"]> = function () {
    dataLayer.push(arguments);
  };
  browser.gtag = gtag;
  gtag("js", new Date());
  gtag("set", page);
  // Turn off history-based pageviews in the GA4 data stream when using manual pageviews.
  gtag("config", MEASUREMENT_ID, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  gtag("event", "page_view");

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
  document.head.append(script);
}

export default function StorefrontAnalytics() {
  const [path] = useLocation();
  const search = useSearch();
  const previousPage = useRef<string | null>(null);

  useEffect(() => {
    const browser = window as AnalyticsWindow;
    if (
      !import.meta.env.PROD ||
      reviewEnabled ||
      browser.location.origin !== SITE_ORIGIN
    ) {
      return;
    }

    const currentUrl = new URL(browser.location.href);
    if (!canTrackPage(currentUrl)) {
      previousPage.current = null;
      return;
    }

    const pageUrl = new URL(currentUrl.pathname, SITE_ORIGIN);
    for (const key of CAMPAIGN_PARAMS) {
      const value = currentUrl.searchParams.get(key);
      if (value) pageUrl.searchParams.set(key, value);
    }
    if (
      currentUrl.pathname === "/crystal-workshop" &&
      currentUrl.searchParams.get("tab") === "experience"
    ) {
      pageUrl.searchParams.set("tab", "experience");
    }
    if (previousPage.current === pageUrl.href) return;

    const referrer = document.referrer ? new URL(document.referrer) : null;
    trackPage(browser, {
      page_location: pageUrl.href,
      page_referrer: previousPage.current ?? referrer?.origin ?? "",
      page_title: document.title,
    });
    previousPage.current = pageUrl.href;
  }, [path, search]);

  return null;
}
