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
  return (
    <div className="editorial-page">
      <article>
        <header className="journal-article-head editorial-section">
          <nav aria-label="麵包屑">
            <Link href="/">首頁</Link>
            <span> / </span>
            <Link href="/journal">水晶專欄</Link>
            <span> / {article.category}</span>
          </nav>
          <p className="editorial-kicker">{article.category}</p>
          <h1>{article.title}</h1>
          <p>{article.excerpt}</p>
          <small>椛 · LaFleur 編輯室</small>
        </header>
        <div className="editorial-section journal-cover">
          <img
            src={article.image}
            alt={article.imageAlt}
            fetchPriority="high"
          />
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
                <h2>{section.heading}</h2>
                {section.paragraphs.map(p => (
                  <p key={p}>{p}</p>
                ))}
              </section>
            ))}
            <aside className="journal-note">
              <p>讓喜歡，成為日常的陪伴。</p>
              <Link href="/products" className="editorial-text-link">
                探索水晶飾品 →
              </Link>
              <Link href="/custom" className="editorial-text-link">
                認識客製化 →
              </Link>
            </aside>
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
      <section className="editorial-section">
        <div className="editorial-section-head">
          <h2>延伸閱讀</h2>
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
