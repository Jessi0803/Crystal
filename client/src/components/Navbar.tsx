// 日日好日 — Navbar
// Design: Vacanza-inspired — announcement bar + centered logo + full nav row + icons
import { useState, useCallback, useEffect, useRef } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { LayoutDashboard, ShoppingBag, User, Menu, X, ChevronDown, Heart, Coins, Shield, Leaf, Gem, Ribbon, Droplet, Sparkles, type LucideIcon } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { trpc } from "@/lib/trpc";
import { isLimitedEventProduct, LIMITED_EVENT_CATEGORY } from "@shared/limitedEventCategory";
import { toast } from "sonner";
import { BrandImageMark } from "./BrandMark";

const allProductsLink = { href: "/products", label: "查看全部商品" };
const limitedEventLink = {
  href: `/products?category=${LIMITED_EVENT_CATEGORY.id}`,
  label: LIMITED_EVENT_CATEGORY.label,
};

// 功效分類圖示：Lucide 細線圖示（ISC 授權，可免費商用），風格與導覽列其他圖示一致
const effectSeriesLinks: { label: string; href: string; desc: string; icon: LucideIcon }[] = [
  { label: "愛情桃花", href: "/products?category=love", desc: "粉水晶・草莓晶", icon: Heart },
  { label: "財運事業", href: "/products?category=wealth", desc: "黃水晶・金髮晶", icon: Coins },
  { label: "能量防護", href: "/products?category=protect", desc: "黑曜石・黑碧璽", icon: Shield },
  { label: "療癒系列", href: "/products?category=healing", desc: "紫水晶・月光石", icon: Leaf },
  { label: "項鍊", href: "/products?category=necklace", desc: "日常疊戴・優雅配搭", icon: Gem },
  { label: "吊飾", href: "/products?category=pendant", desc: "隨身小物・能量點綴", icon: Ribbon },
  { label: "能量香水", href: "/products?category=energy-perfume", desc: "香氣能量・即將推出", icon: Droplet },
  { label: "男款", href: "/products?category=men", desc: "俐落風格・日常搭配", icon: User },
  { label: "其他", href: "/products?category=other", desc: "更多周邊與特別款", icon: Sparkles },
];

// 購物說明下拉選單
function ShoppingGuideDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const guideItems = [
    { label: "退換貨說明", href: "/shopping-guide#return" },
    { label: "運送說明", href: "/shopping-guide#shipping" },
    { label: "付款方式", href: "/shopping-guide#payment" },
    { label: "常見問題", href: "/shopping-guide#faq" },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`h-4 inline-flex items-center gap-1 text-[0.7rem] leading-none tracking-[0.12em] font-body transition-colors duration-200 whitespace-nowrap ${
          open ? "text-sf-ink" : "text-sf-text hover:text-sf-accent"
        }`}
      >
        購物說明
        <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${open ? "rotate-180" : ""}`} strokeWidth={1.5} />
      </button>

      {open && (
        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-4 w-44 rounded-md bg-white border border-sf-line shadow-[0_12px_32px_rgb(75_52_44/0.1)] z-50">
          <div className="absolute -top-[5px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-white border-l border-t border-sf-line rotate-45" />
          <div className="py-1.5">
            {guideItems.map((item) => (
              <Link key={item.href} href={item.href}>
                <div
                  onClick={() => setOpen(false)}
                  className="px-4 py-2.5 text-[0.7rem] tracking-[0.05em] text-sf-text hover:bg-sf-selected hover:text-sf-ink transition-colors cursor-pointer"
                >
                  {item.label}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function useProductListPrefetch() {
  const utils = trpc.useUtils();
  const startedRef = useRef(false);

  return useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void utils.product.list.prefetch(undefined, { staleTime: 60_000 }).catch(() => {
      startedRef.current = false;
    });
  }, [utils]);
}

// 商品分類下拉選單
function CategoryDropdown({
  categoryLinks,
  onProductsIntent,
}: {
  categoryLinks: readonly { href: string; label: string }[];
  onProductsIntent?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [effectOpen, setEffectOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [location] = useLocation();
  const search = useSearch();

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    setOpen(false);
    setEffectOpen(false);
  }, [location, search]);

  return (
    <div ref={ref} className="relative" onMouseEnter={onProductsIntent} onFocus={onProductsIntent}>
      <button
        aria-expanded={open}
        onClick={() => {
          onProductsIntent?.();
          setOpen((v) => !v);
        }}
        className={`h-4 inline-flex items-center gap-1 text-[0.7rem] leading-none tracking-[0.12em] font-body transition-colors duration-200 whitespace-nowrap ${
          open ? "text-sf-ink" : "text-sf-text hover:text-sf-accent"
        }`}
      >
        商品分類
        <ChevronDown
          className={`w-3 h-3 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          strokeWidth={1.5}
        />
      </button>

      {open && (
        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-4 w-64 z-50">
          <div aria-hidden="true" className="pointer-events-none absolute -top-[4px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-white border-l border-t border-sf-line rotate-45" />
          <div className="storefront-category-dropdown scrollbar-hide rounded-md bg-white border border-sf-line shadow-[0_12px_32px_rgb(75_52_44/0.1)]">
            <div className="px-5 pt-4 pb-3 border-b border-sf-line">
              <p className="text-[0.6rem] tracking-[0.2em] text-sf-muted uppercase">SHOP BY CATEGORY</p>
            </div>
            {categoryLinks.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className="group flex items-center justify-between border-b border-sf-line px-5 py-3"
              >
                <span className="text-[0.65rem] tracking-[0.15em] text-sf-text group-hover:text-sf-ink transition-colors">
                  {label}
                </span>
                <span aria-hidden="true" className="text-[0.65rem] text-sf-muted group-hover:text-sf-ink transition-colors">→</span>
              </Link>
            ))}
            <div className="border-b border-sf-line bg-sf-selected px-5 py-3">
              <Link href="/products?category=custom" onMouseEnter={onProductsIntent} onFocus={onProductsIntent}>
                <div
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between cursor-pointer group"
                >
                  <span className="text-[0.65rem] tracking-[0.15em] text-sf-accent group-hover:text-sf-ink transition-colors font-medium">
                    訂製方案
                  </span>
                  <span className="text-[0.65rem] text-brand-blush group-hover:text-sf-ink transition-colors">→</span>
                </div>
              </Link>
            </div>
            <div className="py-2">
              <button
                type="button"
                aria-expanded={effectOpen}
                onClick={() => setEffectOpen((v) => !v)}
                className="w-full flex items-center justify-between px-5 py-3 hover:bg-sf-selected transition-colors group"
              >
                <span className="text-[0.65rem] tracking-[0.15em] text-sf-text group-hover:text-sf-ink transition-colors">
                  功效系列
                </span>
                <ChevronDown
                  className={`w-3 h-3 text-sf-muted transition-transform duration-200 ${effectOpen ? "rotate-180" : ""}`}
                  strokeWidth={1.5}
                />
              </button>
              {effectOpen && (
                <div className="pb-1">
                  {effectSeriesLinks.map((cat) => (
                    <Link key={cat.href} href={cat.href}>
                      <div
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-3 px-5 py-3 pl-7 hover:bg-sf-selected transition-colors group cursor-pointer"
                      >
                        <CategoryIcon icon={cat.icon} />
                        <div className="min-w-0">
                          <p className="text-[0.75rem] font-medium text-sf-ink tracking-[0.05em] group-hover:text-sf-accent transition-colors">
                            {cat.label}
                          </p>
                          <p className="text-[0.6rem] text-sf-muted mt-0.5 tracking-wide">
                            {cat.desc}
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileCatOpen, setMobileCatOpen] = useState(false);
  const [mobileEffectOpen, setMobileEffectOpen] = useState(false);
  const [mobileGuideOpen, setMobileGuideOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { totalItems, setIsOpen } = useCart();
  const [location] = useLocation();
  const search = useSearch();
  const prefetchProducts = useProductListPrefetch();
  const { data: hasLimitedEventProducts } = trpc.product.list.useQuery(undefined, {
    enabled: false,
    select: products => products.some(isLimitedEventProduct),
  });
  const categoryLinks = hasLimitedEventProducts ? [limitedEventLink, allProductsLink] : [allProductsLink];
  const { data: siteSettings } = trpc.siteSettings.public.useQuery(undefined, {
    refetchInterval: 15_000,
    refetchOnMount: "always",
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });
  const announcementText = siteSettings?.announcementText.trim() ?? "任選 2 件即免運 ·";
  const showAnnouncement = siteSettings?.announcementEnabled !== false && announcementText.length > 0;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(prefetchProducts, 900);
    return () => window.clearTimeout(timer);
  }, [prefetchProducts]);

  useEffect(() => {
    setMobileOpen(false);
    setMobileCatOpen(false);
    setMobileEffectOpen(false);
    setMobileGuideOpen(false);
  }, [location, search]);

  useEffect(() => {
    if (!mobileOpen) return;

    const lockedScrollY = window.scrollY;
    const lockedUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    const handleDesktopResize = () => {
      if (desktopQuery.matches) setMobileOpen(false);
    };
    desktopQuery.addEventListener("change", handleDesktopResize);

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      desktopQuery.removeEventListener("change", handleDesktopResize);
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (currentUrl === lockedUrl) {
        window.scrollTo(0, lockedScrollY);
      }
    };
  }, [mobileOpen]);

  const closeMobileMenu = useCallback(() => {
    setMobileOpen(false);
    setMobileCatOpen(false);
    setMobileEffectOpen(false);
    setMobileGuideOpen(false);
  }, []);

  return (
    <>
      {/* ── Main Header ── */}
      <header
        className={`storefront-navbar ${mobileOpen ? "fixed inset-x-0 top-0" : "sticky top-0"} z-50 bg-white transition-shadow duration-300 ${
          scrolled ? "shadow-[0_1px_0_0_var(--sf-line)]" : "border-b border-sf-line"
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-8">
              {/* Left: Logo */}
              <Link href="/" className="flex items-center shrink-0">
                <BrandImageMark />
              </Link>

              {/* Left nav: 每月限量、商品分類、購物說明 */}
              <nav className="hidden lg:flex items-center gap-6">
                <Link href="/products?category=monthly" onMouseEnter={prefetchProducts} onFocus={prefetchProducts}>
                  <span className="text-[0.7rem] tracking-[0.12em] font-body text-sf-text hover:text-sf-accent transition-colors duration-200 whitespace-nowrap">
                    每月限量
                  </span>
                </Link>
                <CategoryDropdown categoryLinks={categoryLinks} onProductsIntent={prefetchProducts} />
                <Link href="/crystal-workshop">
                  <span className="text-[0.7rem] tracking-[0.12em] font-body text-sf-text hover:text-sf-accent transition-colors duration-200 whitespace-nowrap">
                    水晶創業班
                  </span>
                </Link>
                <ShoppingGuideDropdown />
                <Link href="/about">
                  <span className="text-[0.7rem] tracking-[0.12em] font-body text-sf-text hover:text-sf-accent transition-colors duration-200 whitespace-nowrap">
                    品牌故事
                  </span>
                </Link>
              </nav>
            </div>

            {/* Right: Icons */}
            <div className="flex items-center gap-5">
              {/* Icons */}
              <div className="flex items-center gap-3">

                <AdminDashboardButton />
                <MemberIconButton />
                <button
                  onClick={() => setIsOpen(true)}
                  className="relative p-1.5 text-sf-text hover:text-sf-accent transition-colors"
                  aria-label="購物車"
                >
                  <ShoppingBag className="w-4 h-4" strokeWidth={1.5} />
                  {totalItems > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-sf-accent text-white text-[0.55rem] flex items-center justify-center font-body">
                      {totalItems}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setMobileOpen(!mobileOpen)}
                  className="lg:hidden p-1.5 text-sf-text"
                  aria-label="選單"
                  aria-expanded={mobileOpen}
                >
                  {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="fixed inset-x-0 bottom-0 top-14 z-50 overflow-y-auto overscroll-contain border-t border-sf-line bg-white lg:hidden">
            <nav className="mx-auto flex min-h-full max-w-[1440px] flex-col gap-0 px-4 py-4">
              <Link href="/products?category=monthly" onMouseEnter={prefetchProducts} onFocus={prefetchProducts}>
                <span onClick={closeMobileMenu} className="block py-3 text-sm tracking-[0.1em] font-body text-sf-text border-b border-sf-line hover:text-sf-accent transition-colors">
                  每月限量
                </span>
              </Link>

              {/* 商品分類展開 */}
              <div>
                <button
                  aria-expanded={mobileCatOpen}
                  onClick={() => {
                    prefetchProducts();
                    setMobileCatOpen((v) => !v);
                  }}
                  className="w-full flex items-center justify-between py-3 text-sm tracking-[0.1em] font-body text-sf-text border-b border-sf-line hover:text-sf-accent transition-colors"
                >
                  <span>商品分類</span>
                  <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${mobileCatOpen ? "rotate-180" : ""}`} strokeWidth={1.5} />
                </button>
                {mobileCatOpen && (
                  <div className="bg-sf-cream border-b border-sf-line">
                    {categoryLinks.map(({ href, label }) => (
                      <Link
                        key={href}
                        href={href}
                        onClick={closeMobileMenu}
                        className="flex items-center justify-between px-5 py-3 hover:bg-sf-selected transition-colors"
                      >
                        <span className="text-xs tracking-[0.1em] text-sf-text">{label}</span>
                        <span aria-hidden="true" className="text-xs text-sf-muted">→</span>
                      </Link>
                    ))}
                    <Link href="/products?category=custom" onMouseEnter={prefetchProducts} onFocus={prefetchProducts}>
                      <div onClick={closeMobileMenu} className="flex items-center justify-between bg-sf-selected px-5 py-3 transition-colors cursor-pointer">
                        <span className="text-xs tracking-[0.1em] text-sf-accent font-medium">訂製方案</span>
                        <span className="text-xs text-brand-blush">→</span>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setMobileEffectOpen((v) => !v)}
                      className="w-full flex items-center justify-between px-5 py-3 hover:bg-sf-selected transition-colors"
                    >
                      <span className="text-xs tracking-[0.1em] text-sf-text">功效系列</span>
                      <ChevronDown className={`w-4 h-4 text-sf-muted transition-transform duration-200 ${mobileEffectOpen ? "rotate-180" : ""}`} strokeWidth={1.5} />
                    </button>
                    {mobileEffectOpen && (
                      <div className="pb-1">
                        {effectSeriesLinks.map((cat) => (
                          <Link key={cat.href} href={cat.href}>
                            <div onClick={closeMobileMenu} className="flex items-center gap-3 px-5 py-3 pl-7 hover:bg-sf-selected transition-colors cursor-pointer">
                              <CategoryIcon icon={cat.icon} />
                              <div>
                                <p className="text-sm font-medium text-sf-ink">{cat.label}</p>
                                <p className="text-[0.6rem] text-sf-muted">{cat.desc}</p>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <Link href="/crystal-workshop">
                <span onClick={closeMobileMenu} className="block py-3 text-sm tracking-[0.1em] font-body text-sf-text border-b border-sf-line hover:text-sf-accent transition-colors">
                  水晶創業班
                </span>
              </Link>


              {/* 購物說明展開 */}
              <div>
                <button
                  onClick={() => setMobileGuideOpen((v) => !v)}
                  className="w-full flex items-center justify-between py-3 text-sm tracking-[0.1em] font-body text-sf-text border-b border-sf-line hover:text-sf-accent transition-colors"
                >
                  <span>購物說明</span>
                  <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${mobileGuideOpen ? "rotate-180" : ""}`} strokeWidth={1.5} />
                </button>
                {mobileGuideOpen && (
                  <div className="bg-sf-cream border-b border-sf-line">
                    {[
                      { label: "退換貨說明", href: "/shopping-guide#return" },
                      { label: "運送說明", href: "/shopping-guide#shipping" },
                      { label: "付款方式", href: "/shopping-guide#payment" },
                      { label: "常見問題", href: "/shopping-guide#faq" },
                    ].map((item) => (
                      <Link key={item.href} href={item.href}>
                        <div onClick={closeMobileMenu} className="px-5 py-3 text-sm text-sf-text hover:bg-sf-selected transition-colors cursor-pointer">
                          {item.label}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* 品牌故事 */}
              <Link href="/about">
                <span onClick={closeMobileMenu} className="block py-3 text-sm tracking-[0.1em] font-body text-sf-text border-b border-sf-line hover:text-sf-accent transition-colors">
                  品牌故事
                </span>
              </Link>

              <MobileMemberLinks onNavigate={closeMobileMenu} />
            </nav>
          </div>
        )}
      </header>

      {/* Keep the document height stable while the mobile header is fixed. */}
      {mobileOpen && <div aria-hidden="true" className="h-14 lg:hidden" />}

      {/* ── 跑馬燈公告 ── */}
      {showAnnouncement && (
        <div className="announcement-bar border-b border-sf-line py-2 overflow-hidden">
          {/* 兩組相同內容、每組至少滿版寬，往左捲一組的寬度後無縫接回，寬螢幕也不會出現空白 */}
          <div className="marquee-track">
            {[0, 1].map((group) => (
              <div key={group} className="marquee-group" aria-hidden={group === 1}>
                {Array(6).fill(null).map((_, i) => (
                  <span key={i} className="px-8 shrink-0 text-[0.6rem] tracking-[0.25em] font-body uppercase">
                    {announcementText}&nbsp;
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function CategoryIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sf-selected text-sf-accent" aria-hidden="true">
      <Icon className="h-[15px] w-[15px]" strokeWidth={1.4} />
    </span>
  );
}

/** 桌面版會員 icon：已登入 → 連到會員中心，未登入 → 連到登入頁 */
function AdminDashboardButton() {
  const { data: user } = trpc.auth.me.useQuery();
  const [, navigate] = useLocation();

  if (user?.role !== "admin") return null;

  return (
    <button
      onClick={() => navigate("/admin/orders")}
      className="relative p-1.5 text-sf-text hover:text-sf-accent transition-colors hidden sm:block"
      aria-label="前往後台"
      title="後台"
    >
      <LayoutDashboard className="w-4 h-4" strokeWidth={1.5} />
    </button>
  );
}

function MemberIconButton() {
  const { data: user } = trpc.auth.me.useQuery();
  const [, navigate] = useLocation();

  return (
    <button
      onClick={() => navigate(user ? "/member" : "/login")}
      className="relative p-1.5 text-sf-text hover:text-sf-accent transition-colors hidden sm:block"
      aria-label={user ? "會員中心" : "登入"}
      title={user ? `${user.name ?? user.email}` : "登入 / 註冊"}
    >
      <User className="w-4 h-4" strokeWidth={1.5} />
      {user && (
        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-brand-blush rounded-full" />
      )}
    </button>
  );
}

/** 手機版 mobile menu 底部的登入/會員連結 */
function MobileMemberLinks({ onNavigate }: { onNavigate: () => void }) {
  const { data: user } = trpc.auth.me.useQuery();
  const utils = trpc.useUtils();

  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: () => {
      utils.auth.me.invalidate();
      toast.success("已登出");
    },
  });

  if (user) {
    return (
      <>
        {user.role === "admin" && (
          <Link href="/admin/orders">
            <span onClick={onNavigate} className="block py-3 text-sm tracking-[0.1em] font-body text-sf-text border-b border-sf-line hover:text-sf-accent transition-colors">
              後台
            </span>
          </Link>
        )}
        <Link href="/member">
          <span onClick={onNavigate} className="block py-3 text-sm tracking-[0.1em] font-body text-sf-text border-b border-sf-line hover:text-sf-accent transition-colors">
            會員中心（{user.name ?? user.email}）
          </span>
        </Link>
        <button
          onClick={() => {
            onNavigate();
            logoutMutation.mutate();
          }}
          className="w-full text-left py-3 text-sm tracking-[0.1em] font-body text-sf-muted hover:text-sf-accent transition-colors"
        >
          登出
        </button>
      </>
    );
  }

  return (
    <Link href="/login">
      <span onClick={onNavigate} className="block py-3 text-sm tracking-[0.1em] font-body text-sf-text hover:text-sf-accent transition-colors">
        會員登入
      </span>
    </Link>
  );
}
