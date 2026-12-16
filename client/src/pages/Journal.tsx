import { Link } from "wouter";
import { useState } from "react";
import { ArrowRight, Plus, Minus } from "lucide-react";
import { journalArticles } from "@shared/journal";
import { JournalCard } from "@/components/JournalSection";
import { journalNotes } from "@shared/journalNotes";

const topics = ["全部", "選晶指南", "晶石知識", "配戴與保養"];
const articleTopics: Record<string, string> = {
  "wealth-crystals-guide": "選晶指南",
  "crystal-price-and-quality": "選晶指南",
  "protection-grey-moonstone": "選晶指南",
  "cats-eye-and-moonstone": "晶石知識",
  "phantom-quartz-guide": "晶石知識",
};

export default function Journal() {
  const [featured, ...articles] = journalArticles;
  const [topic, setTopic] = useState("全部");
  const [expanded, setExpanded] = useState<string | null>(null);
  const visibleArticles = topic === "全部" ? articles : journalArticles.filter(article => articleTopics[article.slug] === topic);
  const notes = journalNotes.filter(note => topic === "全部" || note.category === topic);
  return (
    <div className="editorial-page journal-index">
      <header className="editorial-section journal-index-head">
        <p className="editorial-kicker">THE LAFLEUR JOURNAL</p>
        <h1>水晶專欄</h1>
        <p>從一顆晶石的光，到每天配戴的小事。<br />把挑選、認識與照顧，慢慢讀進日常。</p>
        <a href="#journal-notes" className="journal-notes-shortcut">第一次認識水晶？從入門筆記開始 <ArrowRight size={15} strokeWidth={1.2} /></a>
      </header>
      <nav className="editorial-section journal-topics" aria-label="專欄主題">
        {topics.map(item => <button key={item} type="button" aria-pressed={topic === item} onClick={() => { setTopic(item); setExpanded(null); }}>{item}</button>)}
      </nav>
      {topic === "全部" && (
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
      )}
      {visibleArticles.length > 0 && (
      <section className="editorial-section journal-index-stories" aria-labelledby="journal-more-title">
        <div className="journal-index-section-head"><p className="editorial-kicker">{topic === "全部" ? "MORE TO DISCOVER" : "EXPLORE THE EDIT"}</p><h2 id="journal-more-title">{topic === "全部" ? "繼續翻閱" : topic}</h2><span>{String(visibleArticles.length).padStart(2, "0")} 篇筆記</span></div>
        <div className="journal-grid">
          {visibleArticles.map(article => <JournalCard key={article.slug} article={article} />)}
        </div>
      </section>
      )}
      <section id="journal-notes" className="editorial-section journal-notes" aria-labelledby="journal-notes-title">
        <header className="journal-notes-intro">
          <p className="editorial-kicker">THE EVERYDAY NOTES</p>
          <h2 id="journal-notes-title">{topic === "配戴與保養" ? "讓陪伴，久一點" : "從一個小問題開始"}</h2>
          <p>不必一次懂得所有。<br />先翻開此刻好奇的那一頁。</p>
          <figure><img src="/images/editorial/brand-light-v1.jpg" alt="柔和光線下的白水晶與亞麻布" loading="lazy" /><figcaption>LIGHT, MATERIAL & EVERYDAY</figcaption></figure>
        </header>
        <div className="journal-notes-list">
          {notes.map((note, index) => <article className="journal-note" key={note.title}>
            <h3><button type="button" aria-expanded={expanded === note.title} aria-controls={`journal-note-${index}`} onClick={() => setExpanded(expanded === note.title ? null : note.title)}><span className="journal-note-number">{String(index + 1).padStart(2, "0")}</span><span>{note.title}</span>{expanded === note.title ? <Minus size={17} strokeWidth={1.2} /> : <Plus size={17} strokeWidth={1.2} />}</button></h3>
            <div id={`journal-note-${index}`} hidden={expanded !== note.title} className="journal-note-content"><p>{note.content}</p>{note.href && <Link href={note.href} className="editorial-text-link">{note.linkLabel} <ArrowRight size={14} strokeWidth={1.2} /></Link>}</div>
          </article>)}
        </div>
      </section>
      <section className="editorial-section journal-discover">
        <p className="editorial-kicker">FIND YOUR OWN CONNECTION</p>
        <h2>讀懂一些，也留一點給直覺</h2>
        <p>從三個簡單的問題，探索此刻喜歡的水晶方向。</p>
        <Link href="/quiz" className="editorial-text-link">開始水晶測驗 <ArrowRight size={17} strokeWidth={1.2} /></Link>
      </section>
    </div>
  );
}
