import { BRAND_LOGO_PATH } from "@shared/branding";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Monitor, Smartphone } from "lucide-react";
import { journalArticles } from "@shared/journal";
import { reviewUrl } from "./config";

type Entry = {
  id: string;
  title: string;
  path?: string;
  email?: number;
  note?: string;
};
const entry = (title: string, path: string, note?: string): Entry => ({
  id: path,
  title,
  path,
  note,
});
const groups: { title: string; entries: Entry[] }[] = [
  {
    title: "網站主要頁面",
    entries: [
      entry("首頁", "/"),
      entry("商品列表", "/products"),
      entry("一般商品詳細", "/products/d001-moon-secret"),
      entry("純客製商品詳細", "/products/custom-deposit-product"),
      entry("塔羅客製商品詳細", "/products/tarot-crystal-deposit-product"),
      entry("客製化方案", "/custom"),
      entry("品牌故事", "/about", "可切換長頁與雜誌模式"),
      entry("水晶創業全能班", "/crystal-workshop"),
      entry("生命靈數體驗課", "/crystal-workshop?tab=experience"),
      entry("水晶知識庫", "/knowledge"),
      entry("水晶測驗", "/quiz", "可操作選項查看結果"),
      entry("水晶專欄列表", "/journal"),
      ...journalArticles.map(article =>
        entry(article.title, `/journal/${article.slug}`)
      ),
    ],
  },
  {
    title: "購物與會員",
    entries: [
      entry("購物袋與結帳", "/checkout", "已放入示範商品；可點右上購物袋"),
      entry("結帳登入入口", "/checkout/start?guest=1"),
      entry("會員登入", "/login?guest=1"),
      entry("會員註冊", "/register?guest=1"),
      entry("忘記密碼", "/forgot-password?guest=1"),
      entry("重設密碼表單", "/reset-password?token=review-only&guest=1"),
      entry("重設密碼無效連結", "/reset-password?guest=1"),
      entry("Email 驗證成功", "/verify-email?token=review-only"),
      entry("Email 驗證失敗", "/verify-email?token=review-only&state=error"),
      entry("會員中心", "/member", "可查看示範訂單、優惠券與個人資料"),
    ],
  },
  {
    title: "四種客製表單",
    entries: [
      entry("A 純客製表單", "/custom/form?order=REVIEW-deposit"),
      entry("B 塔羅 × 水晶表單", "/custom/form-b?order=REVIEW-deposit"),
      entry("C 脈輪檢測 × 水晶表單", "/custom/form-c?order=REVIEW-deposit"),
      entry("D 生命靈數 × 水晶表單", "/custom/form-d?order=REVIEW-deposit"),
      entry("項鍊規格表單", "/custom/form?order=REVIEW-deposit&spec=necklace"),
      entry("吊飾規格表單", "/custom/form?order=REVIEW-deposit&spec=pendant"),
      entry("尚未付款的表單入口", "/custom/form"),
    ],
  },
  {
    title: "訂單結果",
    entries: [
      entry("付款完成", "/order/REVIEW-paid"),
      entry("客製訂金完成", "/order/REVIEW-deposit"),
      entry("等待付款", "/order/REVIEW-pending"),
      entry("匯款資料已送出", "/order/REVIEW-atm"),
      entry("付款未完成", "/order/REVIEW-failed"),
      entry("已出貨", "/order/REVIEW-shipped"),
    ],
  },
  {
    title: "尾款付款",
    entries: [
      entry("待付尾款", "/balance/REVIEW-pending"),
      entry("尾款已完成", "/balance/REVIEW-paid"),
      entry("填寫尾款匯款資料", "/balance/REVIEW-transfer"),
      entry("尾款匯款已送出", "/balance/REVIEW-atm"),
      entry("尾款付款未完成", "/balance/REVIEW-failed"),
      entry("尾款連結已取消", "/balance/REVIEW-cancelled"),
    ],
  },
  {
    title: "服務與政策",
    entries: [
      entry("購物說明", "/shopping-guide"),
      entry("聯絡我們", "/contact"),
      entry("服務條款", "/terms"),
      entry("隱私政策", "/privacy"),
      entry("404 找不到頁面", "/404"),
    ],
  },
  {
    title: "顧客通知信",
    entries: [
      "Email 驗證信",
      "密碼重設信",
      "訂單確認信",
      "出貨通知信",
      "客製資料提醒信",
      "客製資料再次提醒信",
    ].map((title, index) => ({
      id: `email-${index + 1}`,
      title,
      email: index + 1,
    })),
  },
];
const emails = import.meta.glob("./emails/[1-6].html", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;
const allEntries = groups.flatMap(group => group.entries);

export default function ReviewDashboard() {
  const [selected, setSelected] = useState<Entry>(allEntries[0]);
  const [mobile, setMobile] = useState(false);
  const [visited, setVisited] = useState<string[]>([]);
  const frameArea = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  const targetWidth = mobile ? 390 : 1440;
  const targetHeight = mobile ? 844 : 900;
  const scale = availableWidth ? Math.min(1, availableWidth / targetWidth) : 1;
  useEffect(() => {
    if (!frameArea.current) return;
    const observer = new ResizeObserver(([item]) =>
      setAvailableWidth(item.contentRect.width)
    );
    observer.observe(frameArea.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    document.documentElement.classList.add("storefront");
    document.title = "確認總覽｜椛 · LaFleur";
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex, nofollow";
    document.head.append(robots);
    try {
      setVisited(
        JSON.parse(sessionStorage.getItem("customer-review-visited") ?? "[]")
      );
    } catch {
      /* empty history */
    }
    return () => robots.remove();
  }, []);
  // Derive the document in the same render as its title and iframe key.
  // An effect would first mount the new frame with the previous email's HTML.
  const emailHtml = selected.email
    ? emails[`./emails/${selected.email}.html`]
        ?.replaceAll("./brand-logo.png", BRAND_LOGO_PATH)
        .replace(/<a\b[^>]*>/gi, tag =>
          tag
            .replace(/\shref=("[^"]*"|'[^']*')/gi, "")
            .replace("<a", '<a aria-disabled="true" tabindex="-1"')
        )
    : undefined;
  const choose = (item: Entry) => {
    setSelected(item);
    setVisited(previous => {
      const next = Array.from(new Set([...previous, item.id]));
      sessionStorage.setItem("customer-review-visited", JSON.stringify(next));
      return next;
    });
  };
  return (
    <main className="customer-review">
      <header className="review-header">
        <div>
          <p className="editorial-kicker">LAFLEUR / DESIGN REVIEW</p>
          <h1>確認總覽</h1>
          <p>
            逐頁查看設計與不同流程狀態。已查看標記只記錄在目前瀏覽器，不代表已核准。
          </p>
        </div>
        <div className="review-count">
          <strong>{visited.length.toString().padStart(2, "0")}</strong>
          <span>/ {allEntries.length} 已查看</span>
        </div>
      </header>
      <p className="review-notice">
        示範模式：使用虛構訂單與會員資料，商品資料為展示用快照；付款、資料送出與寄信均停用。此入口僅供本機及
        Preview 確認。
      </p>
      <div className="review-workspace">
        <aside className="review-directory" aria-label="確認頁面清單">
          {groups.map((group, index) => (
            <section key={group.title}>
              <h2>
                <span>{String(index + 1).padStart(2, "0")}</span>
                {group.title}
                <small>{group.entries.length}</small>
              </h2>
              <ul>
                {group.entries.map(item => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => choose(item)}
                      aria-current={
                        selected.id === item.id ? "page" : undefined
                      }
                    >
                      {item.title}
                      {visited.includes(item.id) && (
                        <Check size={12} aria-label="已查看" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </aside>
        <section className="review-viewer" aria-label="頁面預覽">
          <div className="review-toolbar">
            <div>
              <h2>{selected.title}</h2>
              <p>
                {selected.note ??
                  (selected.email
                    ? "以實際郵件模板產生，信內連結停用。"
                    : "可捲動查看完整頁面，選項可操作；不會送出資料。")}
              </p>
            </div>
            <div className="review-tools">
              <button
                type="button"
                onClick={() => setMobile(false)}
                aria-pressed={!mobile}
                aria-label="桌面預覽"
              >
                <Monitor size={16} />
              </button>
              <button
                type="button"
                onClick={() => setMobile(true)}
                aria-pressed={mobile}
                aria-label="手機預覽"
              >
                <Smartphone size={16} />
              </button>
              {selected.path && (
                <a
                  href={reviewUrl(selected.path)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="另開完整頁面"
                >
                  <ArrowUpRight size={17} />
                </a>
              )}
            </div>
          </div>
          <div
            ref={frameArea}
            className={`review-frame-area${mobile ? " review-frame-mobile" : ""}`}
            style={{ height: targetHeight * scale, minHeight: 0, boxSizing: "content-box" }}
          >
            <iframe
              style={{
                width: targetWidth,
                height: targetHeight,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
              }}
              key={`${selected.id}-${mobile}`}
              title={`${selected.title}預覽`}
              src={selected.path ? reviewUrl(selected.path) : undefined}
              srcDoc={selected.email ? emailHtml : undefined}
              sandbox={
                selected.email
                  ? ""
                  : "allow-scripts allow-same-origin allow-top-navigation-by-user-activation"
              }
            />
          </div>
          <p className="review-viewer-note">
            目前以 {targetWidth} × {targetHeight}px 視窗顯示。可另開完整頁面，確認實際裝置上的字級、觸控與動畫。
          </p>
        </section>
      </div>
    </main>
  );
}
