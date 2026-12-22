import type { RequestHandler } from "express";

export function notFoundPageHandler(loadTemplate: () => Promise<string>): RequestHandler {
  return async (req, res, next) => {
    try {
      const template = await loadTemplate();
      // 與商品示範頁相同：僅本機／Preview 的示範頁允許確認總覽同站內嵌。
      if (req.query.review === "demo" &&
          (process.env.NODE_ENV === "development" || process.env.VERCEL_ENV === "preview")) {
        res.set("X-Frame-Options", "SAMEORIGIN");
        res.set("Content-Security-Policy", "frame-ancestors 'self'");
      }
      res.status(404).set("X-Robots-Tag", "noindex").type("html").send(template);
    } catch (error) {
      next(error);
    }
  };
}
