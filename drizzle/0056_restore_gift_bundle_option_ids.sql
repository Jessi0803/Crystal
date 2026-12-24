-- 修復後台編輯時依方案名稱重建的代碼，保留其他方案資料。
UPDATE `products`
SET `purchaseOptions` = JSON_SET(
  `purchaseOptions`,
  '$[0].id', 'gift-2027-standard',
  '$[1].id', 'gift-2027-ritual'
)
WHERE `id` = '2027-gift-bundle'
  AND JSON_LENGTH(`purchaseOptions`) = 2
  AND JSON_UNQUOTE(JSON_EXTRACT(`purchaseOptions`, '$[0].id')) IN ('-12027-', 'gift-2027-standard')
  AND JSON_UNQUOTE(JSON_EXTRACT(`purchaseOptions`, '$[1].id')) IN ('-2', 'gift-2027-ritual')
  AND (
    JSON_UNQUOTE(JSON_EXTRACT(`purchaseOptions`, '$[0].id')) = '-12027-'
    OR JSON_UNQUOTE(JSON_EXTRACT(`purchaseOptions`, '$[1].id')) = '-2'
  );
