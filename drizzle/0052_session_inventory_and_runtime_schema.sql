-- 套用前先確認既有手寫 migrations 已套用到目標 TiDB。
-- IF NOT EXISTS 保留早期版本在應用程式啟動時補上的欄位。
ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS `sessionVersion` int NOT NULL DEFAULT 0;

ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS `vipTier` varchar(32) NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS `vipNote` text NULL;

ALTER TABLE `orders`
  ADD COLUMN IF NOT EXISTS `inventoryDeducted` boolean NOT NULL DEFAULT false;

ALTER TABLE `products` MODIFY COLUMN `image` mediumtext NOT NULL;

UPDATE `products`
SET `wristSizePriceRules` = '[{"maxWristSize":13.5,"price":1700},{"maxWristSize":17,"price":1800},{"maxWristSize":19,"price":1900}]'
WHERE `id` = 'd004-morning-whisper' AND `wristSizePriceRules` IS NULL;

UPDATE `products`
SET `wristSizePriceRules` = '[{"maxWristSize":13.5,"price":1480},{"maxWristSize":17,"price":1580},{"maxWristSize":19,"price":1680}]'
WHERE `id` = 'd005-moon-clear-heart' AND `wristSizePriceRules` IS NULL;

ALTER TABLE `inventoryLocks`
  ADD COLUMN IF NOT EXISTS `purchaseOptionId` varchar(64) NULL;

CREATE INDEX IF NOT EXISTS `inventory_locks_product_expiry_idx` ON `inventoryLocks` (`productId`, `expiresAt`);
CREATE INDEX IF NOT EXISTS `inventory_locks_order_idx` ON `inventoryLocks` (`orderId`);
