import { Link } from "wouter";
import { journalArticles, type JournalArticle } from "@shared/journal";

export function JournalCard({
  article,
  className = "",
}: {
  article: JournalArticle;
  className?: string;
}) {
  return (
    <Link
      href={`/journal/${article.slug}`}
      className={`journal-card ${className}`}
    >
      <div className="journal-card-photo">
        <img src={article.image} alt={article.imageAlt} style={{ objectPosition: article.imagePosition }} loading="lazy" />
      </div>
      <div className="journal-card-copy">
        <p className="editorial-kicker">{article.category}</p>
        <h3>{article.title}</h3>
        <p>{article.excerpt}</p>
        <span className="editorial-text-link">閱讀文章 ↗</span>
      </div>
    </Link>
  );
}
export default function JournalSection() {
  return (
    <section
      className="editorial-section journal-home"
      aria-labelledby="journal-heading"
    >
      <div className="editorial-section-head">
        <div>
          <p className="editorial-kicker">THE LAFLEUR JOURNAL</p>
          <h2 id="journal-heading">水晶專欄</h2>
        </div>
        <Link href="/journal" className="editorial-text-link">
          瀏覽全部專欄 →
        </Link>
      </div>
      <div className="journal-featured">
        <JournalCard article={journalArticles[0]} className="journal-lead" />
        <div className="journal-side">
          {journalArticles.slice(1, 3).map(article => (
            <JournalCard key={article.slug} article={article} className="journal-compact" />
          ))}
        </div>
      </div>
      <div className="journal-bottom">
        {journalArticles.slice(3).map((article, index) => (
          <JournalCard key={article.slug} article={article} className={index === 1 ? "journal-compact" : ""} />
        ))}
      </div>
    </section>
  );
}
