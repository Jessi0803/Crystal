import { useEffect, useState } from "react";
import type { ProductSeo } from "@/lib/productSeo";
import { SITE_ORIGIN } from "@shared/site";

type Props = Pick<ProductSeo, "title" | "description" | "path"> &
  Partial<Pick<ProductSeo, "image" | "noindex" | "jsonLd">>;

const sourceSelector = "[data-product-seo]";
const defaultHeadSelector = "template[data-product-default-head]";
const managedTags =
  'title, meta[name="description"], meta[name="robots"], meta[property^="og:"], link[rel="canonical"]';

export default function ProductPageMeta({
  title,
  description,
  path,
  image,
  noindex,
  jsonLd,
}: Props) {
  const url = SITE_ORIGIN + path;
  const structuredData = jsonLd?.length ? JSON.stringify(jsonLd[0]) : null;
  const [source] = useState(() =>
    document.head.querySelector<HTMLTemplateElement>(defaultHeadSelector)
  );

  useEffect(() => {
    if (!source?.isConnected) return;
    // The initial document already has product metadata. Restore its default
    // head when the keyed product route unmounts during client navigation.
    return () => {
      document.head
        .querySelectorAll(sourceSelector)
        .forEach(node => node.remove());
      document.head.append(source.content);
      source.remove();
    };
  }, [source]);

  useEffect(() => {
    // A newly mounted product may have captured the previous route's template
    // before cleanup. Its disconnected template leaves this effect in charge.
    if (source?.isConnected) return;
    const previous = Array.from(document.head.querySelectorAll(managedTags));
    previous.forEach(node => node.remove());

    const titleNode = document.createElement("title");
    titleNode.textContent = title;
    const canonical = document.createElement("link");
    canonical.rel = "canonical";
    canonical.href = url;
    const nodes: HTMLElement[] = [titleNode, canonical];
    const meta = (attr: "name" | "property", name: string, content: string) => {
      const node = document.createElement("meta");
      node.setAttribute(attr, name);
      node.content = content;
      nodes.push(node);
    };
    meta("name", "description", description);
    meta("name", "robots", noindex ? "noindex,follow" : "index,follow");
    meta("property", "og:title", title);
    meta("property", "og:description", description);
    meta("property", "og:url", url);
    if (image) meta("property", "og:image", image);
    if (structuredData) {
      const schema = document.createElement("script");
      schema.type = "application/ld+json";
      schema.textContent = structuredData.replace(/</g, "\\u003c");
      nodes.push(schema);
    }
    document.head.append(...nodes);
    return () => {
      nodes.forEach(node => node.remove());
      document.head.append(...previous);
    };
  }, [description, image, noindex, source, structuredData, title, url]);

  return null;
}
