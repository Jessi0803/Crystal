# 商品主要與次要色系

主要色系沿用 `products.color`（varchar(100)）；新增 `products.secondaryColor`（varchar(100)，允許 NULL）。選項共用 `shared/productColors.ts`：淡色系、灰白黑色系、暗色系、繽紛色系、藍色系、暖色系。

後台「商品與庫存 → 編輯／新增商品 → 商品色系」可設定。非客製商品的主要與次要色系皆為選填。主要色系可選「無主要色系」清空，儲存為空字串；次要色系可選「無次要色系」清空，儲存為 SQL NULL。主次不可相同。API 省略次要色系時保留既有值；明確傳 null 或空字串時清除。既有自由文字不會自動猜測，後台會顯示舊值並提示重新選擇。

## Migration 與預填

1. 先備份商品的 id、color、secondaryColor（若欄位尚未新增，備份 id、color）。
2. 手動執行 `drizzle/0050_product_secondary_color.sql`，新增可空欄位。已存在時不可重複執行 DDL。
3. 手動執行 `drizzle/0051_bracelet_color_schemes.sql`，預填 31 款手鍊；依 2026-12-10 商品主圖核對清單判讀。
4. 核對 31 款結果，再部署使用新 schema 的應用程式。欄位 migration 必須先於部署，以免 SELECT 讀取不存在的 secondaryColor。

預填 SQL 逐筆比對核對時的原 color 且 secondaryColor 必須為 NULL，避免覆蓋後續人工編輯。它可重複執行，已套用的資料不會再次變更。項鍊、吊飾、周邊與客製服務不在此次預填範圍，仍可由後台手動設定。

## 驗證

- `pnpm run check`
- `pnpm exec vitest run server/products.colors.test.ts server/products.publish.test.ts server/products.topSellers.test.ts server/productPage.test.ts`（20 項）
- `pnpm run build`、`pnpm run check:vercel`
- 測試叢集已新增 secondaryColor；31 款 migration 以交易內暫時樣本測試，驗證值、重跑無變更、清空 NULL 後全部回滾。
- 本機後台以測試商品實際儲存次要色系，重開核對；清空後再次儲存、重開核對。

商品色系設定與測驗規則分開維護；後續的六種色系測驗推薦規則見 `docs/quiz-recommendations.md`。

## 2026-12-10 正式套用紀錄

經使用者明確同意，已確認 CURRENT_USER 前綴 `2NtQ6iWnaDtLLkT`，在正式 crystal 叢集新增可空 secondaryColor 欄位並預填 31 款手鍊。31 款逐筆核對通過，其中 3 款無次要色系、保留 NULL；其餘 17 件商品的色系欄位維持原值。套用前後快照保存在本機 artifacts/product-colour-review/production-before-* 與 production-after-*，供必要時核對原值。應用程式版本以目前分支的部署為準。
