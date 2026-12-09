import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { journalArticles } from "@shared/journal";
import { JournalCard } from "@/components/JournalSection";

export default function Journal() {
  const [featured, ...articles] = journalArticles;
  return (
    <div className="editorial-page journal-index">
      <header className="editorial-section journal-index-head">
        <p className="editorial-kicker">THE LAFLEUR JOURNAL</p>
        <h1>水晶專欄</h1>
        <p>關於水晶，也關於日常。<br />從招財寓意、月光石到幽靈景觀，把喜歡讀得更明白。</p>
      </header>
      <section className="editorial-section journal-index-feature" aria-label="本期選讀">
        <Link href={`/journal/${featured.slug}`} className="journal-index-feature-photo">
          <img src={featured.image} alt={featured.imageAlt} fetchPriority="high" />
        </Link>
        <div className="journal-index-feature-copy">
          <p className="editorial-kicker">EDITOR’S PICK / {featured.category}</p>
          <h2><Link href={`/journal/${featured.slug}`}>{featured.title}</Link></h2>
          <p>{featured.excerpt}</p>
          <Link href={`/journal/${featured.slug}`} className="editorial-text-link">閱讀這篇筆記 <ArrowRight size={17} strokeWidth={1.2} aria-hidden="true" /></Link>
        </div>
      </section>
      <section className="editorial-section journal-index-stories" aria-labelledby="journal-more-title">
        <div className="journal-index-section-head"><p className="editorial-kicker">MORE TO DISCOVER</p><h2 id="journal-more-title">繼續翻閱</h2><span>{String(articles.length).padStart(2, "0")} 篇筆記</span></div>
        <div className="journal-grid">
          {articles.map(article => <JournalCard key={article.slug} article={article} />)}
        </div>
      </section>
    </div>
  );
}
