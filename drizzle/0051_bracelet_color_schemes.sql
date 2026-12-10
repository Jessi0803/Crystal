-- 2026-12-10：依商品主圖核對清單預填 31 款手鍊整體色系。
-- 先套用 0050；執行前備份 id / color / secondaryColor。
-- 僅更新仍符合核對時原值的資料，避免覆蓋後續人工調整；可重複執行。
-- 不處理項鍊、吊飾、周邊或客製服務。

-- 月下密語手鍊
UPDATE `products` SET `color` = '灰白黑色系', `secondaryColor` = '淡色系'
WHERE `id` = 'd001-moon-secret' AND `color` <=> '月光白藍' AND `secondaryColor` IS NULL;

-- 蜜光之境手鍊
UPDATE `products` SET `color` = '暖色系', `secondaryColor` = '繽紛色系'
WHERE `id` = 'd002-honey-realm' AND `color` <=> '蜜金暖粉' AND `secondaryColor` IS NULL;

-- 晨光輕語手鍊
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = '暖色系'
WHERE `id` = 'd004-morning-whisper' AND `color` <=> '晨光粉白' AND `secondaryColor` IS NULL;

-- 月映淨心手鍊
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = NULL
WHERE `id` = 'd005-moon-clear-heart' AND `color` <=> '粉白月光' AND `secondaryColor` IS NULL;

-- 曦光心語手鏈
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = '暖色系'
WHERE `id` = 'prod-1780638076566' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 月海之語手鏈
UPDATE `products` SET `color` = '藍色系', `secondaryColor` = '淡色系'
WHERE `id` = 'prod-1780639925745' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 人魚絮語手鏈
UPDATE `products` SET `color` = '繽紛色系', `secondaryColor` = '暖色系'
WHERE `id` = 'prod-1780675070026' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 光韻白庭手鏈
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = '暖色系'
WHERE `id` = 'prod-1780675329636' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 霜月之境手鏈（含高品藍月光貔貅）
UPDATE `products` SET `color` = '灰白黑色系', `secondaryColor` = '淡色系'
WHERE `id` = 'prod-1780675481069' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 海韻微光手鏈
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = '暖色系'
WHERE `id` = 'prod-1780675672923' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 暖橙之戀手鍊
UPDATE `products` SET `color` = '暖色系', `secondaryColor` = '淡色系'
WHERE `id` = 'prod-1780725966555' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 暮光之境手鏈
UPDATE `products` SET `color` = '暗色系', `secondaryColor` = '灰白黑色系'
WHERE `id` = 'prod-1780727695747' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 夜幕星辰手鍊
UPDATE `products` SET `color` = '暗色系', `secondaryColor` = '灰白黑色系'
WHERE `id` = 'prod-1780760579513' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 靜月微光手鍊
UPDATE `products` SET `color` = '灰白黑色系', `secondaryColor` = '淡色系'
WHERE `id` = 'prod-1780761574937' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 盈月之光手鍊（含高品藍月光貔貅）
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = '暖色系'
WHERE `id` = 'prod-1780762405961' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 月霧輕語手鍊
UPDATE `products` SET `color` = '灰白黑色系', `secondaryColor` = '淡色系'
WHERE `id` = 'prod-1780815098837' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 初雪之戀手鍊
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = NULL
WHERE `id` = 'prod-1780815864301' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 純白誓約手鍊
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = '灰白黑色系'
WHERE `id` = 'prod-1780816723288' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 月映白露手鍊
UPDATE `products` SET `color` = '灰白黑色系', `secondaryColor` = '淡色系'
WHERE `id` = 'prod-1780817306616' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 藍月秘境手鍊
UPDATE `products` SET `color` = '藍色系', `secondaryColor` = '灰白黑色系'
WHERE `id` = 'prod-1780818684831' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 春日序曲手鍊
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = '繽紛色系'
WHERE `id` = 'prod-1780819155920' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 銀汐之語手鍊
UPDATE `products` SET `color` = '灰白黑色系', `secondaryColor` = '淡色系'
WHERE `id` = 'prod-1793944232909' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 薔薇絮語手鍊
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = '繽紛色系'
WHERE `id` = 'prod-1793945180009' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 冰璃花序手鍊
UPDATE `products` SET `color` = '繽紛色系', `secondaryColor` = '藍色系'
WHERE `id` = 'prod-1793947174089' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 櫻白序詩手鍊
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = NULL
WHERE `id` = 'prod-1793948792028' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 銀霧之境手鍊
UPDATE `products` SET `color` = '灰白黑色系', `secondaryColor` = '淡色系'
WHERE `id` = 'prod-1793949979567' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 琉光金語手鍊
UPDATE `products` SET `color` = '暖色系', `secondaryColor` = '藍色系'
WHERE `id` = 'prod-1793950489385' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 微光之戀手鍊
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = '暖色系'
WHERE `id` = 'prod-1793950962762' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 暮光新序手鍊
UPDATE `products` SET `color` = '暗色系', `secondaryColor` = '暖色系'
WHERE `id` = 'prod-1796054207029' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 銀霜序曲手鍊
UPDATE `products` SET `color` = '淡色系', `secondaryColor` = '灰白黑色系'
WHERE `id` = 'prod-1796054633865' AND `color` <=> '' AND `secondaryColor` IS NULL;

-- 冬暮花語手鍊
UPDATE `products` SET `color` = '繽紛色系', `secondaryColor` = '暖色系'
WHERE `id` = 'prod-1796055043668' AND `color` <=> '' AND `secondaryColor` IS NULL;
