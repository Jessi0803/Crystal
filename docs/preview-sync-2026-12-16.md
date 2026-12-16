# Preview 同步記錄：2026-12-16

## 範圍

Preview 分支 `codex/storefront-style-refresh` 同步正式 `main` 的 `07a96f3`，保留已上線的銀行帳戶設定、訂單權限檢查、舊訂單帳戶快照與 ATM 優惠券保留修正。品牌內容、專欄整合、商品效能、登入安全與庫存流程調整一併納入 Preview；本次不更新正式站程式。

## 0052 狀態

經使用者另外確認後，已在正式 `crystal` 補上缺少的：

- `users.sessionVersion`
- `inventoryLocks.purchaseOptionId`
- `inventory_locks_product_expiry_idx`
- `inventory_locks_order_idx`

其餘欄位原本已符合。兩款商品的 `wristSizePriceRules` 都已有值，未執行價格更新；執行前後比對一致。測試 `crystal-test` 已具備同等結構。

Preview 原先使用正式資料庫，本次維持原有設定，未改資料庫連線。確認總覽的 `review=demo` 仍使用隔離示範資料，停用資料送出與付款。

## 驗證

- TypeScript 檢查通過。
- 一般測試：609 項通過，29 項依既有條件跳過。
- 另行啟用的隔離資料庫整合測試：24 項通過，涵蓋優惠券、轉帳庫存保留與模擬 PayPal 付款；使用測試叢集並清理自有資料，外部付款及通知停用。
- 正式 build 與 `check:vercel` 通過。
- 公開前端產物未包含實際銀行帳號。

其餘需外部服務或完整瀏覽器環境的驗收，不等同已由上述測試涵蓋。
