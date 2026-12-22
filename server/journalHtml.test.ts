import { describe, expect, it } from "vitest";
import { journalArticles, type JournalArticle } from "../shared/journal";
import { escapeJournalHtml, renderJournalArticleHtml } from "../shared/journalHtml";

describe("journal static article content", () => {
  it.each(journalArticles)("publishes all reader-facing content for $slug", article => {
    const html = renderJournalArticleHtml(article);
    const texts = [article.title, article.category, ...(article.introParagraphs ?? [article.excerpt]), article.note,
      ...article.sections.flatMap(section => [section.heading, ...section.paragraphs, ...(section.afterParagraphs ?? []),
        ...(section.points?.flatMap(point => [point.title, point.body]) ?? []),
        ...(section.comparison ? [section.comparison.caption, ...section.comparison.columns, ...section.comparison.rows.flat()] : []),
        ...(section.figure ? [section.figure.caption, section.figure.alt] : [])]),
      ...(article.recommendations.length ? [article.recommendationsHeading ?? "把喜歡，戴進日常", ...(article.recommendationsIntro ?? []),
        ...article.recommendations.flatMap(product => [product.name, ...product.detail.split("\n\n")])] : []),
      ...(article.closingParagraphs ?? []), ...(article.closingHeading ? [article.closingHeading] : []),
      ...(article.consultation ? [article.consultation.label, article.consultation.text] : []), ...article.sources.map(source => source.title)];
    for (const text of texts.filter(Boolean)) expect(html).toContain(escapeJournalHtml(text));
    expect((html.match(/<table /g) ?? []).length).toBe(article.sections.filter(section => section.comparison).length);
    for (const section of article.sections) {
      if (section.figure) expect(html).toContain(`src="${escapeJournalHtml(section.figure.src)}"`);
      for (const row of section.comparison?.rows ?? []) expect(html).toContain(`<th scope="row">${escapeJournalHtml(row[0])}</th>`);
    }
    for (const product of article.recommendations) expect(html).toContain(`href="/products/${encodeURIComponent(product.id)}"`);
    if (!article.recommendations.length) expect(html).not.toContain("把喜歡，戴進日常");
    if (!article.sources.length) expect(html).not.toContain("延伸資料與知識來源");
    expect(html).not.toContain("<p></p>");
  });

  it("escapes added content and keeps comparison and closing paragraphs in reading order", () => {
    const article: JournalArticle = {
      ...journalArticles[0], introParagraphs: ['開頭 <script>alert("x")</script>'],
      sections: [{ heading: "比較 & 選擇", paragraphs: ["比較之前"],
        comparison: { caption: "表格說明", columns: ["種類", "特色"], rows: [["A < B", "清透"]] },
        afterParagraphs: ["比較之後"], figure: { src: '/image".jpg', alt: '<img onerror="x">', caption: "圖片說明" } }],
      recommendationsHeading: "作品選讀", recommendationsIntro: ["推薦前言"],
      closingHeading: "結語標題", closingParagraphs: ["結語內容"],
    };
    const html = renderJournalArticleHtml(article);
    expect(html).not.toContain("<script>");
    expect(html).toContain('src="/image&quot;.jpg"');
    expect(html).toContain('<caption>表格說明</caption>');
    expect(html).toContain('<th scope="col">種類</th>');
    expect(html.indexOf("比較之前")).toBeLessThan(html.indexOf("<table"));
    expect(html.indexOf("</table>")).toBeLessThan(html.indexOf("比較之後"));
    expect(html.indexOf("比較之後")).toBeLessThan(html.indexOf("<figure>"));
    expect(html.indexOf("推薦前言")).toBeLessThan(html.indexOf("結語內容"));
  });
});
