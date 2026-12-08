import { Link } from "wouter";

export default function StoryReadingMode({ magazine = false }: { magazine?: boolean }) {
  return (
    <nav className="story-reading-mode" aria-label="品牌故事閱讀方式">
      <Link href="/about?view=long" aria-current={!magazine ? "page" : undefined}>長頁閱讀</Link>
      <Link href="/about?view=magazine" aria-current={magazine ? "page" : undefined}>雜誌翻閱</Link>
    </nav>
  );
}
