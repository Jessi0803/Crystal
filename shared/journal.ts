import { SITE_NAME } from "./branding";

export const SITE_ORIGIN = "https://goodaytarot.com";
export type JournalFigure = { src: string; alt: string; caption: string };
export type JournalArticle = {
  slug: string; title: string; category: string; excerpt: string; image: string; imageAlt: string;
  sections: { heading: string; paragraphs: string[]; points?: { title: string; body: string }[]; figure?: JournalFigure }[];
  note: string;
  sources: { title: string; url: string }[];
  recommendations: { id: string; name: string; image: string; detail: string }[];
  consultation?: { label: string; href: string; text: string };
};
// 專欄商品材質於 2026-12-08 核對；圖解與文化寓意皆與礦物事實分開呈現。
export const journalArticles: JournalArticle[] = [
  {
    "slug": "wealth-crystals-guide",
    "title": "常見招財水晶有哪些？從黃水晶、金髮晶到白幽靈",
    "category": "招財選晶",
    "excerpt": "喜歡溫暖金色，還是清透白色？認識三種豐盛寓意，選一件想每天戴著的飾品。",
    "image": "/images/d-design/d002.jpg",
    "imageAlt": "蜜光之境手鍊中的黃水晶與暖色晶石",
    "note": "文中的招財、守護與能量說法，屬於傳統寓意及個人信念；不代表財富、運勢或健康結果的保證。",
    "recommendations": [
      {
        "id": "d002-honey-realm",
        "name": "蜜光之境手鍊",
        "image": "/images/d-design/d002.jpg",
        "detail": "黃水晶、銅髮晶與暖色晶石，讓豐盛寓意融入日常。"
      },
      {
        "id": "prod-1793950489385",
        "name": "琉光金語手鍊",
        "image": "/images/journal/golden-rutile.jpg",
        "detail": "金髮晶、白水晶與海藍寶，清透中帶一點金色光芒。"
      }
    ],
    "sources": [
      {
        "title": "GIA｜Citrine Quality Factors",
        "url": "https://www.gia.edu/citrine-quality-factors"
      },
      {
        "title": "GIA｜Prismatic Rutile in Quartz",
        "url": "https://www.gia.edu/gems-gemology/winter-2018-microworld-prismatic-rutile-in-quartz"
      }
    ],
    "sections": [
      {
        "heading": "招財，不只有一種顏色",
        "paragraphs": [
          "挑選招財水晶，可以先想想你希望它提醒自己的事：更有信心地談合作、把工作一步步做好，或珍惜已經累積的成果。水晶的寓意可以成為日常的小提醒，真正的財務安排仍需要具體行動。",
          "LaFleur 現有設計裡，黃水晶、金髮晶與白幽靈各有不同的視覺性格。先從你喜歡的色調與配戴習慣出發，再把心意放進去。"
        ]
      },
      {
        "heading": "黃水晶：把明亮與豐盛戴在身邊",
        "paragraphs": [
          "黃水晶是石英家族中的黃色至橙黃色品種。在傳統水晶文化裡，常被賦予財富、機會與自信的寓意；對喜歡暖色穿搭的人，也是一個容易親近的選擇。",
          "市場上不少黃水晶由紫水晶加熱轉色而來；天然形成、經處理與人造材料是不同概念，不能只看顏色深淺判斷。選購時可以詢問材質與處理資訊，而不是把「越黃越招財」當作標準。"
        ]
      },
      {
        "heading": "金髮晶：清透之中，留下一束金色光",
        "paragraphs": [
          "金髮晶的魅力，是石英裡細針狀內含物帶出的光線與層次；常見的金色髮絲與金紅石內含物有關。市場上「維納斯金髮晶」等名稱，多用來描述細緻髮絲的視覺風格，仍應以實際材質與商品說明為準。",
          "在傳統寓意裡，金髮晶常與事業、自信及豐盛連結。LaFleur 的琉光金語手鍊已標示使用金髮晶，搭配海藍寶與白水晶，金色不必厚重，也能很清爽。"
        ],
        "figure": {
          "src": "/images/journal/golden-rutile.jpg",
          "alt": "琉光金語手鍊的金髮晶與海藍寶搭配",
          "caption": "琉光金語｜實際商品搭配；天然紋理與光澤依每件作品而異。"
        }
      },
      {
        "heading": "白幽靈：想聚財，也可以選清透白色",
        "paragraphs": [
          "不喜歡整條金黃，也可以認識白幽靈。它的內部景觀帶來細緻層次，搭配銀色配件、月光石或珍珠，能讓整體保有輕盈感。",
          "市場上常把金字塔形的幽靈景觀連結到聚財、聚焦與累積的象徵。這是形態的文化寓意，不是可量化的招財能力。喜歡這類景觀，可以在諮詢時提出「金字塔白幽靈」的方向，再確認當次可用晶石與設計。"
        ]
      },
      {
        "heading": "從我們的設計裡，找到自己的豐盛感",
        "paragraphs": [
          "蜜光之境以黃水晶、銅髮晶等晶石呈現溫暖層次；琉光金語則讓金髮晶與清透藍白色並置。兩者都適合從日常穿搭開始選，而不必被單一功效綁住。",
          "想搭配金字塔白幽靈，也歡迎從客製化方案提出需求。晶石品相、尺寸與供應情況，會在確認設計時一起討論。"
        ]
      }
    ]
  },
  {
    "slug": "cats-eye-and-moonstone",
    "title": "貓眼石是假水晶嗎？先認識光，再認識月光石",
    "category": "光感知識",
    "excerpt": "一條會移動的亮線，不足以判定真假。從貓眼效應、材質名稱到月光石的柔光，練習看懂差別。",
    "image": "/images/journal/blue-moonstone.jpg",
    "imageAlt": "霜月之境手鏈的藍月光與灰月光搭配",
    "note": "光學效果與照片不能單獨作為鑑定依據。文中月光石寓意屬於文化與個人信念，不是醫療功效。",
    "recommendations": [
      {
        "id": "prod-1780675481069",
        "name": "霜月之境手鏈",
        "image": "/images/journal/blue-moonstone.jpg",
        "detail": "藍月光貔貅、藍月光與灰月光，呈現柔和的光感層次。"
      },
      {
        "id": "prod-1793949979567",
        "name": "銀霧之境手鍊",
        "image": "/images/journal/grey-moonstone.jpg",
        "detail": "灰月光、白幽靈、白水晶與珍珠，輕盈的灰白配色。"
      }
    ],
    "sources": [
      {
        "title": "GIA｜Moonstone",
        "url": "https://www.gia.edu/moonstone"
      },
      {
        "title": "GIA｜Structures Behind the Spectacle",
        "url": "https://www.gia.edu/gems-gemology/summer-2025-phenomenal-gemstones"
      },
      {
        "title": "GIA｜Moonstone Quality Factors",
        "url": "https://www.gia.edu/moonstone-quality-factor"
      }
    ],
    "sections": [
      {
        "heading": "先回答：有貓眼，不等於是假的",
        "paragraphs": [
          "「貓眼」首先是一種光學效應：當平行排列的纖維或細長內含物與合適切磨、光線相配合，表面可能出現一道像貓眼的亮帶，轉動時會跟著移動。",
          "天然金綠寶石、部分石英及少數月光石等都可能出現貓眼效應。因此，不能用「只有白色貓眼是天然的」來判斷，也不能把所有有亮線的石頭都視為同一種礦物。"
        ]
      },
      {
        "heading": "市售「貓眼石」，要追問的是材質",
        "paragraphs": [
          "飾品市場中，有以光纖玻璃製作的貓眼仿品，也有天然材料呈現相似亮帶。天然的緞光石膏也可能呈現絲絹光澤，但它不是所有天然貓眼石的統稱；玻璃則應標示為玻璃，不能因為有光效就稱為天然水晶。",
          "選購時可以問三件事：具體礦物或材料是什麼？是否經染色、充填或其他處理？有沒有清楚的材質說明或適當鑑定？名稱、低價或顏色一致，都不足以單獨定真假。"
        ]
      },
      {
        "heading": "貓眼的亮帶，與月光石的暈彩不一樣",
        "paragraphs": [
          "月光石屬於長石類寶石，日常最受喜愛的是像光浮在表面下的暈彩。它與內部層狀結構對光的作用有關，和俐落的一道貓眼亮線是不同的觀察重點；少數月光石也可能同時出現貓眼。",
          "有些商品俗名稱作彩虹月光石，礦物上屬於拉長石。名稱相近並不表示每一顆都是同一種長石，還是要回到具體商品的材質說明。"
        ],
        "figure": {
          "src": "/images/journal/optical-effects.svg",
          "alt": "一道貓眼亮帶與一片月光暈彩的對照圖",
          "caption": "光感示意｜亮帶與暈彩的視覺差別，不是實物鑑定圖。"
        }
      },
      {
        "heading": "月光石的優點：柔光、好搭配，也留下自己的心意",
        "paragraphs": [
          "對日常配戴而言，月光石吸引人的地方是柔和光感、細緻層次，以及容易搭配銀色配件與珍珠的色調。轉動手腕時才出現的光，讓低調設計也有值得細看的地方。",
          "在傳統寓意裡，月光石常被連結到直覺、溫柔與情緒平衡。可以把它當作照顧自己、放慢腳步的提醒；它不能取代休息、溝通或專業協助。"
        ]
      },
      {
        "heading": "把柔和月光，戴進自己的日常",
        "paragraphs": [
          "霜月之境包含藍月光貔貅、藍月光與灰月光，適合喜歡清透、帶一點細節的設計；銀霧之境則以灰白色調與珍珠搭配，整體更安靜。",
          "挑選時，可以比較自然光下的影片、光帶的可見角度與手圍配置。喜歡明亮藍光，或偏好內斂灰白，都可以先看清楚實際商品再決定。"
        ]
      }
    ]
  },
  {
    "slug": "crystal-price-and-quality",
    "title": "水晶的價格，為什麼差這麼多？看懂高品的細節",
    "category": "選材筆記",
    "excerpt": "從晶體、光澤與景觀，到尺寸、處理與設計：價格差異藏在哪裡，怎麼選才適合自己？",
    "image": "/images/journal/golden-rutile.jpg",
    "imageAlt": "琉光金語手鍊中的金髮晶與清透晶石",
    "note": "「高品」與 A、AA、AAA 等市場用語，不能取代材質、處理資訊或正式鑑定。照片與價格也無法單獨證明真偽。",
    "recommendations": [
      {
        "id": "prod-1793950489385",
        "name": "琉光金語手鍊",
        "image": "/images/journal/golden-rutile.jpg",
        "detail": "金髮晶、白水晶與海藍寶，清透中帶一點金色光芒。"
      },
      {
        "id": "prod-1780675481069",
        "name": "霜月之境手鏈",
        "image": "/images/journal/blue-moonstone.jpg",
        "detail": "藍月光貔貅、藍月光與灰月光，呈現柔和的光感層次。"
      }
    ],
    "sources": [
      {
        "title": "GIA｜Moonstone Quality Factors",
        "url": "https://www.gia.edu/moonstone-quality-factor"
      },
      {
        "title": "GIA｜Citrine Quality Factors",
        "url": "https://www.gia.edu/citrine-quality-factors"
      },
      {
        "title": "GIA｜An Introduction to Gem Treatments",
        "url": "https://www.gia.edu/gem-treatment"
      }
    ],
    "sections": [
      {
        "heading": "同一個名字，不一定是同一種品相",
        "paragraphs": [
          "兩條都叫月光石的手鍊，價格卻差很多，可能不是單純的品牌差價。晶石本身的完整度、色調、光效、尺寸與一整串的匹配程度，都可能不同。",
          "比較前，先把條件放在同一條線上：同材質、相近珠徑、相近手圍，再看照片、自然光影片與商品說明。只比較名稱，很容易忽略真正影響配戴感受的細節。"
        ]
      },
      {
        "heading": "比起一個等級字母，先看這四件事",
        "paragraphs": [
          "天然石沒有一張適用所有品種的價目表。對透明石英而言，清透與內含物的配置值得看；對月光石而言，光感也很重要；對幽靈水晶而言，內部景觀反而可能是特色。"
        ],
        "points": [
          {
            "title": "晶體與完整度",
            "body": "看表面是否有明顯缺口，裂隙是否影響使用。天然紋理值得欣賞，結構安全也不能忽略。"
          },
          {
            "title": "光感與色調",
            "body": "看自然光下的明暗、光暈與可見角度。漂亮的攝影燈光，不等於每個角度都會同樣發亮。"
          },
          {
            "title": "尺寸與成串匹配",
            "body": "相近品相的大尺寸材料、整串色調與光感的一致性，都會影響選料難度。"
          },
          {
            "title": "景觀與工藝",
            "body": "髮絲、幽靈層次、切磨、拋光與鑽孔，以及金屬配件和設計比例，需要一起評估。"
          }
        ]
      },
      {
        "heading": "天然、處理與人造，是三個不同問題",
        "paragraphs": [
          "天然材料也可能經過處理。以黃水晶為例，市場上常見經加熱轉色的材料；是否經處理，應由賣方清楚說明，不能把「天然」直接當成「完全未處理」。",
          "人造玻璃、合成材料與天然礦石則要分清楚。若購買高價材料，或對材質有疑慮，可以詢問是否提供適當的鑑定資訊；不要只靠手感、冰涼程度或網路照片下結論。"
        ]
      },
      {
        "heading": "LaFleur 所說的高品，回到看得見的細節",
        "paragraphs": [
          "LaFleur 以高品水晶為選材方向。我們重視的是晶體、光感、內含景觀與配戴比例，讓一件飾品在自然光裡、在每天伸手的瞬間，都有願意多看一眼的細節。",
          "高品不代表每一顆都毫無內含物，也不代表價格越高就越適合你。選材之外，尺寸、扣件、配色與清楚溝通，同樣是作品的一部分；需要特定光感或景觀時，可以先提出偏好再確認設計。"
        ],
        "figure": {
          "src": "/images/d-design/d004.jpg",
          "alt": "晨光輕語手鍊的月光石與不同晶石配色",
          "caption": "選材與比例一起看｜讓天然層次、光感與日常配戴取得平衡。"
        }
      },
      {
        "heading": "怎麼挑，才能把預算花在在意的地方？",
        "paragraphs": [
          "先決定最在意的兩件事：是藍光、清透度、內部景觀，還是整體搭配？再設定預算與配戴習慣。把想要與可以接受的天然紋理說清楚，比追逐一串等級字母更有幫助。",
          "喜歡金色髮絲與藍白配色，可以看琉光金語；在意月光層次，則可以看看霜月之境。實際款式、材質與規格，以商品頁及設計確認為準。"
        ]
      }
    ]
  },
  {
    "slug": "protection-grey-moonstone",
    "title": "避邪水晶一定要黑色嗎？認識灰月光的輕盈守護感",
    "category": "守護選晶",
    "excerpt": "想保留守護的寓意，也喜歡透亮配色？從黑曜石到灰月光，找到適合自己的日常界線。",
    "image": "/images/journal/grey-moonstone.jpg",
    "imageAlt": "銀霧之境手鍊的灰月光、白幽靈與珍珠",
    "note": "文中的招財、守護與能量說法，屬於傳統寓意及個人信念；不代表財富、運勢或健康結果的保證。 水晶不是隔絕危險或他人情緒的實體屏障；實際的安全、休息與人際界線仍需要自己照顧。",
    "recommendations": [
      {
        "id": "prod-1793949979567",
        "name": "銀霧之境手鍊",
        "image": "/images/journal/grey-moonstone.jpg",
        "detail": "灰月光、白幽靈、白水晶與珍珠，輕盈的灰白配色。"
      },
      {
        "id": "prod-1780815098837",
        "name": "月霧輕語手鍊",
        "image": "/images/journal/white-phantom.jpg",
        "detail": "白幽靈搭配灰月光、藍月光、白瑪瑙與白水晶。"
      }
    ],
    "sources": [
      {
        "title": "GIA｜Optical Effects of Phenomenal Cabochons",
        "url": "https://www.gia.edu/gia-news-research/optical-effects-phenomenal-cabochons"
      },
      {
        "title": "GIA｜Moonstone",
        "url": "https://www.gia.edu/moonstone"
      }
    ],
    "sections": [
      {
        "heading": "想要守護感，不一定要整條黑色",
        "paragraphs": [
          "黑曜石、黑碧璽與黑髮晶，常出現在傳統守護、避邪或防護寓意的搭配裡。喜歡俐落深色的人，可以從這些方向認識；但如果你的日常穿搭偏淺色，也不需要勉強自己只選黑色。",
          "在 LaFleur 的現有設計裡，灰月光常與白水晶、白幽靈或珍珠一起出現。灰、白與一點流動光感，也能承載安定與守護的心意。"
        ]
      },
      {
        "heading": "灰月光、拉長石，先分清楚名稱",
        "paragraphs": [
          "「灰月光」是市場常見稱呼，不能只憑灰色或一張照片就確定礦物種類。月光石與拉長石都屬長石家族，但常見光學表現不同；拉長石以角度改變時出現的片狀彩光著稱。",
          "部分商家會以不同月光名稱描述長石類材料。選購時，最好詢問具體材質與可提供的鑑定資訊，不把「灰月光」直接當成每一顆都已鑑定為同一種拉長石。"
        ]
      },
      {
        "heading": "「靈性防護罩」，是一種象徵與提醒",
        "paragraphs": [
          "在水晶文化裡，拉長石常被稱為「靈性防護罩」，象徵保護自己的界線、減少外界干擾。容易被別人的情緒帶著走，或常出入忙碌場合的人，可能會喜歡這樣的寓意。",
          "我們更願意把它理解成一個隨身提醒：停一下、分辨自己的感受、允許自己休息。晶石無法被證實能阻隔負能量，也不能代替真實的安全措施與人際界線。"
        ]
      },
      {
        "heading": "透亮灰白色，怎麼戴得有層次？",
        "paragraphs": [
          "如果不想讓守護系設計太厚重，可以把灰色晶石當成少量重點，搭配清透白水晶、白幽靈與珍珠。銀色五金能延續冷靜感，金色細節則會讓整體更溫暖。",
          "看商品時，也留意背景與光源：透亮度、灰色深淺與閃光都會隨角度改變。喜歡哪一種光感，可以先請店家提供自然光下的畫面。"
        ],
        "figure": {
          "src": "/images/journal/white-phantom.jpg",
          "alt": "月霧輕語手鍊的灰白晶石與銀色配件",
          "caption": "月霧輕語｜以灰月光、白幽靈與清透晶石，留下輕盈層次。"
        }
      },
      {
        "heading": "從我們的灰月光設計開始",
        "paragraphs": [
          "銀霧之境以灰月光、白幽靈、白水晶與珍珠呈現柔和灰白色；月霧輕語則加入藍月光、白瑪瑙，帶出另一種清透節奏。兩款都可以先從外觀與日常搭配來選。",
          "想加強灰色比例、保留更多清透感，或加入自己喜歡的守護寓意，可以在客製化諮詢時提出。讓配戴舒服、讓自己喜歡，也是很重要的選擇理由。"
        ]
      }
    ]
  },
  {
    "slug": "phantom-quartz-guide",
    "title": "什麼是幽靈水晶？看懂千層、雪花與金字塔的風景",
    "category": "幽靈圖鑑",
    "excerpt": "一顆晶石裡，也能藏著山巒與層次。認識顏色、景觀與挑選重點，再找一顆自己喜歡的白幽靈。",
    "image": "/images/journal/white-phantom.jpg",
    "imageAlt": "月霧輕語手鍊中的白幽靈與月光石",
    "note": "幽靈的顏色與景觀名稱多為市場描述，並非統一的礦物分級。招財、聚焦等功效說法屬於傳統寓意，沒有可保證的運勢效果。",
    "recommendations": [
      {
        "id": "prod-1780815098837",
        "name": "月霧輕語手鍊",
        "image": "/images/journal/white-phantom.jpg",
        "detail": "白幽靈搭配灰月光、藍月光、白瑪瑙與白水晶。"
      },
      {
        "id": "prod-1793949979567",
        "name": "銀霧之境手鍊",
        "image": "/images/journal/grey-moonstone.jpg",
        "detail": "灰月光、白幽靈、白水晶與珍珠，輕盈的灰白配色。"
      }
    ],
    "sources": [
      {
        "title": "Mindat｜Definition of Phantom Crystal",
        "url": "https://www.mindat.org/glossary/phantom_crystal"
      },
      {
        "title": "Mindat｜Chlorite Phantom in Quartz",
        "url": "https://www.mindat.org/Y3D-7AY"
      }
    ],
    "consultation": {
      "label": "諮詢金字塔白幽靈搭配",
      "href": "/custom",
      "text": "喜歡金字塔景觀，可以提出這個選材方向；當次可用材料、品相與配置，會在設計前確認。"
    },
    "sections": [
      {
        "heading": "幽靈，是水晶生長留下的輪廓",
        "paragraphs": [
          "狹義的幽靈水晶，是晶體內可見先前生長階段的輪廓。水晶生長暫停時，表面可能被其他礦物或物質覆蓋，後續再生長，便把早期晶形包在裡面，像晶體中的一個幻影。",
          "綠泥石等內含物可以形成這類輪廓；不是每一顆都來自「火山泥」。飾品市場也常把雲霧、苔景或其他景觀石英廣泛稱為幽靈，欣賞外觀之外，仍值得了解實際材質。"
        ]
      },
      {
        "heading": "綠、紅、白與彩幽靈，差在哪裡？",
        "paragraphs": [
          "顏色主要描述內含物帶來的外觀；單憑色調，不能斷言內含礦物的完整組成。不同店家的命名也可能不一樣。下面的寓意，是常見的水晶文化聯想。"
        ],
        "points": [
          {
            "title": "綠幽靈",
            "body": "綠色景觀常與綠泥石等內含物有關。傳統寓意偏向正財、事業發展與穩步累積。"
          },
          {
            "title": "紅幽靈",
            "body": "可見紅至紅棕色內含景觀，具體礦物仍需檢測。常被賦予活力、人緣與穩定情緒的心意。"
          },
          {
            "title": "白幽靈",
            "body": "以白色雲霧、層次或輪廓呈現清透景觀；不代表一定只有少量內含物。常象徵整理思緒、專注與清晰。"
          },
          {
            "title": "彩幽靈",
            "body": "同一顆呈現多種顏色的內含景觀。常被賦予豐富與平衡的寓意，但不是礦物成分或功效的保證。"
          }
        ]
      },
      {
        "heading": "五種景觀，先看外觀，再讀寓意",
        "paragraphs": [
          "千層、雪花、金字塔、聚寶盆與滿天星，多是依內部景觀取的形象名稱，並非互斥或統一的鑑定分類。同一顆也可能同時出現兩種以上特徵。"
        ],
        "points": [
          {
            "title": "千層｜層層堆疊",
            "body": "可見多層線條、山形或生長輪廓。常被聯想為循序累積與穩步推進。"
          },
          {
            "title": "雪花｜輕盈散落",
            "body": "白色片狀、絮狀或細碎景觀，看起來像雪落在晶體裡。常象徵平靜、整理與柔和陪伴。"
          },
          {
            "title": "金字塔｜輪廓聚焦",
            "body": "內部可見三角、山尖或錐形輪廓；觀察角度會影響形狀。常被賦予聚財、聚焦與目標感。"
          },
          {
            "title": "聚寶盆｜底部匯聚",
            "body": "內含物偏向一側或下方聚集，另一部分相對清透。傳統寓意偏向守成、累積與珍惜成果。"
          },
          {
            "title": "滿天星｜點點分布",
            "body": "細小內含物散布在晶體裡，形成星點般的視覺。常被聯想到機會、靈感與豐盛。"
          }
        ],
        "figure": {
          "src": "/images/journal/phantom-landscapes.svg",
          "alt": "千層、雪花、金字塔、聚寶盆與滿天星五種內含景觀示意",
          "caption": "景觀圖解｜依市場描述繪製的形態示意，非實物照片、礦物分級或鑑定依據。"
        }
      },
      {
        "heading": "挑幽靈，不只挑一個功效名稱",
        "paragraphs": [
          "先看是否喜歡整體景觀，再看晶體完整度、內含物與清透部分的平衡，以及珠徑是否適合日常。內含物不是越多或越少就一定越好，關鍵是你在意的細節是否清楚。",
          "如果特別喜歡金字塔，請多看幾個角度的照片或影片，確認輪廓在實物中如何呈現；也可以詢問表面裂隙、處理資訊與尺寸。單張強光近拍，不能替代完整的商品說明。"
        ]
      },
      {
        "heading": "把一座小風景，留在手腕上",
        "paragraphs": [
          "LaFleur 現有的月霧輕語與銀霧之境都已標示使用白幽靈，搭配月光石與清透晶石，讓內部景觀融入柔和灰白色系。",
          "若你想指定金字塔白幽靈，歡迎從客製化方案提出「金字塔景觀、清透白色、聚財寓意」等偏好；實際材料與設計會先確認，不會以一般白幽靈照片保證每顆都有相同金字塔形態。"
        ]
      }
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
