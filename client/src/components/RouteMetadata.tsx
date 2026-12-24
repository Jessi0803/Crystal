import { useLocation, useRoute, useSearch } from "wouter";
import { getJournalArticle, journalSeo, SITE_ORIGIN } from "@shared/journal";
import { BRAND_NAME, HOME_SEO_TITLE, SITE_NAME } from "@shared/branding";
import { getLandingPage } from "@shared/landingSeo";
import { isSiteRoute } from "@shared/siteRoutes";
import { GIFT_BUNDLE_2027_FORM_PATH } from "@shared/giftBundle2027";
import PageMeta from "./PageMeta";
export default function RouteMetadata() {
  const [path] = useLocation();
  const [productPage] = useRoute("/products/:id");
  const search = useSearch();
  if (productPage) return null;
  if (path.replace(/\/+$/, "") === GIFT_BUNDLE_2027_FORM_PATH) {
    return <PageMeta title={`2027 大禮包訂製需求｜${SITE_NAME}`} description="填寫流年運勢 1 與手鍊訂製所需資料。" path={path} noindex />;
  }
  if (path === "/journal") return <PageMeta {...journalSeo()} />;
  if (path.startsWith("/journal/")) {
    const article = getJournalArticle(path.slice("/journal/".length));
    return article ? (
      <PageMeta {...journalSeo(article)} article />
    ) : (
      <PageMeta
        title={`找不到文章｜${SITE_NAME}`}
        description="此文章不存在，請返回水晶專欄。"
        path={path}
        noindex
      />
    );
  }
  const landingPage = getLandingPage(path, search);
  if (landingPage) return <PageMeta {...landingPage} />;
  if (!isSiteRoute(path)) {
    return <PageMeta title={`找不到頁面｜${SITE_NAME}`} description="這個頁面可能已移動，請返回網站繼續瀏覽。" path={path} noindex />;
  }
  return (
    <PageMeta
      title={path === "/" ? HOME_SEO_TITLE : `${SITE_NAME}｜天然水晶與日常陪伴`}
      description="以天然水晶與細緻設計，收藏日常的光。探索水晶手鍊、訂製飾品與手作課程，找到貼近自己的溫柔陪伴。"
      path={path}
      jsonLd={path === "/" ? [{ "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE_ORIGIN}/#website`, name: SITE_NAME, alternateName: BRAND_NAME, url: `${SITE_ORIGIN}/` }] : undefined}
      noindex={
        path.replace(/\/+$/, "") === "/custom/form-c" ||
        /^\/(admin|checkout|order|balance|member|login|register|reset-password|forgot-password|verify-email)(\/|$)/.test(path)
      }
    />
  );
}
