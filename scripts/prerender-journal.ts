/** 靜態專欄 HTML：讓分享爬蟲與搜尋引擎不用執行 JS 就能讀取內容。 */
import fs from "node:fs/promises";
import path from "node:path";
import { journalArticles, journalSeo, SITE_ORIGIN } from "../shared/journal";
import { renderJournalArticleHtml } from "../shared/journalHtml";
import { journalNotes } from "../shared/journalNotes";
import { SITE_NAME } from "../shared/branding";
import { landingPages } from "../shared/landingSeo";
import { replaceInitialPageContent } from "../shared/initialPageContent";
import { products } from "../client/src/lib/data";
import { productPath } from "../client/src/lib/productSeo";
const output = path.resolve("dist/public");
const template = await fs.readFile(path.join(output, "index.html"), "utf8");
const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    c =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!
  );

// GSC 已找到但尚未檢索的常態商品，讓目錄的初始 HTML 也有直接入口。
const featuredProductIds = new Set([
  "d001-moon-secret",
  "d002-honey-realm",
  "d003-venus",
  "d005-moon-clear-heart",
]);
const featuredProducts = products.filter(product => featuredProductIds.has(product.id));
const featuredProductLinks = featuredProducts.map(product =>
  `<li><a class="underline underline-offset-4" href="${escape(productPath(product.id))}">${escape(product.name)}</a></li>`
).join("\n");
const featuredProductsSection = `<section aria-labelledby="featured-products-heading" class="mt-6">
  <h2 id="featured-products-heading">精選水晶飾品</h2>
  <ul class="mt-3 grid gap-3 sm:grid-cols-2">${featuredProductLinks}</ul>
</section>`;

for (const page of landingPages) {
  const target = path.join(output, page.file);
  const canonical = SITE_ORIGIN + page.path;
  const meta = [
    `<title>${escape(page.title)}</title>`,
    `<meta name="description" content="${escape(page.description)}" />`,
    `<link rel="canonical" href="${escape(canonical)}" />`,
    ...Object.entries({ title: page.title, description: page.description, url: canonical }).map(([key, value]) =>
      `<meta property="og:${key}" content="${escape(value)}" />`
    ),
    ...Object.entries({ card: "summary_large_image", title: page.title, description: page.description, image: SITE_ORIGIN + "/og-lafleur-brand.jpg" }).map(([key, value]) =>
      `<meta name="twitter:${key}" content="${escape(value)}" />`
    ),
  ].join("\n");
  const html = template
    .replace(/<title>[^]*?<\/title>/, "")
    .replace(/<meta (?:name="(?:description|keywords)"|property="og:(?:title|description|url)")[^>]*>/g, "")
    .replace(/<script type="application\/ld\+json" data-home-seo>[^]*?<\/script>/, "")
    .replace("</head>", () => `${meta}\n</head>`);
  const intro = page.intro ? `<p>${escape(page.intro)}</p>` : "";
  const productLinks = page.path === "/products" ? featuredProductsSection : "";
  const content = `<main class="mx-auto max-w-5xl px-6 py-8"><h1>${escape(page.heading)}</h1><p>${escape(page.description)}</p>${intro}${productLinks}</main>`;
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, replaceInitialPageContent(html, content));
}
for (const article of [undefined, ...journalArticles]) {
  const seo = journalSeo(article);
  const head = `<title>${escape(seo.title)}</title>
    <meta name="description" content="${escape(seo.description)}" />
    <meta name="robots" content="index,follow" />
    <link rel="canonical" href="${SITE_ORIGIN + seo.path}" />
    ${Object.entries({
      title: seo.title,
      description: seo.description,
      url: SITE_ORIGIN + seo.path,
      image: seo.image,
      type: article ? "article" : "website",
      site_name: SITE_NAME,
    })
      .map(
        ([key, value]) =>
          `<meta property="og:${key}" content="${escape(value)}" />`
      )
      .join("\n")}
    ${Object.entries({
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      image: seo.image,
    })
      .map(
        ([key, value]) =>
          `<meta name="twitter:${key}" content="${escape(value)}" />`
      )
      .join("\n")}
    <script type="application/ld+json" data-journal-seo>${JSON.stringify(seo.jsonLd).replace(/</g, "\\u003c")}</script>`;
  let body = article
    ? renderJournalArticleHtml(article)
    : `<h1>水晶專欄</h1><p>${escape(seo.description)}</p>${journalArticles.map(a => `<article><a href="/journal/${a.slug}"><img src="${escape(a.image)}" alt="${escape(a.imageAlt)}" /><h2>${escape(a.title)}</h2><p>${escape(a.excerpt)}</p></a></article>`).join("")}`;
  if (!article) {
    body += `<section id="journal-notes"><h2>從一個小問題開始</h2>${journalNotes.map(note => `<details><summary>${escape(note.title)}</summary><p>${escape(note.content)}</p>${note.href ? `<a href="${escape(note.href)}">${escape(note.linkLabel ?? "延伸閱讀")}</a>` : ""}</details>`).join("")}</section>`;
  }
  const html = template
    .replace(/<title>[^]*?<\/title>/, "")
    .replace(
      /<meta (?:name="(?:description|keywords)"|property="og:[^"]+")[^>]*>/g,
      ""
    )
    .replace("</head>", () => `${head}\n</head>`);
  const content = `<main style="max-width:900px;margin:40px auto;padding:24px;font-family:sans-serif;line-height:2">${body}</main>`;
  const directory = path.join(output, seo.path);
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, "index.html"), replaceInitialPageContent(html, content));
}
console.log(
  `Generated ${landingPages.length} landing pages, journal index and ${journalArticles.length} articles.`
);
