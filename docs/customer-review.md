# 客戶確認總覽

入口：`/__review`。本機例：`http://localhost:3200/__review`。

- 本機 development 與 `VERCEL_ENV=preview` 的建置會開啟。
- `VERCEL_ENV=production` 的正式建置會移除總覽及示範 runtime 的動態模組。正式網站的 `/__review` 走既有 404。
- 不需新增 Vercel 環境變數；現有 SPA rewrite 可處理此路徑。
- 頁面右側提供 1440 × 900px 桌面與 390 × 844px 手機預覽，並可另開完整頁面。
- 「已查看」存在目前分頁的 sessionStorage，不是客戶核准紀錄。

## 資料與操作範圍

示範頁使用 `?review=demo`，載入實際 React 頁面；商品使用 repo 的靜態展示資料，訂單、會員、優惠券、銀行帳號均為虛構資料。它不提供後台權限，也不影響正常網址的登入與訂單權限檢查。

此模式的 tRPC 請求全部由瀏覽器端 fixture 回應，不回退到實際 API。付款、表單送出、寄信、檔案上傳及超商選店停用；Email 驗證僅模擬自動成功／失敗畫面。示範購物袋使用獨立 storage key，不覆蓋正常購物袋。

iframe 的章節、選項、閱讀模式與捲動可以操作；信件中的連結停用。正常頁面與示範頁都沒有加入後台入口。這是樣式驗收工具，不是金流、物流或寄信端到端測試。

## 通知信更新

通知信為實際模板使用虛構資料生成的 HTML 快照，並非圖片。更新 `server/email.ts` 後，執行 `node scripts/preview-customer-emails.mjs`（Resend 由記憶體替身攔截，不寄信），再將 `artifacts/customer-email-previews/1.html` 至 `6.html` 更新至 `client/src/review/emails/`。

## 驗證

- `pnpm run check`
- `pnpm exec vitest run server/customerReview.test.ts`
- 分別以 `VERCEL_ENV=production` 與 `VERCEL_ENV=preview` 執行 Vite build，確認前者不產生 ReviewDashboard/runtime chunks，後者有。
- 本機檢查總覽、客製表單、訂單完成、尾款、結帳、會員及通知信。
