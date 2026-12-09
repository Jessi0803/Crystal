import type { ReactNode } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import { Link } from "wouter";

type LegalSection = { title: string; content: ReactNode };

export default function LegalDocumentLayout({ eyebrow, title, updatedAt, intro, sections }: {
  eyebrow: string;
  title: string;
  updatedAt: string;
  intro: ReactNode;
  sections: LegalSection[];
}) {
  const isPrivacy = eyebrow === "PRIVACY POLICY";
  return (
    <div className="legal-editorial page-enter">
      <header className="legal-opening">
        <nav className="legal-breadcrumb" aria-label="麵包屑">
          <Link href="/">首頁</Link><ChevronRight size={12} aria-hidden="true" /><span aria-current="page">{title}</span>
        </nav>
        <p className="editorial-kicker">{eyebrow} / LAFLEUR</p>
        <div className="legal-title-row">
          <h1>{title}</h1>
          <p>最後更新：<time dateTime="2026-09-14">{updatedAt}</time></p>
        </div>
      </header>
      <main className="legal-reading-layout">
        <aside className="legal-directory">
          <nav aria-label={`${title}章節索引`}>
            <p className="editorial-kicker">IN THIS DOCUMENT</p>
            <ol>{sections.map((section, index) => (
              <li key={section.title}><a href={`#legal-section-${index}`}><span>{String(index + 1).padStart(2, "0")}</span>{section.title}</a></li>
            ))}</ol>
          </nav>
        </aside>
        <div className="legal-document">
          <div className="legal-introduction">{intro}</div>
          {sections.map((section, index) => (
            <section className="legal-section" key={section.title} aria-labelledby={`legal-section-${index}`}>
              <h2 id={`legal-section-${index}`}><span>{String(index + 1).padStart(2, "0")}</span>{section.title}</h2>
              <div className="legal-section-copy">{section.content}</div>
            </section>
          ))}
          <footer className="legal-document-footer">
            <div><p className="editorial-kicker">HERE TO HELP</p><p>如有疑問，歡迎與我們聯繫</p><Link href="/contact" className="editorial-text-link">聯絡我們 <ArrowRight size={14} aria-hidden="true" /></Link></div>
            <Link href={isPrivacy ? "/terms" : "/privacy"} className="legal-companion-link">{isPrivacy ? "服務條款" : "隱私政策"}<ArrowRight size={14} aria-hidden="true" /></Link>
          </footer>
        </div>
      </main>
    </div>
  );
}
