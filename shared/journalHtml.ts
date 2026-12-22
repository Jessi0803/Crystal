import type { JournalArticle } from "./journal";

export const escapeJournalHtml = (value: string) => value.replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!
);

const paragraphs = (items: string[] = []) => items.map(p => `<p>${escapeJournalHtml(p)}</p>`).join("");

/** 與文章頁使用同一份資料，提供不執行 JavaScript 的完整文章內容。 */
export function renderJournalArticleHtml(article: JournalArticle): string {
  const escape = escapeJournalHtml;
  const sections = article.sections.map((section, index) => {
    const comparison = section.comparison;
    const table = comparison ? `<table aria-label="${escape(section.heading)}">${comparison.caption ? `<caption>${escape(comparison.caption)}</caption>` : ""}<thead><tr>${comparison.columns.map(column => `<th scope="col">${escape(column)}</th>`).join("")}</tr></thead><tbody>${comparison.rows.map(row => `<tr>${row.map((cell, column) => column === 0 ? `<th scope="row">${escape(cell)}</th>` : `<td>${escape(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : "";
    const facts = section.points ? `<dl>${section.points.map(point => `<div><dt>${escape(point.title)}</dt><dd>${escape(point.body)}</dd></div>`).join("")}</dl>` : "";
    const figure = section.figure ? `<figure><img src="${escape(section.figure.src)}" alt="${escape(section.figure.alt)}" />${section.figure.caption ? `<figcaption>${escape(section.figure.caption)}</figcaption>` : ""}</figure>` : "";
    return `<section id="section-${index + 1}"><h2>${escape(section.heading)}</h2>${paragraphs(section.paragraphs)}${facts}${table}${paragraphs(section.afterParagraphs)}${figure}</section>`;
  }).join("");
  const recommendations = article.recommendations.length ? `<section><h2>${escape(article.recommendationsHeading ?? "把喜歡，戴進日常")}</h2>${paragraphs(article.recommendationsIntro)}${article.recommendations.map(product => `<article><a href="/products/${encodeURIComponent(product.id)}"><img src="${escape(product.image)}" alt="${escape(product.name)}" /><h3>${escape(product.name)}</h3>${paragraphs(product.detail.split("\n\n"))}<span>${escape(article.recommendationLinkLabel ?? "看看這件作品")} ↗</span></a></article>`).join("")}</section>` : "";
  const closing = article.closingParagraphs ? `<aside>${article.closingHeading ? `<h2>${escape(article.closingHeading)}</h2>` : ""}${paragraphs(article.closingParagraphs)}<span>LaFleur</span></aside>` : "";
  const consultation = article.consultation ? `<aside><p>${escape(article.consultation.text)}</p><a href="${escape(article.consultation.href)}">${escape(article.consultation.label)}</a></aside>` : "";
  const sources = article.sources.length ? `<details><summary>延伸資料與知識來源</summary><ul>${article.sources.map(source => `<li><a href="${escape(source.url)}">${escape(source.title)}</a></li>`).join("")}</ul></details>` : "";
  return `<article><nav><a href="/">首頁</a> / <a href="/journal">水晶專欄</a></nav><header><p>${escape(article.category)}</p><h1>${escape(article.title)}</h1>${paragraphs(article.introParagraphs ?? [article.excerpt])}</header><img src="${escape(article.image)}" alt="${escape(article.imageAlt)}" />${sections}${article.note ? `<p>${escape(article.note)}</p>` : ""}${recommendations}${closing}${consultation}${sources}<a href="/journal">返回水晶專欄</a></article>`;
}
