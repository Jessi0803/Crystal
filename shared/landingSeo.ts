import { SITE_NAME } from "./branding";

export const landingPages = [
  {
    path: "/products",
    heading: "所有商品",
    title: `天然水晶飾品與水晶手鍊｜${SITE_NAME}`,
    description: "探索天然水晶手鍊、項鍊、吊飾與每月限量款，依喜歡的風格和能量挑選日常飾品。",
    file: "products/index.html",
  },
  {
    path: "/custom",
    heading: "高品訂製水晶手鍊",
    title: `高品訂製水晶手鍊｜${SITE_NAME}`,
    description: "依你的配色、手圍與佩戴偏好訂製水晶手鍊，也可選擇塔羅、脈輪或生命靈數方案。",
    file: "custom/index.html",
  },
  {
    path: "/shopping-guide",
    heading: "購物說明",
    title: `購物說明｜付款、配送與水晶手鍊保養｜${SITE_NAME}`,
    description: "了解 LaFleur Crystal 的付款方式、台灣與海外配送、退換貨說明，以及水晶手鍊的手圍測量、日常保養和保固。",
    intro: "下單前可以先確認適用的配送與付款方式，再量好手圍。收到飾品後，如有尺寸或維修疑問，可查閱常見問題或聯繫官方 LINE。",
    file: "shopping-guide/index.html",
  },
  {
    path: "/contact",
    heading: "聯絡我們",
    title: `聯絡我們｜官方 LINE 與客服｜${SITE_NAME}`,
    description: "透過 LaFleur Crystal 官方 LINE 或 Instagram 聯繫我們，詢問水晶飾品挑選、客製設計與訂單問題，或查看付款、配送及退換貨說明。",
    file: "contact/index.html",
  },
  {
    path: "/terms",
    heading: "服務條款",
    title: `服務條款｜訂單、付款與客製商品｜${SITE_NAME}`,
    description: "查閱 LaFleur Crystal 官網服務條款，了解會員帳號、訂單成立、付款方式、客製商品訂金與尾款，以及配送與退換貨規則。",
    file: "terms/index.html",
  },
  {
    path: "/privacy",
    heading: "隱私政策",
    title: `隱私權政策｜個人資料與 Cookie｜${SITE_NAME}`,
    description: "了解 LaFleur Crystal 如何蒐集、使用、保存與保護會員、訂單及客製資料，並查閱 Cookie 的用途與行使個人資料權利的方式。",
    file: "privacy/index.html",
  },
  {
    path: "/about",
    heading: "品牌故事",
    title: `品牌故事｜天然水晶選材與手鍊設計｜${SITE_NAME}`,
    description: "認識 LaFleur Crystal 的品牌起源、天然水晶選材與訂製手鍊設計，了解我們如何看待晶石的淨度、色澤與天然紋理。",
    intro: "從晶石的色澤、內含物與切磨細節，到手鍊的配色和佩戴感，LaFleur 以適合日常佩戴為出發點，設計天然水晶飾品。",
    file: "about/index.html",
  },
  {
    path: "/quiz",
    heading: "能量水晶測驗",
    title: `能量水晶測驗｜3 個問題探索水晶手鍊｜${SITE_NAME}`,
    description: "用約 30 秒回答 3 個問題，從此刻的心情、日常期待與色彩偏好出發，探索 LaFleur Crystal 的水晶手鍊推薦。",
    intro: "依直覺選擇符合當下感受的答案，完成後可查看手鍊推薦與搭配理由，也可以繼續探索訂製方案。",
    file: "quiz/index.html",
  },
  {
    path: "/crystal-workshop",
    heading: "水晶創業全科班",
    title: `水晶創業全科班｜${SITE_NAME}`,
    description: "從客製化創業方向、水晶理論、購買渠道到三件作品實作，認識 LaFleur 水晶創業全科班。",
    // 避免靜態 /crystal-workshop/index.html 優先於帶 tab 條件的 rewrite。
    file: "landing/crystal-workshop.html",
  },
  {
    path: "/crystal-workshop?tab=experience",
    heading: "桃園生命靈數水晶手鍊體驗課",
    title: `桃園生命靈數水晶手鍊體驗課｜${SITE_NAME}`,
    description: "桃園 1–4 人小班水晶手鍊體驗，從生命靈數、配色手作到日常保養。其他縣市 8 人以上可洽談到點授課。",
    file: "landing/crystal-workshop-experience.html",
  },
];

export function getLandingPage(path: string, search: string) {
  const experience = path === "/crystal-workshop" && new URLSearchParams(search).get("tab") === "experience";
  return landingPages.find(page => page.path === (experience ? `${path}?tab=experience` : path));
}
