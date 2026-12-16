import { Link } from "wouter";
import { ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <section className="not-found-editorial page-enter" aria-labelledby="not-found-title">
      <div className="not-found-number" aria-hidden="true">404<span>PAGE NOT FOUND</span></div>
      <div className="not-found-copy">
        <p className="editorial-kicker">LAFLEUR / A DIFFERENT PATH</p>
        <h1 id="not-found-title">這一頁，暫時找不到</h1>
        <p>頁面可能已移動，或連結已失效。<br />從這裡繼續，找到喜歡的日常風景。</p>
        <Link href="/" className="editorial-button">回到首頁 <ArrowRight size={15} aria-hidden="true" /></Link>
        <nav aria-label="繼續探索" className="not-found-links">
          <Link href="/products">瀏覽水晶飾品 <ArrowRight size={14} aria-hidden="true" /></Link>
          <Link href="/contact">聯絡我們 <ArrowRight size={14} aria-hidden="true" /></Link>
        </nav>
      </div>
    </section>
  );
}
