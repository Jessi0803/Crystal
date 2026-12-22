import superjson from "superjson";
import { products } from "@/lib/data";
import { reviewFixture } from "./fixtures";
import { reviewUrl } from "./config";

/** No fallback to real API. All requests in this isolated document are fixture-only. */
export function installReviewRuntime() {
  const params = new URLSearchParams(window.location.search);
  window.fetch = createReviewFetch(
    location.origin,
    params,
    window.fetch.bind(window),
    import.meta.env.DEV
  );
  const push = history.pushState.bind(history);
  const replace = history.replaceState.bind(history);
  history.pushState = (data, unused, url) =>
    push(data, unused, url ? reviewUrl(String(url)) : url);
  history.replaceState = (data, unused, url) =>
    replace(data, unused, url ? reviewUrl(String(url)) : url);
  // Keep navigation in demo mode. No OAuth, payment popup or real external link.
  document.addEventListener(
    "click",
    event => {
      const anchor = (event.target as Element)?.closest?.("a[href]");
      if (!anchor) return;
      const href = anchor.getAttribute("href")!;
      // Page anchors stay in this document and retain its demo query parameters.
      if (href.startsWith("#")) return;
      const url = new URL(href, location.href);
      if (url.pathname === "/__review") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (
        url.origin === location.origin &&
        !url.pathname.startsWith("/api/") &&
        !url.pathname.startsWith("/admin")
      )
        location.assign(reviewUrl(url.href));
    },
    true
  );
  document.addEventListener(
    "submit",
    event => {
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true
  );
  const product = products.find(product => product.category !== "custom")!;
  sessionStorage.setItem(
    "review_cart_items",
    JSON.stringify([
      {
        id: "review-bracelet",
        product,
        quantity: 1,
        unitPrice: product.price,
        wristSize: "15",
        claspType: "elastic",
        fitPreference: "just-right",
      },
    ])
  );
  const robots = document.createElement("meta");
  robots.name = "robots";
  robots.content = "noindex, nofollow";
  document.head.append(robots);
  const banner = document.createElement("a");
  banner.href = "/__review";
  banner.className = "review-demo-banner";
  banner.textContent = "示範資料・付款／送出停用　返回確認總覽 ↗";
  banner.target = "_top";
  document.body.append(banner);
}

export function createReviewFetch(
  origin: string,
  params: URLSearchParams,
  originalFetch: typeof fetch,
  allowDevSourceReads = false
): typeof fetch {
  return async (input, init) => {
    const url = new URL(
      input instanceof Request ? input.url : String(input),
      origin
    );
    if (url.origin !== origin || !url.pathname.startsWith("/api/trpc/")) {
      // Development tooling may read its local source files; no POST or third party requests.
      if (
        allowDevSourceReads &&
        url.origin === origin &&
        !url.pathname.startsWith("/api/") &&
        (init?.method ?? "GET") === "GET"
      )
        return originalFetch(input, init);
      throw new Error("示範模式不提供外部連線或資料送出");
    }
    const names = url.pathname.slice("/api/trpc/".length).split(",");
    const batch = url.searchParams.get("batch") === "1";
    const method =
      init?.method ?? (input instanceof Request ? input.method : "GET");
    const inputs = JSON.parse(url.searchParams.get("input") ?? "{}");
    const results = names.map((name, index) => {
      if (method !== "GET") {
        // Verification is an automatic mutation: only simulate its visual success state.
        if (name === "member.verifyEmail" && params.get("state") !== "error")
          return {
            result: { data: superjson.serialize({ message: "示範驗證完成" }) },
          };
        if (name === "member.verifyEmail") return {
          error: { json: { message: "驗證連結已失效，請重新申請驗證信後再試一次。", code: -32600, data: { code: "BAD_REQUEST", httpStatus: 400 } } },
        };
        return {
          error: {
            json: {
              message: "此為示範預覽，不會付款、寄信或送出資料",
              code: -32003,
              data: { code: "FORBIDDEN", httpStatus: 403 },
            },
          },
        };
      }
      const serialized = batch ? inputs[index] : inputs;
      const value =
        serialized?.json === undefined
          ? undefined
          : superjson.deserialize(serialized);
      const data =
        name === "auth.me" && params.get("guest") === "1"
          ? null
          : name === "auth.me" && allowDevSourceReads && params.get("admin") === "1"
            ? { ...reviewFixture(name), role: "admin" }
            : reviewFixture(name, value, params.get("spec") ?? "bracelet");
      return { result: { data: superjson.serialize(data) } };
    });
    return new Response(JSON.stringify(batch ? results : results[0]), {
      headers: { "content-type": "application/json" },
    });
  };
}
