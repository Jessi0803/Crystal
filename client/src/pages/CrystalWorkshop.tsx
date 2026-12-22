import { Link, useSearch } from "wouter";
import {
  entrepreneurModules,
  experienceFeatures,
  LINE_COURSE_URL,
} from "@shared/workshopContent";

export default function CrystalWorkshop() {
  const params = new URLSearchParams(useSearch());
  const experience = params.get("tab") === "experience";
  return (
    <div className={`editorial-page workshop-editorial workshop-refined ${experience ? "workshop-experience" : "workshop-entrepreneur"}`}>
      <header className="editorial-section workshop-head">
        <p className="editorial-kicker">LAFLEUR / WORKSHOP & COURSE</p>
        <h1>{experience ? "生命靈數體驗課" : "水晶創業全科班"}</h1>
        <p>
          一段留給自己的手作時光，或是一份事業的開始。
          <br />
          從水晶、設計到日常，我們陪你一步一步練習。
        </p>
        <nav className="workshop-tabs" aria-label="選擇課程">
          <Link
            href="/crystal-workshop?tab=experience"
            aria-current={experience ? "page" : undefined}
          >
            生命靈數體驗課
          </Link>
          <Link
            href="/crystal-workshop?tab=entrepreneur"
            aria-current={!experience ? "page" : undefined}
          >
            水晶創業全科班
          </Link>
        </nav>
      </header>
      {experience ? (
        <>
          <section className="editorial-section workshop-intro">
            <img src="/images/editorial/numerology-workshop-hands.jpg" alt="生命靈數體驗課中，雙手串製水晶手鍊的手作過程" width={851} height={1447} fetchPriority="high" />
            <div>
              <p className="editorial-kicker">EXPERIENCE / TAOYUAN</p>
              <h2>生命靈數水晶手鍊體驗課</h2>
              <p>
                從生命靈數認識自己，從色彩探索喜歡的模樣。在老師的陪伴下，完成一條能融入日常的水晶手鍊。
              </p>
              <ul className="workshop-facts">
                <li>桃園火車站約 7 分鐘車程</li>
                <li>1–4 人小班制</li>
                <li>約 1.5–2 小時</li>
                <li>不需手作經驗，從基礎開始引導</li>
              </ul>
              <a href="#enrollment" className="editorial-text-link">
                課程費用與報名 ↓
              </a>
            </div>
          </section>
          <section className="editorial-section">
            <div className="editorial-section-head">
              <div>
                <p className="editorial-kicker">COURSE FEATURES</p>
                <h2>課程特色</h2>
              </div>
            </div>
            <div className="workshop-feature-grid">
              {experienceFeatures.map((f, i) => (
                <article key={f.title}>
                  <p className="editorial-kicker">0{i + 1}</p>
                  <h3>{f.title}</h3>
                  <p>{f.detail}</p>
                </article>
              ))}
            </div>
          </section>
          <section className="editorial-section workshop-flow">
            <p className="editorial-kicker">COURSE OUTLINE</p>
            <h2>體驗課程流程</h2>
            <ol>
              <li>
                <span>01</span>
                <div>
                  <h3>生命靈數探索</h3>
                  <p>學習完整計算方式，認識生命靈數、缺數與連線解析。</p>
                </div>
              </li>
              <li>
                <span>02</span>
                <div>
                  <h3>設計與手作</h3>
                  <p>練習搭配色彩學、輔導設計與獨門手鍊堅實綁法。</p>
                </div>
              </li>
              <li>
                <span>03</span>
                <div>
                  <h3>水晶保養與淨化</h3>
                  <p>認識水晶保養、淨化與連結方式，交流水晶能量的文化觀點。</p>
                </div>
              </li>
            </ol>
          </section>
          <section
            className="editorial-section workshop-cooperation"
            id="cooperation"
          >
            <p className="editorial-kicker">BEYOND TAOYUAN</p>
            <h2>外縣市團體課程合作</h2>
            <p>
              主要於桃園開課。若其他縣市有 8
              位以上上課需求，並能提供合適場地，我們也可以到點授課。
            </p>
            <p>
              歡迎先告訴我們預計地點、人數與日期，再一起確認場地條件、材料與合作費用。
            </p>
            <a
              href={LINE_COURSE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="editorial-text-link"
            >
              洽談其他縣市合作 →
            </a>
          </section>
        </>
      ) : (
        <>
          <section className="editorial-section workshop-intro">
            <figure className="workshop-course-photo">
              <img src="/images/workshop-products.jpg" alt="創業班手鍊、項鍊與吊飾作品" fetchPriority="high" />
              <figcaption>OUR CREATIONS / 手鍊・項鍊・吊飾</figcaption>
            </figure>
            <div>
              <p className="editorial-kicker">
                ENTREPRENEUR COURSE
              </p>
              <h2>把喜歡的事，<br />練習成自己的事業</h2>
              <p>
                不只是學會串手鍊，更是練習選材、設計、表達與經營。從你的目標出發，把起步時的疑問，一個一個整理清楚。
              </p>
              <ul className="workshop-facts">
                <li>適合希望發展品牌或開創副業者</li>
                <li>3 件作品 × 6 種製作方法</li>
                <li>理論、選購與小資經營觀念</li>
                <li>桃園小檜溪區 · 預約制</li>
              </ul>
              <a href="#enrollment" className="editorial-text-link">
                課程費用與報名 ↓
              </a>
            </div>
          </section>
          <div className="editorial-section workshop-at-a-glance">
            <dl><div><dt>COURSE DURATION</dt><dd>約 <span>6</span> 小時</dd></div><div><dt>TAKE HOME</dt><dd><span>3</span> 件作品</dd></div><div><dt>HANDS-ON PRACTICE</dt><dd><span>6</span> 種製作方法</dd></div></dl>
            <nav aria-label="創業班章節"><a href="#course-content">課程內容 ↓</a><a href="#course-schedule">上課安排 ↓</a><a href="#enrollment">費用與諮詢 ↓</a></nav>
          </div>
          <section id="course-content" className="editorial-section workshop-modules">
            <div className="editorial-section-head">
              <div>
                <p className="editorial-kicker">
                  COURSE CONTENT
                </p>
                <h2>四項核心課程</h2>
              </div>
            </div>
            <div className="workshop-module-grid">
              {entrepreneurModules.map((m, i) => (
                <article key={m.title} className={`workshop-module workshop-module-${i + 1}`}>
                  <div className="workshop-module-heading"><p className="editorial-kicker">CHAPTER / 0{i + 1}</p><h3>{m.title}</h3></div>
                  <figure><img src={m.image} alt={m.alt} loading="lazy" /></figure>
                  <div className="workshop-module-copy">{m.paragraphs.map(p => <p key={p}>{p}</p>)}</div>
                </article>
              ))}
            </div>
          </section>
          <section id="course-schedule" className="editorial-section workshop-flow workshop-syllabus">
            <p className="editorial-kicker">A DAY OF LEARNING</p>
            <h2>課程安排</h2>
            <p>
              課程共約 6
              小時，以下為主要單元安排，其餘時間依學習進度與交流調整。
            </p>
            <ol>
              {[
                {
                  time: "2 HR",
                  title: "理論與知識／創業基礎",
                  text: "基礎美學、金屬材質與配件、水晶能量文化觀念、天然石與工具認識；主要課程（塔羅、生命靈數、星座三選一）及小資創業 SOP。",
                },
                {
                  time: "3 HR",
                  title: "療癒手作時間／三件作品",
                  text: "完整練習作品製作流程，將配色與打結技法應用在手鍊、項鍊、吊飾；學習 U 型扣技法與線材保護。",
                },
                {
                  time: "0.5 HR",
                  title: "淨化保養／喚醒與連結",
                  text: "整合製作技巧，認識淨化保養與水晶連結方式，建立後續配戴與照顧習慣。",
                },
              ].map(m => (
                <li key={m.title}>
                  <span>{m.time}</span>
                  <div>
                    <h3>{m.title}</h3>
                    <p>{m.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="workshop-small-note">
              IG 分享贈禮：許願蠟燭＋淨化水晶一包，活動安排請於報名時確認。
            </p>
          </section>
        </>
      )}
      <section className="workshop-enrollment" id="enrollment">
        <div className="workshop-enrollment-layout">
          <div className="workshop-enrollment-intro"><p className="editorial-kicker">YOUR NEXT CHAPTER</p><h2>留一段時間，<br />開始你的下一步</h2><p>透過官方 LINE，和我們聊聊你的學習目標，<br />一起確認適合的日期與課程安排。</p></div>
          <div className="workshop-enrollment-details">
          <p className="editorial-kicker">課程費用與報名</p>
          <p className="workshop-price">
            {experience ? "NT$ 2,500" : "早鳥 NT$ 12,888"}{" "}
            <small>/ {experience ? "含所有材料費" : "共約 6 小時"}</small>
          </p>
          <p>
            {experience
              ? "2 人同行每人折 NT$100；3 人同行每人折 NT$150。"
              : "兩人同行，每人再折 NT$888。"}
          </p>
          <p>透過官方 LINE 確認日期、課程細節與報名安排。</p>
          <a
            href={LINE_COURSE_URL}
            className="editorial-button"
            target="_blank"
            rel="noopener noreferrer"
          >
            聯繫 LINE 諮詢課程 ↗
          </a>
          </div>
        </div>
      </section>
    </div>
  );
}
