import { SITE_NAME } from "./branding";

export const SITE_ORIGIN = "https://goodaytarot.com";
export type JournalFigure = { src: string; alt: string; caption: string; mobileCrop?: boolean };
export type JournalArticle = {
  slug: string; title: string; category: string; excerpt: string; image: string; imageAlt: string;
  imagePosition?: string;
  introParagraphs?: string[];
  sections: { heading: string; paragraphs: string[]; afterParagraphs?: string[]; points?: { title: string; body: string }[]; figure?: JournalFigure; figureLayout?: "aside" | "aside-left"; comparison?: { caption: string; columns: string[]; rows: string[][] } }[];
  note: string;
  sources: { title: string; url: string }[];
  recommendations: { id: string; name: string; image: string; detail: string }[];
  recommendationsHeading?: string;
  recommendationsIntro?: string[];
  recommendationsLayout?: "list";
  recommendationLinkLabel?: string;
  closingParagraphs?: string[];
  closingHeading?: string;
  consultation?: { label: string; href: string; text: string };
};
// 專欄商品材質於 2026-12-08 核對；圖解與文化寓意皆與礦物事實分開呈現。
export const journalArticles: JournalArticle[] = [
  {
    "slug": "wealth-crystals-guide",
    "title": "常見的招財水晶有哪些？認識 5 種人氣水晶",
    "category": "水晶知識",
    "excerpt": "想挑選招財水晶，卻不確定不同種類各自適合什麼方向嗎？",
    "introParagraphs": [
      "想挑選招財水晶，卻不確定不同種類各自適合什麼方向嗎？",
      "水晶的招財功效不只有增加收入，也包含累積財富、拓展事業、提升行動力，以及在機會出現時勇敢把握。以下整理五種常見的招財水晶，帶你認識它們的外觀特色與能量方向，找到最適合自己的選擇 ✨"
    ],
    "image": "/images/journal/wealth-guide/cover-original.png",
    "imageAlt": "暖色水晶手鍊的手腕配戴實拍，搭配金色配件",
    "imagePosition": "50% 55%",
    "note": "",
    "sources": [],
    "sections": [
      {
        "heading": "黃水晶｜匯聚財富與豐盛能量",
        "paragraphs": [
          "黃水晶能量明亮、積極，主財富、豐盛與好運，能為財運與事業發展帶來助力。",
          "它也能提升自信與行動意願，讓人更有動力拓展收入、發展專業，並積極把握生活中的機會。",
          "天然黃水晶的顏色與通透度各有不同，挑選時可以觀察色澤、晶體質感與整體光澤，找到最合自己眼緣的款式。"
        ],
        "figure": {
          "src": "/images/journal/wealth-guide/citrine.jpg",
          "alt": "陶盤上黃水晶手鍊的暖色晶體與金色配件",
          "caption": ""
        },
        "figureLayout": "aside"
      },
      {
        "heading": "金髮晶｜招財聚能，提升行動力",
        "paragraphs": [
          "金髮晶的晶體內可見金色針狀或絲狀礦物結晶，常見為金紅石，髮絲般的結構在光線下呈現細緻光澤。",
          "金髮晶能聚集財富能量，也能提升自信、企圖心與行動力，適合正在拓展事業、追求目標，或準備迎接新機會的人。",
          "當你有想完成的計畫，金髮晶能為自己增添向前推進的力量，讓努力更集中，也更勇於爭取成果。",
          "每顆金髮晶的髮絲粗細、密集程度與分布各有特色，可以依照晶體通透度、髮絲樣貌與光澤挑選。"
        ],
        "figure": {
          "src": "/images/journal/wealth-guide/golden-rutile.jpg",
          "alt": "金髮晶手鍊的金色髮絲、晶珠與金屬吊飾",
          "caption": ""
        },
        "figureLayout": "aside-left"
      },
      {
        "heading": "綠幽靈｜助力事業成長與正財累積",
        "paragraphs": [
          "綠幽靈的晶體內含有綠泥石等礦物包裹體，保留不同階段的生長輪廓，形成山形或層疊般的自然景觀。",
          "綠幽靈主事業發展與正財累積，能量著重於穩定成長、專業發揮與持續收穫。",
          "它適合正在建立事業基礎、拓展工作機會，或希望透過自身能力提升收入的人，為工作發展注入穩定而持續的能量。"
        ],
        "figure": {
          "src": "/images/journal/wealth-guide/green-phantom.jpg",
          "alt": "綠幽靈與透明晶石交織的手鍊設計",
          "caption": ""
        },
        "figureLayout": "aside"
      },
      {
        "heading": "鈦晶｜增強魄力，拓展事業格局",
        "paragraphs": [
          "鈦晶的晶體內可見金色針狀礦物結晶，外觀醒目，帶有鮮明明亮的金色光澤。",
          "鈦晶能提升自信、魄力與事業企圖心，特別適合需要做決策、帶領團隊、拓展事業，或希望突破現況的人。",
          "它能加強行動意志與執行力，幫助你更果斷的面對挑戰、爭取機會，朝著目標穩定前進。",
          "挑選時可以觀察金色髮絲的分布、晶體通透度與整體光澤，選擇自己喜歡的款式。"
        ],
        "figure": {
          "src": "/images/journal/wealth-guide/titanium-rutile.jpg",
          "alt": "鈦晶手鍊的金色內含物與金色扣件",
          "caption": ""
        },
        "figureLayout": "aside-left"
      },
      {
        "heading": "銅髮晶｜帶動活力，掌握財運機會",
        "paragraphs": [
          "銅髮晶的晶體內可見銅色、紅棕色或暖棕色的針狀及絲狀礦物結晶，常見為金紅石，呈現溫暖而富有層次的光澤。",
          "銅髮晶能提升活力、行動力與財運動能，適合正在追求工作成果、開展新計畫，或希望更積極把握機會的人。",
          "它能為生活注入向前推進的力量，讓想法更容易落實，也讓你在面對目標時更有幹勁。"
        ],
        "figure": {
          "src": "/images/journal/wealth-guide/copper-rutile.jpg",
          "alt": "銅髮晶手鍊的暖棕晶珠與透明層次",
          "caption": ""
        },
        "figureLayout": "aside"
      }
    ],
    "recommendationsHeading": "依照財運方向，挑選適合自己的水晶",
    "recommendationsIntro": [
      "不同招財水晶有各自擅長的功效",
      "黃水晶匯聚財富與豐盛能量，金髮晶招財聚能並提升行動力，綠幽靈助力事業成長與正財累積，鈦晶增強魄力、拓展事業格局，銅髮晶則帶動活力與財運機會。",
      "挑選時，可以先想想自己目前最想提升的部分，再搭配喜歡的色系與日常穿搭，找到適合自己的水晶款式。",
      "我們將不同水晶的色澤與能量搭配進手鍊設計中，讓每一款都有自己的風格與祝福 🫶🏻"
    ],
    "recommendationsLayout": "list",
    "recommendationLinkLabel": "前往官網查看商品",
    "recommendations": [
      {
        "id": "d002-honey-realm",
        "name": "蜜光之境",
        "image": "/images/journal/wealth-guide/honey-realm.jpg",
        "detail": "以銅髮晶、黃水晶、草莓晶、白水晶、黑曜石、珍珠、葡萄石、太陽石與粉晶搭配而成。\n\n整體色調溫暖明亮，結合招財聚能、提升行動力與增強活力的能量，也融入好人緣、自信與穩定氣場的祝福。\n\n適合想為事業與財運增添動力，也喜歡豐富暖色系的人。"
      },
      {
        "id": "prod-1780638076566",
        "name": "曦光心語",
        "image": "/images/journal/wealth-guide/dawn-whisper.jpg",
        "detail": "由白幽靈、白水晶、紅兔毛、黃水晶、白月光與珍珠組成，配色清透柔和。\n\n這款手鍊以招財與提升好運為主軸，搭配自信活力、情緒穩定與內在節奏的能量，適合喜歡溫柔細緻風格，也希望在追求目標時保持穩定的人。"
      },
      {
        "id": "prod-1780675481069",
        "name": "霜月之境",
        "image": "/images/journal/wealth-guide/frost-moon.jpg",
        "detail": "以藍月光貔貅、白水晶、珍珠、藍月光與灰月光搭配，呈現柔和沉靜的月光色調。\n\n貔貅能量聚財、守財，搭配月光石帶來的直覺、內在安定與情緒平衡，讓這款手鍊兼具財富能量與安定力量。\n\n適合喜歡清冷柔和色系，也重視財富累積與內心穩定的人。"
      }
    ],
    "closingParagraphs": [
      "每一款手鍊都有不同的水晶組合與能量方向，可以依照喜歡的顏色、日常配戴習慣，以及現階段最想提升的部分挑選。",
      "讓水晶陪伴你累積力量、拓展機會，也為正在努力的目標帶來支持 ✨"
    ]
  },
  {
    "slug": "cats-eye-and-moonstone",
    "title": "貓眼石是假水晶嗎？有些「貓眼」其實不是天然礦石",
    "category": "水晶知識",
    "excerpt": "看到一顆有亮線的水晶，就一定是天然貓眼石嗎？ 市面上常見的彩色「貓眼石」，又是什麼材質？",
    "introParagraphs": [
      "看到一顆有亮線的水晶，就一定是天然貓眼石嗎？",
      "市面上常見的彩色「貓眼石」，又是什麼材質？",
      "「貓眼」有時指的是寶石呈現的光學現象，有時則是商品名稱。",
      "要分辨材質，不能只看水晶上有沒有亮線，還要確認商品標示與實際種類。"
    ],
    "image": "/images/journal/cats-eye-guide/cover-original.png",
    "imageAlt": "陶盤上不同色調天然晶珠的通透度與光澤細節",
    "imagePosition": "50% 58%",
    "note": "",
    "sources": [],
    "sections": [
      {
        "heading": "貓眼效應｜光線形成的亮線，不是單一水晶的專屬特色",
        "paragraphs": [
          "貓眼效應又稱「貓眼光」，是光線經由寶石內部平行排列的細長結構反射或散射，形成一條會隨角度移動的亮線。",
          "這是一種光學現象，金綠寶石、虎眼石，以及部分月光石都可能呈現貓眼效應。",
          "挑選時可以轉動水晶，觀察亮線是否隨角度移動，亮線的清晰程度，也會受到內部結構、切磨方式、光源與觀察角度影響。"
        ]
      },
      {
        "heading": "市面常見的「貓眼石」｜商品名稱不一定代表天然礦石",
        "paragraphs": [
          "市面上不少顏色鮮明、亮線整齊的「貓眼石」水晶，其實是光纖玻璃製成，並非天然水晶或寶石，這類水晶可以呈現明顯的貓眼光，但材質和天然礦物不同。",
          "白色或半透明的貓眼珠，也可能使用石膏類材料。",
          "石膏有不同的外觀形態，透明晶體與纖維狀石膏並不相同；纖維狀結構可能呈現絲絹般光澤或貓眼效果，市場名稱則可能有不同標示。",
          "因此，挑選時要確認商品實際材質，若商品只標示「貓眼石」，可以直接詢問是金綠寶石、其他天然礦物、石膏，還是光纖玻璃。"
        ],
        "figure": {
          "src": "/images/journal/cats-eye-guide/fiber-glass.jpg",
          "alt": "各種彩色光纖玻璃貓眼珠呈現整齊明亮的光帶",
          "caption": ""
        },
        "figureLayout": "aside"
      },
      {
        "heading": "金綠寶石貓眼｜寶石名稱中的「貓眼」是在說它",
        "paragraphs": [
          "天然金綠寶石貓眼是一種具有貓眼效應的金綠寶石，英文稱為 cat’s-eye chrysoberyl。",
          "在珠寶用語中，若單獨使用「貓眼」而未註明其他寶石種類，通常指金綠寶石貓眼。",
          "金綠寶石貓眼因稀有、亮線清晰而受到珍視，與市面上常見的彩色光纖玻璃珠並不是同一種材質，選購時可以確認商品是否標明「金綠寶石」，並查看是否提供可信的鑑定資料。"
        ],
        "figure": {
          "src": "/images/journal/cats-eye-guide/chrysoberyl.jpg",
          "alt": "鑲嵌金綠寶石貓眼的戒指，寶石中央可見亮線",
          "caption": ""
        },
        "figureLayout": "aside"
      },
      {
        "heading": "月光石｜月光暈彩與貓眼光各有特色",
        "paragraphs": [
          "月光石最具代表性的光澤稱為「月光效應」，會在石面浮現柔和的藍白或銀白暈彩，而部分月光石也會呈現貓眼效應。",
          "月光暈彩與貓眼光是不同的光學現象，有些月光石則可能同時展現兩種效果。",
          "月光石能提升直覺與感受力，也能安定情緒、柔化內在狀態，讓人在面對選擇與生活變化時，更容易聽見自己的真實感受。",
          "挑選時可以觀察暈彩是否清楚、轉動時是否呈現流動感，也能依照喜歡的底色與光澤選擇。"
        ],
        "figure": {
          "src": "/images/journal/cats-eye-guide/moonstone.jpg",
          "alt": "手持月光石珠串，晶珠呈現柔和的藍白光澤",
          "caption": ""
        },
        "figureLayout": "aside"
      }
    ],
    "recommendationsHeading": "依照喜歡的能量與色彩，挑選日常配戴款式",
    "recommendationsLayout": "list",
    "recommendationLinkLabel": "前往官網查看商品",
    "recommendations": [
      {
        "id": "prod-1780762405961",
        "name": "盈月之光",
        "image": "/images/journal/cats-eye-guide/full-moon.jpg",
        "detail": "以藍月光貔貅、白水晶、黃水晶、白月光、珍珠與茶晶搭配而成。\n\n藍月光與白月光能提升直覺、安定情緒，黃水晶帶動財富與豐盛能量，貔貅則有招財、聚財與守財的力量，茶晶讓整體能量更沉穩，適合希望兼顧財運、內在安定與直覺發展的人。"
      },
      {
        "id": "d001-moon-secret",
        "name": "月下密語",
        "image": "/images/journal/cats-eye-guide/moon-secret.jpg",
        "detail": "由白幽靈、藍月光、灰月光、藍針與珍珠組成，色調清柔，帶有沉靜細膩的氣質。\n\n藍月光與灰月光能提升直覺、穩定情緒，白幽靈與白水晶則協助淨化思緒、集中能量，珍珠為整體添上溫潤柔和的氣息，適合想沉澱心情、整理思緒，也喜歡清雅風格的人。"
      },
      {
        "id": "d005-moon-clear-heart",
        "name": "月映淨心",
        "image": "/images/journal/cats-eye-guide/moon-clear-heart.jpg",
        "detail": "選用雪花粉幽靈、白月光、珍珠、白水晶與藍月光，呈現柔和清透的配色。\n\n白月光與藍月光能提升直覺、安定情緒，白水晶協助淨化與平衡整體能量，雪花粉幽靈則帶來溫柔、安定的能量，適合喜歡細緻柔美風格，也希望讓心情回到平穩狀態的人。"
      }
    ],
    "closingParagraphs": [
      "挑選貓眼類水晶時，先確認材質，再依照喜歡的光澤、色彩與能量方向選擇。",
      "無論是月光石的柔和暈彩，或其他礦石的移動亮線，都能找到適合自己的日常配戴款式。"
    ]
  },
  {
    "slug": "crystal-price-and-quality",
    "title": "水晶的價格為什麼差這麼多？",
    "category": "水晶知識",
    "excerpt": "同樣是水晶手鍊，為什麼有些幾百元就能入手，有些卻要好幾千元？價格差異是因為水晶品質不同，還是產地、大小和設計也會影響？看懂幾個挑選細節，就能更清楚知道一條手鍊的價格到底合不合理！",
    "image": "/images/journal/crystal-price/cover-original.jpg",
    "imagePosition": "50% 65%",
    "imageAlt": "陶盤上淡色水晶珠串的色澤、透明度與金色配件細節",
    "note": "",
    "sources": [],
    "recommendations": [],
    "sections": [
      {
        "heading": "材質｜天然、染色與玻璃仿製，成本不同",
        "paragraphs": [],
        "comparison": {
          "caption": "常見材質對照",
          "columns": [
            "材質",
            "說明"
          ],
          "rows": [
            [
              "天然水晶",
              "天然水晶經過自然形成與開採，再經切磨、篩選後製成水晶珠"
            ],
            [
              "染色水晶",
              "染色水晶通常是以天然材料為基底，再透過處理改變顏色"
            ],
            [
              "玻璃",
              "玻璃則是人造材料，可製成相似的色彩與紋路"
            ]
          ]
        },
        "afterParagraphs": [
          "石英等材料確實可能經過染色處理，玻璃也常用來仿製寶石外觀，因此購買時可以先確認商品標示的是天然水晶、處理材質，還是仿製材料。"
        ]
      },
      {
        "heading": "品相｜淨度、色澤與內含物都會影響觀感",
        "paragraphs": [
          "水晶的顏色是否均勻、色澤是否討喜、透明度和內部特徵如何，都可能影響價格。",
          "同一種水晶也會因外觀條件不同而有價差，如果水晶裡面的棉或結晶體比較多，不一定代表品質不好，有些人會喜歡它呈現的天然紋理，有些人則偏好通透、乾淨的視覺感。",
          "挑選時可以觀察整體顏色是否符合自己的喜好，也看看內含物、冰裂或棉絮在水晶中的分布。寶石的顏色、淨度、大小和切磨品質等因素，常會一起影響價值。"
        ]
      },
      {
        "heading": "產地與稀有度｜不是每種水晶都只看產地",
        "paragraphs": [
          "不同產地可能形成不同的顏色、紋理或特徵，若某個產地以特定品質聞名，或材料較稀少，市場價格也可能受到影響。",
          "不過，產地本身不一定就代表比較珍貴，還要看水晶種類與實際品相。",
          "挑選時可以留意商家是否清楚標示產地，以及有沒有提供可供核對的資料，若只用產地名稱作為高價理由，也可以再多了解商品本身的品質。"
        ]
      },
      {
        "heading": "珠徑大小｜珠子越大，用料與損耗通常也越多",
        "paragraphs": [
          "珠徑較大的手鍊，通常需要更多原料；製作時也要從原石中挑出適合的部分，並經過切磨，因此同一種水晶的大珠款可能比小珠款價格高。",
          "但水晶大小不會單獨決定價格，還是要搭配材質、色澤和品相一起看。",
          "挑選時可以先想想平常的穿搭與配戴習慣，再比較珠徑和手圍，找到自己戴起來舒服、比例也喜歡的款式。"
        ],
        "figureLayout": "aside",
        "figure": {
          "src": "/images/journal/crystal-price/bead-size.jpg",
          "alt": "不同珠徑的天然水晶與金色配件組成的手鍊",
          "caption": ""
        }
      },
      {
        "heading": "設計與工時｜細節也包含在手鍊價格裡",
        "paragraphs": [
          "手鍊的價格不只有水晶原料，也可能包含配色設計、水晶排列、配件選用和製作工時。",
          "若款式有特殊造型、需要逐顆搭配色澤，或包含較細緻的串製與調整，製作時間和難度也會提高。",
          "挑選時可以看看設計細節、配件材質和商品說明，了解價格對應到哪些內容，而不只比較表面上的水晶數量。"
        ],
        "figureLayout": "aside-left",
        "figure": {
          "src": "/images/journal/crystal-price/craftsmanship.jpg",
          "alt": "雙手逐顆串製水晶珠串，搭配珍珠與銀色配件",
          "caption": ""
        }
      }
    ],
    "closingHeading": "我們的選料原則",
    "closingParagraphs": [
      "LaFleur 的手鍊皆選用高品天然水晶，製作前會留意每批水晶的色澤、質地與整體品相，並依照款式挑選合適的材料。",
      "希望每一條手鍊都能保留水晶自然的樣貌，也成為你日常中喜歡配戴的一份心意 ✨"
    ]
  },
  {
    "slug": "protection-grey-moonstone",
    "title": "能量防護水晶只能選黑色嗎？帶你認識其他色系的防護水晶",
    "category": "水晶知識",
    "excerpt": "想挑一條有防護能量的手鍊，卻不想整串都是黑色嗎？除了常見的黑曜石，灰月光、拉長石、淺茶晶與白幽靈，其實也各自擁有不同的防護能量",
    "introParagraphs": [
      "想挑一條有防護能量的手鍊，卻不想整串都是黑色嗎？除了常見的黑曜石，灰月光、拉長石、淺茶晶與白幽靈，其實也各自擁有不同的防護能量",
      "從建立能量界線、減少外界干擾，到淨化能量與穩定內在狀態，每一種水晶都有不同的防護方向，透過不同色彩、晶體質地與光澤的搭配，防護手鍊也能呈現屬於自己的風格"
    ],
    "image": "/images/journal/protection-guide/cover-original.jpg",
    "imageAlt": "木質層架上，玻璃碗盛裝不同色系的天然水晶珠材",
    "imagePosition": "50% 80%",
    "note": "",
    "sources": [],
    "sections": [
      {
        "heading": "透體灰月光｜柔和穩定，守住內在能量",
        "paragraphs": [
          "灰月光帶有灰色調，部分水晶呈現半透明質地，在光線下能看見柔和的月光效應，轉動水晶時，表面的光澤會隨角度變化，每顆都有不同的色澤與透光感",
          "灰月光的防護能量溫柔而沉穩，著重於安定情緒、提升內在覺察，幫助自己在外界紛擾中維持穩定，若你容易受到他人的情緒影響，或希望在忙碌的生活中保持內在平衡，灰月光會是適合日常配戴的選擇",
          "挑選時可以留意灰色是否合眼緣、水晶透光後的質地，以及月光效應在不同角度下的表現，如果喜歡低調簡約的風格，可以選擇灰色均勻、光澤柔和的款式"
        ],
        "figure": {
          "src": "/images/journal/protection-guide/grey-moonstone.jpg",
          "alt": "手持灰月光水晶手鍊，可見柔和光澤與半透明珠體",
          "caption": ""
        },
        "figureLayout": "aside"
      },
      {
        "heading": "拉長石｜建立防護屏障，維持能量界線",
        "paragraphs": [
          "拉長石常見灰色至深灰色底色，轉動水晶或改變光線角度時，表面會浮現藍色、綠色等虹彩閃光，有些水晶的閃光集中明亮，有些則沿著表面呈現較寬的色帶",
          "拉長石在水晶能量學中有「靈性防護罩」之稱，著重於建立能量界線，減少外界情緒與複雜環境對自身狀態的干擾，容易受到他人情緒影響，或經常進出人多、氣場較混雜場所的人，可以將拉長石作為日常能量防護的選擇",
          "挑選時可以將水晶轉向不同角度，觀察藍綠閃光的位置與變化，再依照喜歡的底色和光澤選擇，讓水晶的閃光與整體穿搭更加協調"
        ]
      },
      {
        "heading": "淺茶晶｜穩定自身能量，減少外界干擾",
        "paragraphs": [
          "淺茶晶呈現淡棕色、淺茶色至灰褐色，晶體通常具有一定的透光感，在自然光下帶有溫潤而柔和的色澤，相較於深色茶晶，淺茶晶在視覺上更加輕盈，也很適合搭配咖啡色、米白色等暖色系水晶",
          "茶晶在水晶能量學中具有接地、穩定與防護的象徵，它的防護方向更著重於鞏固自身能量場、減少外界負面情緒的干擾，適合經常與人接觸、工作壓力較大，或容易因環境變化而感到疲憊的人",
          "挑選時可以觀察晶體的透明度、茶色色澤及整體光澤，如果喜歡自然溫暖的日常風格，可以選擇色調較淺、透光感較好的款式，兼顧防護寓意與穿搭的柔和感"
        ],
        "figure": {
          "src": "/images/journal/protection-guide/smoky-quartz-original.jpg",
          "mobileCrop": true,
          "alt": "陶盤上的淺茶晶與不同色系晶珠，原圖附有材質標示",
          "caption": ""
        },
        "figureLayout": "aside"
      },
      {
        "heading": "白幽靈｜淨化負面能量，維持能量平衡",
        "paragraphs": [
          "白幽靈的特色在於透明或半透明的水晶內部，帶有白色山形、雲霧狀或層疊的內含物，彷彿將一座雪山封存在晶體之中，每顆白幽靈的內部景象都不相同，呈現獨特而富有層次的美感",
          "白幽靈的防護能量主要著重於淨化與平衡，象徵清理累積的負面能量、維持自身能量場的純淨，相較於黑曜石偏向抵禦外界負能量，白幽靈更偏向整理自身的能量狀態，適合希望在日常中維持清晰、安定感的人",
          "挑選時可以留意內部幽靈的形態、層次及晶體的通透度，無論是具有明顯山形的白幽靈，還是帶有柔和雲霧感的款式，都能呈現不同的自然美感，也很適合融入白色系防護手鍊"
        ],
        "figure": {
          "src": "/images/journal/protection-guide/white-phantom.jpg",
          "alt": "深色木紋上白幽靈水晶手鍊的通透晶體與內含景觀",
          "caption": ""
        },
        "figureLayout": "aside-left"
      },
      {
        "heading": "透體黑曜石｜抵禦負面能量，加強自身防護",
        "paragraphs": [
          "透體黑曜石在一般光線下呈現黑色至深灰色，透過較強的光線照射時，部分晶體會呈現棕灰色的透光效果，相較於不透光的黑曜石，透體黑曜石在深沉色調中多了一份通透與細緻感",
          "黑曜石是水晶能量學中具有代表性的防護礦石，傳統上具有避邪、防小人、抵禦負面能量及守護自身能量場的寓意，若你經常接觸不同的人群、出入環境較為複雜的場所，或特別重視能量防護，黑曜石會是值得考慮的選擇",
          "挑選時可以透過光線觀察珠體的透光程度、色澤與表面光澤，如果不喜歡整串手鍊過於深沉，也可以將透體黑曜石與白幽靈、淺茶晶或灰月光搭配，在保留防護寓意的同時，增添視覺上的層次感"
        ],
        "figure": {
          "src": "/images/journal/protection-guide/obsidian.jpg",
          "alt": "黑曜石與暖色、透明晶珠搭配的水晶手鍊",
          "caption": ""
        },
        "figureLayout": "aside-left"
      },
      {
        "heading": "不同的防護水晶，有什麼差別？",
        "paragraphs": [],
        "comparison": {
          "caption": "",
          "columns": [
            "水晶種類",
            "主要能量方向",
            "適合的配色風格"
          ],
          "rows": [
            [
              "透體灰月光",
              "安定情緒、守護內在能量",
              "柔霧灰色系"
            ],
            [
              "拉長石",
              "建立能量界線、抵禦外界干擾",
              "灰藍色系"
            ],
            [
              "淺茶晶",
              "穩定、鞏固自身能量",
              "咖啡暖色系"
            ],
            [
              "白幽靈",
              "淨化負能量、維持能量平衡",
              "透白色系"
            ],
            [
              "透體黑曜石",
              "防小人、抵禦負能量",
              "深灰黑色系"
            ]
          ]
        }
      }
    ],
    "recommendationsHeading": "從喜歡的色彩與能量，找到適合自己的款式",
    "recommendationsLayout": "list",
    "recommendationLinkLabel": "前往官網查看商品",
    "recommendations": [
      {
        "id": "prod-1793949979567",
        "name": "銀霧之境",
        "image": "/images/journal/protection-guide/silver-mist.jpg",
        "detail": "以白幽靈、白水晶、灰月光與珍珠搭配，整體色調柔和清爽\n\n白幽靈與白水晶著重於淨化和平衡能量，灰月光則安定情緒、守護內在能量，適合喜歡低調清透的風格，也希望兼顧能量防護與內在穩定的人"
      },
      {
        "id": "prod-1780727695747",
        "name": "暮光之境",
        "image": "/images/journal/protection-guide/twilight.jpg",
        "detail": "使用銀曜石、白水晶、茶晶、金髮晶與灰月光，深淺色交錯，呈現沉穩俐落的層次感\n\n銀曜石與茶晶分別著重於抵禦外界負能量及穩定自身能量，白水晶協助淨化，灰月光安定情緒，金髮晶則象徵自信與行動力，適合希望兼顧能量防護、工作運勢與個人行動力的人"
      },
      {
        "id": "d004-morning-whisper",
        "name": "晨光輕語",
        "image": "/images/journal/protection-guide/morning-whisper.jpg",
        "detail": "由白幽靈、紅兔毛、藍月光、白兔毛、白水晶、粉碧璽、珍珠與白月光組成，色彩豐富而柔和\n\n白幽靈與白水晶著重於能量淨化，月光石象徵情緒穩定與直覺提升，粉碧璽與兔毛則增添溫暖柔和的能量，適合喜歡細緻光澤與淺色系搭配，也希望在能量防護之外兼顧情緒平衡的人。"
      }
    ],
    "closingHeading": "防護水晶，也可以是你喜歡的顏色",
    "closingParagraphs": [
      "誰說防護手鍊一定要全黑？",
      "從白幽靈的淨化、淺茶晶的穩定、灰月光的內在守護，到拉長石與黑曜石的能量防護，不同水晶都有各自的能量特色，也能透過相互搭配，兼顧不同層面的防護需求",
      "不妨從喜歡的色彩、日常穿搭，以及自己想加強的能量方向開始挑選，找到一條既符合個人風格，又能承載自身美好期許的水晶手鍊 ✨"
    ]
  },
  {
    "slug": "phantom-quartz-guide",
    "title": "什麼是幽靈水晶？從顏色到形態，看懂晶體裡的風景",
    "category": "水晶知識",
    "excerpt": "幽靈水晶是在透明或半透明的石英生長過程中，包裹火山泥、綠泥石或其他礦物沉積物，形成山巒、雲霧或層疊般的「幻影」內含物。 晶體裡的顏色與形態各有不同，也帶來不同的能量方向。",
    "introParagraphs": [
      "幽靈水晶是在透明或半透明的石英生長過程中，包裹火山泥、綠泥石或其他礦物沉積物，形成山巒、雲霧或層疊般的「幻影」內含物。",
      "晶體裡的顏色與形態各有不同，也帶來不同的能量方向。"
    ],
    "image": "/images/journal/phantom-guide/cover.jpg",
    "imageAlt": "木質背景上，白幽靈水晶珠串的通透晶體與內含景觀",
    "note": "",
    "sources": [],
    "sections": [
      {
        "heading": "依顏色認識幽靈水晶",
        "paragraphs": [],
        "comparison": {
          "caption": "常見色系對照",
          "columns": [
            "顏色",
            "特色與能量方向"
          ],
          "rows": [
            [
              "綠幽靈",
              "內含物多呈綠色，主要功效為招正財與事業發展，帶動穩定累積、逐步成長。"
            ],
            [
              "紅幽靈",
              "呈現紅色或紅棕色，提升活力、人緣與情緒穩定，適合想增添熱情與行動力的人。"
            ],
            [
              "白幽靈",
              "內含物呈白色或淺色，能淨化思緒、提升專注與清晰度，幫助整理狀態、聚焦目標。"
            ],
            [
              "彩幽靈",
              "晶體內交疊兩種以上的顏色，兼具不同色系的能量，呈現豐富多元的特質。"
            ]
          ]
        }
      },
      {
        "heading": "依形態認識幽靈水晶",
        "paragraphs": [
          "幽靈水晶也會依照內含物形成的景觀輪廓，區分不同品相與能量方向："
        ],
        "comparison": {
          "caption": "常見形態對照",
          "columns": [
            "形態",
            "特徵與能量方向"
          ],
          "rows": [
            [
              "千層",
              "多道內含物層層堆疊，帶來穩定累積、持續成長的力量。"
            ],
            [
              "雪花",
              "白色斑點散布在晶體中，能量清爽柔和，有助於淨化思緒、平衡狀態。"
            ],
            [
              "金字塔",
              "內含物逐層向上形成尖頂，具有聚財與集中能量的作用。"
            ],
            [
              "聚寶盆",
              "內含物集中在晶體一側或底部，呈現盆狀輪廓，主要功效為聚財、累積與豐盛。"
            ],
            [
              "滿天星",
              "細小內含物點點分布，能量活潑，帶動多元機會與行動力。"
            ]
          ]
        }
      },
      {
        "heading": "挑選幽靈水晶｜先看想加強的能量",
        "paragraphs": [
          "想發展事業、累積正財，可以選擇綠幽靈；想淨化思緒、提升專注，白幽靈是合適的方向；想加強聚財能量，則可以留意金字塔或聚寶盆形態。",
          "再觀察晶體的通透度、內含物分布與整體層次，並檢查是否有影響配戴的明顯裂紋。",
          "不同角度會呈現不同的內含景觀，多轉動看看，挑選一顆能量方向符合需求、外觀也讓自己喜歡的水晶。"
        ],
        "figureLayout": "aside",
        "figure": {
          "src": "/images/journal/phantom-guide/selection.jpg",
          "alt": "木盤上白幽靈水晶手鍊的晶體層次與清透感",
          "caption": ""
        }
      }
    ],
    "recommendationsHeading": "從不同水晶組合，找到適合自己的手鍊",
    "recommendationsLayout": "list",
    "recommendationLinkLabel": "前往官網查看商品",
    "recommendations": [
      {
        "id": "prod-1780815098837",
        "name": "月霧輕語",
        "image": "/images/journal/phantom-guide/moon-mist.jpg",
        "detail": "以白幽靈、灰月光、藍月光、白瑪瑙與白水晶組成，色調清淡柔和。\n\n白幽靈淨化思緒、提升專注，月光石則安定情緒、提升直覺，適合喜歡清透簡約風格，也希望穩定內在狀態的人。"
      },
      {
        "id": "prod-1780816723288",
        "name": "純白誓約",
        "image": "/images/journal/phantom-guide/white-vow.jpg",
        "detail": "由白幽靈、珍珠、白水晶、粉晶、雪花粉幽靈與藍月光搭配而成，白色與淡粉色交織出細緻層次。\n\n白幽靈與白水晶淨化、平衡能量，粉晶、珍珠與月光石則帶來溫柔安定的力量，適合喜歡柔和色系的人。"
      },
      {
        "id": "prod-1780817306616",
        "name": "月映白露",
        "image": "/images/journal/phantom-guide/moon-dew.jpg",
        "detail": "選用白幽靈、白月光、白水晶、灰月光、珍珠與白瑪瑙，呈現淡雅耐看的色調。\n\n白幽靈提升專注、整理思緒，月光石與白水晶則幫助穩定情緒、平衡能量，適合喜歡安靜俐落風格的人。"
      }
    ],
    "closingParagraphs": [
      "幽靈水晶的顏色、形態與能量各有特色，可以先從自己想加強的方向開始挑選，再搭配喜歡的色系與日常穿搭。",
      "希望你能在晶體裡不同的層次與風景中，找到一款適合自己、也願意常常配戴的手鍊 ✨"
    ]
  }
];
export const getJournalArticle = (slug: string) =>
  journalArticles.find(article => article.slug === slug);
export function journalSeo(article?: JournalArticle) {
  const path = article ? `/journal/${article.slug}` : "/journal";
  const title = article
    ? `${article.title}｜${SITE_NAME} 水晶專欄`
    : `水晶專欄｜${SITE_NAME}・選晶與天然石知識`;
  const description =
    article?.excerpt ??
    "從選晶指南、月光石與幽靈水晶知識，到日常配戴、保養與入門問答，閱讀LaFleur 的水晶生活專欄。";
  const image = new URL(article?.image ?? journalArticles[0].image, SITE_ORIGIN).href;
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
            author: { "@type": "Organization", name: "LaFleur" },
            publisher: { "@type": "Organization", name: "LaFleur" },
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
