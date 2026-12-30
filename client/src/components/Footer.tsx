// 日日好日 — Footer
// Design: 法式氣質＋溫柔浪漫 — 深棕底頁尾，品牌與聯絡資訊
import { Link } from "wouter";
import { Instagram } from "lucide-react";
import { INSTAGRAM_PROFILE_URL, THREADS_PROFILE_URL } from "@/const";
import { BrandImageMark } from "./BrandMark";
import LineLogo from "./LineLogo";
import ThreadsLogo from "./ThreadsLogo";

export default function Footer() {
  return (
    <footer data-site-footer className="bg-sf-ink text-white">
      {/* Main Footer — Brand Only */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8">

          {/* Brand */}
          <div>
            <div className="mb-4">
              <BrandImageMark variant="light" />
            </div>
            <p className="text-xs font-body font-light leading-relaxed text-white/60 max-w-[320px]">
              <span className="block">結合能量水晶 × 情緒療癒 × 個人轉運，</span>
              <span className="block whitespace-nowrap">讓每一天，都成為好日子。</span>
            </p>
          </div>

          {/* Right: links + social */}
          <div className="flex flex-col items-start sm:items-end gap-5">
            <nav aria-label="頁尾連結" className="footer-text-links">
              <div className="footer-text-link-column">
                <Link href="/custom">訂製方案</Link>
                <Link href="/journal">水晶專欄</Link>
                <Link href="/contact">聯絡我們</Link>
              </div>
              <div className="footer-text-link-column">
                <Link href="/terms">服務條款</Link>
                <Link href="/privacy">隱私政策</Link>
              </div>
            </nav>
            <div className="flex items-center gap-3">
              <a
                href={INSTAGRAM_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full border border-white/25 flex items-center justify-center hover:border-white/60 transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="w-3.5 h-3.5 text-white/70" />
              </a>
              <a
                href="https://line.me/R/ti/p/@011tymeh"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full border border-white/25 flex items-center justify-center hover:border-white/60 transition-colors"
                aria-label="LINE"
              >
                <LineLogo className="w-4 h-4 text-white/70" />
              </a>
              <a
                href={THREADS_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full border border-white/25 flex items-center justify-center hover:border-white/60 transition-colors"
                aria-label="Threads"
              >
                <ThreadsLogo className="w-3.5 h-3.5 text-white/70" />
              </a>
            </div>
          </div>
        </div>
      </div>

    </footer>
  );
}
