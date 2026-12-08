import { BRAND_LOGO_PATH } from "@shared/branding";

/**
 * 全站品牌：Logo 圖檔路徑 + 文字標誌（圖載入失敗時使用）
 * 換 Logo：更新 shared/branding.ts 的共用圖檔路徑
 */
export const BRAND_LOGO_SRC = BRAND_LOGO_PATH;

export function BrandTextMark({
  variant = "dark",
  align = "center",
}: {
  variant?: "dark" | "light";
  align?: "center" | "start";
}) {
  const light = variant === "light";
  return (
    <div
      className={`flex flex-col gap-0.5 select-none ${align === "start" ? "items-start" : "items-center"}`}
    >
      <div className="flex items-baseline gap-1.5">
        <span
          className={`text-[1.6rem] leading-none ${light ? "text-white" : "text-sf-ink"}`}
          style={{
            fontFamily: "'Noto Serif TC', serif",
            fontWeight: 300,
            letterSpacing: "0.05em",
          }}
        >
          椛
        </span>
        <span
          className={`text-[0.6rem] ${light ? "text-white/50" : "text-sf-muted"}`}
          style={{
            fontFamily: "'Noto Sans TC', sans-serif",
            fontWeight: 300,
            letterSpacing: "0.1em",
          }}
        >
          ˙
        </span>
        <span
          className={`text-[1.4rem] leading-none italic ${light ? "text-white" : "text-sf-ink"}`}
          style={{
            fontFamily: "'Cormorant Garamond', 'Georgia', serif",
            fontWeight: 300,
            letterSpacing: "0.08em",
          }}
        >
          LaFleur
        </span>
      </div>
      <span
        className={`text-[0.45rem] tracking-[0.35em] ${light ? "text-white/50" : "text-sf-muted"}`}
        style={{ fontFamily: "'Noto Sans TC', sans-serif", fontWeight: 300 }}
      >
        CRYSTAL ENERGY
      </span>
    </div>
  );
}

/** 保留原始圖檔，以容器裁去透明留白，避免縮小真正的標誌。 */
export function BrandImageMark({ variant = "dark" }: { variant?: "dark" | "light" }) {
  return (
    <span className={`brand-image-mark${variant === "light" ? " brand-image-mark-light" : ""}`}>
      <img src={BRAND_LOGO_PATH} alt="椛 · LaFleur · CRYSTAL ENERGY" width={2172} height={724} draggable={false} />
    </span>
  );
}
