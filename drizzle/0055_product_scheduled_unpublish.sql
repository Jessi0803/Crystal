ALTER TABLE `products`
  ADD COLUMN IF NOT EXISTS `scheduledUnpublishAt` timestamp NULL DEFAULT NULL;
