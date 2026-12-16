/** 靜態專欄 HTML：讓分享爬蟲與搜尋引擎不用執行 JS 就能讀取內容。 */
import fs from "node:fs/promises";
import path from "node:path";
import { journalArticles, journalSeo, SITE_ORIGIN } from "../shared/journal";
import { journalNotes } from "../shared/journalNotes";
import { SITE_NAME } from "../shared/branding";
import { landingPages } from "../shared/landingSeo";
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
    .replace("</head>", () => `${meta}\n</head>`)
    .replace('<div id="root"></div>', () =>
      `<div id="root"><main><h1>${escape(page.heading)}</h1><p>${escape(page.description)}</p></main></div>`
    );
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, html);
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
    ? `<article><nav><a href="/">首頁</a> / <a href="/journal">水晶專欄</a></nav><header><p>${escape(article.category)}</p><h1>${escape(article.title)}</h1><p>${escape(article.excerpt)}</p></header><img src="${escape(article.image)}" alt="${escape(article.imageAlt)}" />${article.sections.map((section, index) => `<section id="section-${index + 1}"><h2>${escape(section.heading)}</h2>${section.paragraphs.map(p => `<p>${escape(p)}</p>`).join("")}${section.points ? `<dl>${section.points.map(point => `<dt>${escape(point.title)}</dt><dd>${escape(point.body)}</dd>`).join("")}</dl>` : ""}${section.figure ? `<figure><img src="${escape(section.figure.src)}" alt="${escape(section.figure.alt)}" /><figcaption>${escape(section.figure.caption)}</figcaption></figure>` : ""}</section>`).join("")}<p>${escape(article.note)}</p><section><h2>把喜歡，戴進日常</h2>${article.recommendations.map(product => `<article><a href="/products/${encodeURIComponent(product.id)}"><img src="${escape(product.image)}" alt="${escape(product.name)}" /><h3>${escape(product.name)}</h3><p>${escape(product.detail)}</p></a></article>`).join("")}</section>${article.consultation ? `<aside><p>${escape(article.consultation.text)}</p><a href="${escape(article.consultation.href)}">${escape(article.consultation.label)}</a></aside>` : ""}<details><summary>延伸資料與知識來源</summary><ul>${article.sources.map(source => `<li><a href="${escape(source.url)}">${escape(source.title)}</a></li>`).join("")}</ul></details><a href="/journal">返回水晶專欄</a></article>`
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
    .replace("</head>", `${head}\n</head>`)
    .replace(
      '<div id="root"></div>',
      `<div id="root"><main style="max-width:900px;margin:40px auto;padding:24px;font-family:sans-serif;line-height:2">${body}</main></div>`
    );
  const directory = path.join(output, seo.path);
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, "index.html"), html);
}
console.log(
  `Generated ${landingPages.length} landing pages, journal index and ${journalArticles.length} articles.`
);
