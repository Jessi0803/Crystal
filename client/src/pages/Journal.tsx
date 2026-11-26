import { journalArticles } from "@shared/journal";
import { JournalCard } from "@/components/JournalSection";
export default function Journal() {
  return (
    <div className="editorial-page">
      <header className="editorial-section journal-index-head">
        <p className="editorial-kicker">THE LAFLEUR JOURNAL</p>
        <h1>水晶專欄</h1>
        <p>
          從一顆水晶的光，讀到日常裡的溫柔。
          <br />
          選晶、保養與手作靈感，陪你慢慢找到自己的節奏。
        </p>
      </header>
      <div className="editorial-section journal-grid">
        {journalArticles.map(article => (
          <JournalCard key={article.slug} article={article} />
        ))}
      </div>
    </div>
  );
}
