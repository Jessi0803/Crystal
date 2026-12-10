import { useLocation, useRoute, useSearch } from "wouter";
import { getJournalArticle, journalSeo } from "@shared/journal";
import PageMeta from "./PageMeta";
export default function RouteMetadata() {
  const [path] = useLocation();
  const [productPage] = useRoute("/products/:id");
  const search = useSearch();
  if (productPage) return null;
  if (path === "/journal") return <PageMeta {...journalSeo()} />;
  if (path.startsWith("/journal/")) {
    const article = getJournalArticle(path.slice("/journal/".length));
    return article ? (
      <PageMeta {...journalSeo(article)} article />
    ) : (
      <PageMeta
        title="找不到文章｜椛 · LaFleur"
        description="此文章不存在，請返回水晶專欄。"
        path={path}
        noindex
      />
    );
  }
  const experience = new URLSearchParams(search).get("tab") === "experience";
  if (path === "/crystal-workshop")
    return (
      <PageMeta
        title={`${experience ? "桃園生命靈數水晶手鍊體驗課" : "水晶創業全能班"}｜椛 · LaFleur`}
        description={
          experience
            ? "桃園 1–4 人小班水晶手鍊體驗，從生命靈數、配色手作到日常保養。其他縣市 8 人以上可洽談到點授課。"
            : "從客製化創業方向、水晶理論、購買渠道到三件作品實作，認識椛 · LaFleur 水晶創業全能班。"
        }
        path={path + (experience ? "?tab=experience" : "")}
      />
    );
  const titles: Record<string, string> = {
    "/": "椛 LaFleur 能量水晶",
    "/products": "水晶飾品｜椛 · LaFleur",
    "/custom": "客製化水晶手鍊｜椛 · LaFleur",
    "/knowledge": "水晶知識｜椛 · LaFleur",
  };
  return (
    <PageMeta
      title={titles[path] ?? "椛 · LaFleur｜天然水晶與日常陪伴"}
      description="以天然水晶與細緻設計，收藏日常的光。探索水晶手鍊、客製化飾品與手作課程，找到貼近自己的溫柔陪伴。"
      path={path}
      noindex={/^\/(admin|checkout|order|balance|member|login|register|reset-password|forgot-password|verify-email)(\/|$)/.test(
        path
      )}
    />
  );
}
