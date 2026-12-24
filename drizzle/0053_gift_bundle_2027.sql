-- 部署前套用商品資料，先建立為下架狀態。付款後表單部署完成再從商品後台上架。
-- 重新執行時保留後台後續修改的商品設定。
INSERT INTO `products` (
  `id`, `name`, `subtitle`, `category`, `categoryLabel`, `categories`, `categoryLabels`,
  `price`, `originalPrice`, `image`, `description`, `benefits`, `disclaimer`,
  `showWristSize`, `showFitPreference`, `claspOptions`, `purchaseOptions`, `active`
) VALUES (
  '2027-gift-bundle', '2027 大禮包', '2027 流年運勢 × 客製高品天然水晶手鍊',
  'other', '其他', JSON_ARRAY('other'), JSON_ARRAY('其他'),
  2999, 3788, '/images/editorial/custom-plan-tarot.jpg',
  '兩個組合皆包含 2027 流年運勢 1、客製高品天然水晶手鍊、守護水晶解析小卡、專屬年度祝福小卡與 LAFLEUR 品牌禮盒包裝。組合 2 另含魔法儀式。',
  JSON_ARRAY('2027 流年運勢 1＋客製高品天然水晶手鍊', '守護水晶解析小卡', '專屬年度祝福小卡', 'LAFLEUR 品牌禮盒包裝'),
  '商品圖片為訂製風格示意。實際手鍊依個人需求設計。',
  FALSE, FALSE, JSON_ARRAY(),
  JSON_ARRAY(
    JSON_OBJECT('id', 'gift-2027-standard', 'label', '組合 1｜2027 大禮包', 'type', 'single', 'price', 2999, 'originalPrice', 3788, 'description', '流年運勢 1、客製天然水晶手鍊、兩張小卡與品牌禮盒'),
    JSON_OBJECT('id', 'gift-2027-ritual', 'label', '組合 2｜大禮包＋魔法儀式', 'type', 'single', 'price', 3599, 'originalPrice', 4676, 'description', '完整大禮包加上魔法儀式。付款後填寫一個願望。')
  ), FALSE
)
ON DUPLICATE KEY UPDATE `id` = '2027-gift-bundle';
