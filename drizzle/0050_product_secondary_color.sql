-- 手動套用到資料庫；不可在 runtime 執行 ALTER TABLE。
-- 主要色系沿用 color，次要色系允許 NULL（無次要色系）。
ALTER TABLE `products` ADD COLUMN `secondaryColor` varchar(100) NULL DEFAULT NULL AFTER `color`;
