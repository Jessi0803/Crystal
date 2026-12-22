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
