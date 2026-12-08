// 日日好日 — Footer
// Design: 法式氣質＋溫柔浪漫 — 深棕底頁尾，品牌與聯絡資訊
import { Link } from "wouter";
import { Instagram } from "lucide-react";
import { BrandImageMark } from "./BrandMark";
import LineLogo from "./LineLogo";

export default function Footer() {
  return (
    <footer className="bg-sf-ink text-white">
      {/* Main Footer — Brand Only */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8">

          {/* Brand */}
          <div>
            <div className="mb-4">
              <BrandImageMark variant="light" />
            </div>
            <p className="text-xs font-body font-light leading-relaxed text-white/60 max-w-[260px]">
              結合能量水晶 × 情緒療癒 × 個人轉運，讓每一天都成為好日子。
            </p>
          </div>

          {/* Right: links + social */}
          <div className="flex flex-col items-start sm:items-end gap-5">
            <Link href="/custom" className="text-xs tracking-widest text-white/80 hover:text-white transition-colors">客製化方案</Link>
            <Link href="/journal" className="text-xs tracking-widest text-white/80 hover:text-white">水晶專欄</Link>
            <Link href="/contact">
              <span className="text-xs font-body tracking-[0.12em] text-white/70 hover:text-white transition-colors cursor-pointer">
                聯絡我們
              </span>
            </Link>
            <div className="flex items-center gap-3">
              <a
                href="https://www.instagram.com/gooday_tarot_"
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
            </div>
          </div>
        </div>
      </div>

    </footer>
  );
}
