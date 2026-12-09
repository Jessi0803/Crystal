// 日日好日 — Knowledge Page
// Design: Vacanza-inspired minimal accordion layout
import { useState } from "react";
import { Link } from "wouter";
import { Plus, Minus, ArrowRight } from "lucide-react";
import { crystalKnowledge } from "@/lib/data";

const additionalKnowledge = [
  {
    id: 5,
    title: "水晶的顏色代表什麼意思？",
    category: "水晶入門",
    content: "水晶的顏色與其能量特性密切相關。粉色（粉水晶）對應心輪，主愛情與療癒；紫色（紫水晶）對應頂輪，主靈性與智慧；黃色（黃水晶）對應太陽神經叢，主財富與自信；黑色（黑曜石）對應根輪，主保護與接地氣；白色（白水晶）被稱為萬用水晶，可放大其他水晶的能量。",
    icon: "palette"
  },
  {
    id: 6,
    title: "第一次買水晶，從哪裡開始？",
    category: "選購指南",
    content: "建議初學者從白水晶或粉水晶開始。白水晶是最通用的能量石，適合所有人；粉水晶能量溫柔，適合想提升自我愛與人際關係者。選購時，最重要的是「感覺」——哪顆讓你有吸引力就選哪顆，直覺往往是最好的嚮導。",
    icon: "gem"
  },
  {
    id: 7,
    title: "水晶可以多人共用嗎？",
    category: "常見問題",
    content: "能量學說認為水晶會吸收配戴者的能量，因此不建議多人共用，尤其是用於個人能量調整的手鍊。若要送人，建議在送出前先進行淨化，讓水晶恢復中性狀態，再由新主人重新設定意圖。",
    icon: "users"
  },
  {
    id: 8,
    title: "水晶碎了或裂了，代表什麼？",
    category: "常見問題",
    content: "水晶碎裂可能有幾個原因：物理碰撞、溫差過大、或能量飽和。部分能量學說認為水晶碎裂是因為它「完成了使命」或「吸收了過多負能量」。無論如何，碎裂的水晶可以感謝它的陪伴，然後以自然方式處理（如埋入土中）。",
    icon: "heart-crack"
  }
];

const allKnowledge = [...crystalKnowledge, ...additionalKnowledge];

export default function Knowledge() {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState("全部");

  const categories = ["全部", "水晶入門", "選購指南", "保養方法", "配戴方式", "常見問題"];

  const filtered = activeCategory === "全部"
    ? allKnowledge
    : allKnowledge.filter((k) => k.category === activeCategory);

  return (
    <div className="knowledge-page page-enter">
      <div className="knowledge-shell">
        <header className="knowledge-hero">
          <div className="knowledge-hero-copy">
            <p className="knowledge-kicker">THE CRYSTAL NOTES / LAFLEUR</p>
            <h1>認識水晶，<br />從日常開始</h1>
            <p className="knowledge-hero-description">關於挑選、配戴與照顧。<br />慢慢了解，找到屬於你的相處方式。</p>
            <a href="#crystal-notes" className="knowledge-text-link">翻閱水晶筆記 <ArrowRight size={17} strokeWidth={1.2} aria-hidden="true" /></a>
          </div>
          <figure className="knowledge-hero-photo">
            <img src="/images/editorial/brand-light-v1.jpg" alt="自然光下的白水晶與亞麻布" />
            <figcaption>01 / LIGHT & MATERIAL</figcaption>
          </figure>
          <span className="knowledge-margin-note" aria-hidden="true">A LITTLE CLOSER TO YOUR CRYSTAL</span>
        </header>

        <section id="crystal-notes" className="knowledge-notes" aria-labelledby="knowledge-notes-title">
          <div className="knowledge-section-heading">
            <div><p className="knowledge-kicker">A GUIDE TO THE EVERYDAY</p><h2 id="knowledge-notes-title">水晶知識庫</h2></div>
            <p>選一個此刻想了解的細節</p>
          </div>
          <nav className="knowledge-filters" aria-label="水晶知識分類">
            {categories.map(cat => (
              <button key={cat} type="button" aria-pressed={activeCategory === cat}
                onClick={() => { setActiveCategory(cat); setExpandedId(null); }}>{cat}</button>
            ))}
          </nav>
          <div className="knowledge-note-grid">
            {filtered.map(item => (
              <article key={item.id} className="knowledge-note">
                <p className="knowledge-note-category">{item.category}</p>
                <h3>
                  <button type="button" onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                    aria-expanded={expandedId === item.id} aria-controls={`crystal-note-${item.id}`}>
                    <span>{item.title}</span>
                    {expandedId === item.id ? <Minus size={17} strokeWidth={1.2} aria-hidden="true" /> : <Plus size={17} strokeWidth={1.2} aria-hidden="true" />}
                  </button>
                </h3>
                <div id={`crystal-note-${item.id}`} hidden={expandedId !== item.id} className="knowledge-note-content">
                  <p>{item.content}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="knowledge-discover" aria-labelledby="knowledge-discover-title">
          <figure><img src="/images/editorial/knowledge-candle-crystal-pexels-6766269.jpg" alt="柔焦燭光前，白色陶盤上的天然白水晶" loading="lazy" /></figure>
          <div className="knowledge-discover-copy">
            <p className="knowledge-kicker">A MOMENT FOR YOURSELF</p>
            <h2 id="knowledge-discover-title">讓直覺，帶你靠近一點</h2>
            <p>還沒有方向也沒關係。<br />從三個簡單的問題，探索此刻的偏好。</p>
            <Link href="/quiz" className="knowledge-text-link">開始水晶測驗 <ArrowRight size={17} strokeWidth={1.2} aria-hidden="true" /></Link>
            <Link href="/products" className="knowledge-shop-link">或，慢慢逛逛所有飾品</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
