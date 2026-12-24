-- 沿用商品的多選分類，保留大禮包原先所屬的分類。
UPDATE `products`
SET
  `categories` = JSON_ARRAY_APPEND(
    IF(JSON_LENGTH(`categories`) > 0, `categories`, JSON_ARRAY(`category`)), '$', 'limited-event'
  ),
  `categoryLabels` = IF(
    JSON_CONTAINS(`categoryLabels`, JSON_QUOTE('限時活動')),
    `categoryLabels`,
    JSON_ARRAY_APPEND(
      IF(JSON_LENGTH(`categoryLabels`) > 0, `categoryLabels`, JSON_ARRAY(`categoryLabel`)), '$', '限時活動'
    )
  )
WHERE `id` = '2027-gift-bundle'
  AND COALESCE(JSON_CONTAINS(`categories`, JSON_QUOTE('limited-event')), 0) = 0;
