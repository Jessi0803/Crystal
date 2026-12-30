import { Link } from "wouter";
import { ArrowUpRight, ArrowRight, ChevronRight, Instagram } from "lucide-react";
import LineLogo from "@/components/LineLogo";
import ThreadsLogo from "@/components/ThreadsLogo";
import {
  INSTAGRAM_HANDLE,
  INSTAGRAM_PROFILE_URL,
  THREADS_HANDLE,
  THREADS_PROFILE_URL,
} from "@/const";

const contactChannels = [
  {
    label: "LINE 官方帳號",
    account: "@011tymeh",
    description: "商品挑選、客製想法或訂單詢問，都可以從這裡開始。",
    href: "https://line.me/R/ti/p/@011tymeh",
    icon: <LineLogo className="w-5 h-5" />,
    action: "透過 LINE 聯繫",
  },
  {
    label: "Instagram",
    account: INSTAGRAM_HANDLE,
    description: "看看作品與日常分享，也歡迎私訊聊聊你喜歡的設計。",
    href: INSTAGRAM_PROFILE_URL,
    icon: <Instagram className="w-5 h-5" strokeWidth={1.3} />,
    action: "前往 Instagram",
  },
  {
    label: "Threads",
    account: THREADS_HANDLE,
    description: "分享水晶與飾品日常，也歡迎留言交流。",
    href: THREADS_PROFILE_URL,
    icon: <ThreadsLogo className="w-5 h-5" />,
    action: "前往 Threads",
  },
];

export default function Contact() {
  return (
    <div className="contact-page page-enter">
      <div className="contact-content">
        <nav aria-label="麵包屑" className="contact-breadcrumb">
          <Link href="/">首頁</Link>
          <ChevronRight size={12} aria-hidden="true" />
          <span aria-current="page">聯絡我們</span>
        </nav>
        <header className="contact-heading">
          <p className="contact-eyebrow">CONTACT / LAFLEUR</p>
          <h1>聯絡我們</h1>
          <p className="contact-intro">關於一件飾品，或一個還未成形的想法。<br />我們在這裡，陪你一起整理。</p>
        </header>
        <div className="contact-layout">
          <section aria-label="官方聯絡管道" className="contact-channels">
            {contactChannels.map((channel, index) => (
              <a key={channel.href} href={channel.href} target="_blank" rel="noopener noreferrer" className="contact-channel">
                <span className="contact-channel-number" aria-hidden="true">0{index + 1}</span>
                <div className="contact-channel-copy">
                  <div className="contact-channel-title">{channel.icon}<h2>{channel.label}</h2></div>
                  <p className="contact-account">{channel.account}</p>
                  <p className="contact-channel-description">{channel.description}</p>
                  <span className="contact-channel-action">{channel.action}<ArrowUpRight size={16} strokeWidth={1.3} aria-hidden="true" /></span>
                </div>
              </a>
            ))}
          </section>
          <aside className="contact-help">
            <p className="contact-eyebrow">BEFORE WE TALK</p>
            <h2>也許，答案就在這裡</h2>
            <p>配送、付款與售後問題，可以先看看購物說明。</p>
            <nav aria-label="購物說明快速連結">
              {[
                { label: "運送說明", href: "/shopping-guide#shipping" },
                { label: "付款方式", href: "/shopping-guide#payment" },
                { label: "退換貨說明", href: "/shopping-guide#return" },
                { label: "常見問題", href: "/shopping-guide#faq" },
              ].map(item => (
                <Link key={item.href} href={item.href} className="contact-help-link">{item.label}<ArrowRight size={15} strokeWidth={1.3} aria-hidden="true" /></Link>
              ))}
            </nav>
            <p className="contact-order-note">詢問訂單時，附上訂單編號，能讓我們更快找到你的資料。</p>
          </aside>
        </div>
      </div>
    </div>
  );
}
