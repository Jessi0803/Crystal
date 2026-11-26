import { useEffect, type RefObject } from "react";

/** 首頁進入視窗後只顯示一次；非同步商品載入也會註冊。 */
export function useHomeMotion(rootRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop = () => {};
    const configure = () => {
      stop();
      if (preference.matches) return;

      const registered = new WeakSet<HTMLElement>();
      const observer = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("home-motion-visible");
            observer.unobserve(entry.target);
          });
        },
        { threshold: 0.06 }
      );

      const register = () => {
        root
          .querySelectorAll<HTMLElement>("img, h1, h2, h3, p, blockquote")
          .forEach(element => {
            // 商品名稱、價格不逐字浮現，維持瀏覽商品的穩定性。
            if (
              registered.has(element) ||
              element.closest(".course-editorial") ||
              (element.tagName !== "IMG" &&
                element.closest(".editorial-product"))
            )
              return;
            registered.add(element);
            element.dataset.homeMotion =
              element.tagName === "IMG" ? "image" : "text";
            observer.observe(element);
          });
      };
      register();
      const mutations = new MutationObserver(register);
      mutations.observe(root, { childList: true, subtree: true });
      stop = () => {
        observer.disconnect();
        mutations.disconnect();
        root
          .querySelectorAll<HTMLElement>("[data-home-motion]")
          .forEach(element => {
            delete element.dataset.homeMotion;
            element.classList.remove("home-motion-visible");
          });
      };
    };
    configure();
    preference.addEventListener("change", configure);
    return () => {
      preference.removeEventListener("change", configure);
      stop();
    };
  }, [rootRef]);
}
