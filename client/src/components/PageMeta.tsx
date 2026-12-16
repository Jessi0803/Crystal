import { isReviewDemo } from "@/review/config";
import { useEffect } from "react";
import { SITE_ORIGIN } from "@shared/journal";
import { SITE_NAME } from "@shared/branding";

type Props = {
  title: string;
  description: string;
  path: string;
  image?: string;
  article?: boolean;
  noindex?: boolean;
  jsonLd?: unknown[];
  preserveProductSource?: boolean;
};
export default function PageMeta({
  title,
  description,
  path,
  image = "/og-lafleur-brand.jpg",
  article = false,
  noindex = false,
  jsonLd,
  preserveProductSource = false,
}: Props) {
  useEffect(() => {
    const url = SITE_ORIGIN + path;
    const initialProduct = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"][data-product-seo]'
    );
    if (preserveProductSource && initialProduct?.href === url && !isReviewDemo) {
      return;
    }
    // SPA navigation replaces the product tags emitted for the original request.
    document.head.querySelectorAll("[data-product-seo]").forEach(node => node.remove());
    const originalTitle = document.title;
    const cleanups: (() => void)[] = [];
    document.title = title;
    const set = (
      selector: string,
      tag: string,
      attrs: Record<string, string>
    ) => {
      const previous = document.head.querySelector(selector);
      const node = previous ?? document.createElement(tag);
      const old = Object.keys(attrs).map(key => [key, node.getAttribute(key)]);
      Object.entries(attrs).forEach(([key, value]) =>
        node.setAttribute(key, value)
      );
      if (!previous) document.head.append(node);
      cleanups.push(() => {
        if (!previous) node.remove();
        else
          old.forEach(([key, value]) =>
            value === null
              ? node.removeAttribute(key!)
              : node.setAttribute(key!, value!)
          );
      });
    };
    const img = new URL(image, SITE_ORIGIN).href;
    set('meta[name="description"]', "meta", {
      name: "description",
      content: description,
    });
    set('meta[name="robots"]', "meta", {
      name: "robots",
      content: isReviewDemo ? "noindex,nofollow" : noindex ? "noindex,follow" : "index,follow",
    });
    set('link[rel="canonical"]', "link", { rel: "canonical", href: url });
    Object.entries({
      title,
      description,
      url,
      image: img,
      "image:alt": image === "/og-lafleur-brand.jpg" ? "LaFleur Crystal 品牌形象" : title,
      type: article ? "article" : "website",
      site_name: SITE_NAME,
    }).forEach(([key, value]) =>
      set(`meta[property="og:${key}"]`, "meta", {
        property: `og:${key}`,
        content: value,
      })
    );
    Object.entries({
      card: image === "/og-lafleur-brand.jpg" ? "summary" : "summary_large_image",
      title,
      description,
      image: img,
    }).forEach(([key, value]) =>
      set(`meta[name="twitter:${key}"]`, "meta", {
        name: `twitter:${key}`,
        content: value,
      })
    );
    const structured = document.createElement("script");
    structured.type = "application/ld+json";
    structured.dataset.pageMeta = "true";
    structured.textContent = JSON.stringify(jsonLd ?? []).replace(
      /</g,
      "\\u003c"
    );
    // 建置時產生的 JSON-LD 由此元件接手，避免同時存在兩份。
    document.head.querySelectorAll("script[data-journal-seo], script[data-home-seo]").forEach(node => node.remove());
    document.head.append(structured);
    return () => {
      document.title = originalTitle;
      cleanups.reverse().forEach(fn => fn());
      structured.remove();
    };
  }, [
    title,
    description,
    path,
    image,
    article,
    noindex,
    preserveProductSource,
    JSON.stringify(jsonLd),
  ]);
  return null;
}
