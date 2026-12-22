import { Link, useParams } from "wouter";
import { getJournalArticle, journalArticles } from "@shared/journal";
import { JournalCard } from "@/components/JournalSection";
export default function JournalArticle() {
  const { slug = "" } = useParams<{ slug: string }>();
  const article = getJournalArticle(slug);
  if (!article)
    return (
      <div className="editorial-section journal-missing">
        <h1>找不到這篇文章</h1>
        <Link href="/journal" className="editorial-text-link">
          返回水晶專欄 →
        </Link>
      </div>
    );
  const index = journalArticles.indexOf(article);
  const previous = journalArticles[index - 1];
  const next = journalArticles[index + 1];
  const readingMinutes = Math.max(1, Math.ceil(article.sections.reduce((count, section) => count + section.heading.length + section.paragraphs.join("").length + (section.afterParagraphs?.join("").length ?? 0) + (section.points?.reduce((n, point) => n + point.title.length + point.body.length, 0) ?? 0) + (section.comparison?.rows.reduce((n, row) => n + row.join("").length, 0) ?? 0), 0) / 400));
  return (
    <div className="editorial-page journal-article-page">
      <article>
        <div className="journal-article-opening">
        <header className="journal-article-head editorial-section">
          <nav aria-label="麵包屑">
            <Link href="/">首頁</Link>
            <span> / </span>
            <Link href="/journal">水晶專欄</Link>
            <span aria-current="page"> / {article.category}</span>
          </nav>
          <p className="editorial-kicker">{article.category}</p>
          <h1>{article.title}</h1>
          {(article.introParagraphs ?? [article.excerpt]).map(p => <p key={p}>{p}</p>)}
          <div className="journal-article-meta"><small>LaFleur 編輯室</small><small>約 {readingMinutes} 分鐘閱讀</small></div>
        </header>
        <figure className="editorial-section journal-cover">
          <img
            src={article.image}
            alt={article.imageAlt}
            style={{ objectPosition: article.imagePosition }}
            fetchPriority="high"
          />
          <figcaption>LAFLEUR / JOURNAL {String(index + 1).padStart(2, "0")}</figcaption>
        </figure>
        </div>
        <div className="journal-reading-layout">
          <aside className="journal-toc">
            <p className="editorial-kicker">IN THIS ARTICLE</p>
            <nav aria-label="文章目錄">
              {article.sections.map((section, i) => (
                <a href={`#section-${i + 1}`} key={section.heading}>
                  {String(i + 1).padStart(2, "0")}　{section.heading}
                </a>
              ))}
            </nav>
          </aside>
          <div className="journal-body">
            {article.sections.map((section, i) => (
              <section id={`section-${i + 1}`} key={section.heading}>
                <p className="journal-section-number" aria-hidden="true">{String(i + 1).padStart(2, "0")}</p>
                <h2>{section.heading}</h2>
                <div className={section.figureLayout ? `journal-section-with-image${section.figureLayout === "aside-left" ? " journal-section-image-left" : ""}` : undefined}>
                <div>
                {section.paragraphs.map(p => (
                  <p key={p}>{p}</p>
                ))}
                {section.points && <dl className="journal-facts">{section.points.map(point => <div key={point.title}><dt>{point.title}</dt><dd>{point.body}</dd></div>)}</dl>}
                {section.comparison && <table className={`journal-comparison${section.comparison.columns.length > 2 ? " journal-comparison-wide" : ""}`} aria-label={section.heading}>{section.comparison.caption && <caption>{section.comparison.caption}</caption>}<thead><tr>{section.comparison.columns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead><tbody>{section.comparison.rows.map(row => <tr key={row[0]}>{row.map((cell, column) => column === 0 ? <th scope="row" key={column}>{cell}</th> : <td key={column}>{cell}</td>)}</tr>)}</tbody></table>}
                {section.afterParagraphs?.map(p => <p key={p}>{p}</p>)}
                </div>
                {section.figure && <figure className={`journal-inline-figure${section.figure.mobileCrop ? " journal-mobile-crop" : ""}`}><img src={section.figure.src} alt={section.figure.alt} loading="lazy" />{section.figure.caption && <figcaption>{section.figure.caption}</figcaption>}</figure>}
                </div>
              </section>
            ))}
            {article.note && <p className="journal-editorial-note">{article.note}</p>}
            {article.recommendations.length > 0 && <section className="journal-product-selection" aria-labelledby="journal-selection-title">
              {!article.recommendationsHeading && <p className="editorial-kicker">FROM OUR COLLECTION</p>}
              <h2 id="journal-selection-title">{article.recommendationsHeading ?? "把喜歡，戴進日常"}</h2>
              {article.recommendationsIntro?.map(p => <p key={p}>{p}</p>)}
              <div className={`journal-product-grid${article.recommendationsLayout === "list" ? " journal-product-list" : ""}`}>
                {article.recommendations.map(product => <Link href={`/products/${product.id}`} key={product.id} className="journal-product-link">
                  <span className="journal-product-photo"><img src={product.image} alt={product.name} loading="lazy" /></span>
                  <div><h3>{product.name}</h3>{product.detail.split("\n\n").map(p => <p key={p}>{p}</p>)}<span className="editorial-text-link">{article.recommendationLinkLabel ?? "看看這件作品"} ↗</span></div>
                </Link>)}
              </div>
            </section>}
            {article.closingParagraphs && <aside className="journal-article-closing">{article.closingHeading && <h2>{article.closingHeading}</h2>}{article.closingParagraphs.map(p => <p key={p}>{p}</p>)}<span>LaFleur</span></aside>}
            {article.consultation && <aside className="journal-note"><p>{article.consultation.text}</p><Link href={article.consultation.href} className="editorial-text-link">{article.consultation.label} →</Link></aside>}
            {article.sources.length > 0 && <details className="journal-sources"><summary>延伸資料與知識來源</summary><ul>{article.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a></li>)}</ul></details>}
          </div>
        </div>
      </article>
      <nav
        className="editorial-section journal-pagination"
        aria-label="文章導覽"
      >
        <div>
          {previous && (
            <Link href={`/journal/${previous.slug}`}>
              <small>← 上一篇</small>
              {previous.title}
            </Link>
          )}
        </div>
        <div>
          {next && (
            <Link href={`/journal/${next.slug}`}>
              <small>下一篇 →</small>
              {next.title}
            </Link>
          )}
        </div>
      </nav>
      <section className="editorial-section journal-related" aria-labelledby="journal-related-title">
        <div className="editorial-section-head">
          <h2 id="journal-related-title">延伸閱讀</h2>
          <Link href="/journal" className="editorial-text-link">
            全部文章 →
          </Link>
        </div>
        <div className="journal-grid">
          {journalArticles
            .filter(a => a.slug !== slug)
            .slice(0, 3)
            .map(a => (
              <JournalCard key={a.slug} article={a} />
            ))}
        </div>
      </section>
    </div>
  );
}
