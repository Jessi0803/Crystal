export const SITE_ORIGIN = "https://goodaytarot.com";
export type JournalArticle = {
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  image: string;
  imageAlt: string;
  sections: { heading: string; paragraphs: string[] }[];
};
// 示範文章：使用本地靜態內容，不依賴後台或資料庫。
export const journalArticles: JournalArticle[] = [
  {
    slug: "choose-your-first-crystal",
    title: "第一條水晶手鍊，從喜歡的自己開始選",
    category: "選晶筆記",
    excerpt: "從色彩、日常穿搭與配戴習慣出發，找到願意每天陪在身邊的水晶飾品。",
    image: "/hero-cover.jpg",
    imageAlt: "白水晶與銀色飾件手鍊",
    sections: [
      {
        heading: "先停在讓你多看一眼的顏色",
        paragraphs: [
          "第一次挑水晶，可以先不急著背下每一種名稱。看看你習慣穿的衣服、常戴的飾品，以及最近特別喜歡的顏色，讓直覺成為起點。",
          "清透的白色容易融入日常，柔和的粉色能呼應溫暖的穿搭，深色則能為整體增加一點俐落。沒有唯一正確的選擇，願意經常配戴才是重要的事。",
        ],
      },
      {
        heading: "把生活習慣放進設計裡",
        paragraphs: [
          "如果經常打字，可以留意珠徑與手腕活動空間；喜歡疊戴，則可以從較細緻的款式開始。扣件是否方便操作，也會影響日常的配戴感受。",
          "選購前量好手圍，並閱讀商品的尺寸與材質說明。照片可以提供搭配靈感，實際舒適度仍需要配合自己的習慣。",
        ],
      },
      {
        heading: "讓寓意成為一個溫柔提醒",
        paragraphs: [
          "水晶常被賦予不同的象徵。你可以把它當作提醒自己休息、勇敢或專注的小物，而不用要求一件飾品替生活給出所有答案。",
          "若還不確定，從喜歡的色系與預算開始，透過客製化諮詢一起整理需求，也是一種輕鬆的選擇方式。",
        ],
      },
    ],
  },
  {
    slug: "crystal-care-everyday",
    title: "讓光澤留久一點：水晶手鍊的日常保養",
    category: "日常照顧",
    excerpt: "配戴、收納與清潔的幾個小習慣，陪你照顧天然石與金屬配件。",
    image: "/images/d-design/d003.jpg",
    imageAlt: "金色配件與天然石手鍊",
    sections: [
      {
        heading: "在需要的時候，先把手鍊取下",
        paragraphs: [
          "洗澡、游泳、運動或使用清潔用品前，建議先取下飾品。水分、汗水與化學成分可能影響金屬配件、線材或部分天然石的表面。",
          "香水與保養品可以先使用，待皮膚乾爽後再配戴，減少直接接觸飾品的機會。",
        ],
      },
      {
        heading: "清潔前，先確認材質",
        paragraphs: [
          "日常可以用柔軟乾布輕拭，收納前保持乾燥。不同礦石對水、酸鹼與光照的耐受程度不同，不建議把所有水晶都用相同方式清洗。",
          "不確定材質時，先詢問店家。避免自行使用酒精、超音波清洗機或強效清潔劑，也不要長時間曝曬。",
        ],
      },
      {
        heading: "分開收納，也留意線材狀態",
        paragraphs: [
          "以柔軟袋子或分格盒分開收納，減少天然石與金屬互相摩擦。取下彈力手鍊時，沿手掌慢慢滑出，避免反覆大力拉扯。",
          "若發現線材起毛、鬆弛或扣件異常，先暫停配戴並洽詢維修。適時整理，比等到損壞後更容易照顧。",
        ],
      },
    ],
  },
  {
    slug: "natural-crystal-light-and-texture",
    title: "看見天然的細節：光澤、冰裂與礦物紋理",
    category: "水晶知識",
    excerpt: "練習觀察天然石的細節，也理解照片、光線與品質判斷之間的差異。",
    image: "/images/about-crystal.jpg",
    imageAlt: "天然水晶礦石細節",
    sections: [
      {
        heading: "光線會改變我們看見的顏色",
        paragraphs: [
          "同一件水晶在窗邊、室內黃光與攝影燈下，可能呈現不同的明暗與色調。螢幕設定也會影響照片的觀看感受。",
          "選購時可以同時參考整體照與近拍細節，必要時詢問自然光下的影像，避免只用單張照片判斷。",
        ],
      },
      {
        heading: "天然紋理不等於每一種瑕疵都能忽略",
        paragraphs: [
          "部分天然石可見內含物、雲霧感或裂隙，這些細節可能與礦物形成過程有關。不過，明顯表面破損與影響配戴安全的裂痕仍需要個別評估。",
          "品質不只看通透度，也涉及完整性、加工、搭配與資訊透明度。若有疑問，請店家說明材質、處理方式與實際狀況。",
        ],
      },
      {
        heading: "高品質，也包含清楚的溝通",
        paragraphs: [
          "對我們而言，選材之外也重視設計比例、配戴感受與誠實說明。讓你知道自己選擇了什麼，比堆疊形容詞更有意義。",
          "需要正式礦物鑑定時，應交由合適的鑑定機構處理；外觀照片無法取代專業檢測。",
        ],
      },
    ],
  },
  {
    slug: "custom-bracelet-before-you-start",
    title: "客製化之前，先為自己留三個小問題",
    category: "設計手記",
    excerpt:
      "想留下什麼心意、喜歡怎樣的色彩、如何融入日常？從三個問題展開專屬設計。",
    image: "/images/custom3.jpg",
    imageAlt: "客製化水晶飾品搭配",
    sections: [
      {
        heading: "這次，想送給誰？",
        paragraphs: [
          "送給自己，可以從當下想記住的心情開始；送給重要的人，則可以想想對方的穿搭與日常習慣。紀念的心意不需要很宏大，簡單的一句祝福就足夠。",
          "若想結合塔羅、脈輪或生命靈數服務，可以先閱讀各方案說明，再選擇自己有興趣的探索方式。",
        ],
      },
      {
        heading: "哪些細節是你喜歡的？",
        paragraphs: [
          "整理喜歡的色系、金銀配件與風格參考，也可以寫下不喜歡的元素。描述越具體，越容易一起找到設計方向。",
          "預算與手圍同樣重要。把這些資訊一併放進諮詢，讓設計在外觀與配戴需求之間取得平衡。",
        ],
      },
      {
        heading: "希望怎麼把它戴進生活？",
        paragraphs: [
          "是每天配戴的簡單手鍊，還是特別場合的小亮點？是否希望和原有飾品疊戴？這些都會影響珠徑、比例與扣件的選擇。",
          "準備好後，從客製化方案頁開始填寫需求。實際費用、設計修改與製作安排，依方案說明及確認結果為準。",
        ],
      },
    ],
  },
  {
    slug: "first-crystal-workshop-taoyuan",
    title: "在桃園，把一個午後留給水晶手作",
    category: "手作日常",
    excerpt: "從生命靈數到配色與串製，認識一堂可以慢慢完成作品的水晶體驗課。",
    image: "/workshop-cover.jpg",
    imageAlt: "水晶手鍊體驗課情境",
    sections: [
      {
        heading: "從認識自己開始",
        paragraphs: [
          "體驗課從生命靈數的計算與解析開始，讓你用不同角度看看自己，再把喜歡的色彩與想留下的心意帶進作品。",
          "這是一段自我探索與手作的時間，不需要把解析當成對人生的定論，也不必先有完整設計想法。",
        ],
      },
      {
        heading: "讓想法慢慢變成手鍊",
        paragraphs: [
          "老師會帶著你練習配色與串製，學習手鍊綁法，並分享保養、淨化與連結方式。小班的節奏，讓每一步都有討論與調整的空間。",
          "課程約 1.5 至 2 小時，採 1 至 4 人小班。實際日期、作品與材料安排，請於預約時確認。",
        ],
      },
      {
        heading: "桃園上課，也歡迎外縣市合作",
        paragraphs: [
          "課程主要在桃園進行，地點距桃園火車站約 7 分鐘車程。想安排朋友聚會或團體活動，可以先透過官方 LINE 諮詢。",
          "其他縣市若有 8 位以上並能提供場地，也歡迎洽談到點授課；日期與合作細節依雙方確認為準。",
        ],
      },
    ],
  },
];
export const getJournalArticle = (slug: string) =>
  journalArticles.find(article => article.slug === slug);
export function journalSeo(article?: JournalArticle) {
  const path = article ? `/journal/${article.slug}` : "/journal";
  const title = article
    ? `${article.title}｜椛 · LaFleur 水晶專欄`
    : "水晶專欄｜椛 · LaFleur・選晶、保養與手作日常";
  const description =
    article?.excerpt ??
    "從選晶筆記、天然石知識到日常保養與手作靈感，閱讀椛 · LaFleur 的水晶生活專欄。";
  const image = new URL(article?.image ?? "/hero-cover.jpg", SITE_ORIGIN).href;
  const breadcrumbs = [
    { name: "首頁", path: "/" },
    { name: "水晶專欄", path: "/journal" },
    ...(article ? [{ name: article.title, path }] : []),
  ];
  return {
    path,
    title,
    description,
    image,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbs.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          item: SITE_ORIGIN + item.path,
        })),
      },
      article
        ? {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: article.title,
            description,
            image,
            mainEntityOfPage: SITE_ORIGIN + path,
            author: { "@type": "Organization", name: "椛 · LaFleur" },
            publisher: { "@type": "Organization", name: "椛 · LaFleur" },
          }
        : {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: title,
            description,
            url: SITE_ORIGIN + path,
          },
    ],
  };
}
