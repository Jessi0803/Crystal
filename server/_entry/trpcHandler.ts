// Vercel Serverless Function 的 tRPC 入口。
// 透過 esbuild 打包成 api/trpc/[trpc].js 後，Vercel 只當成一般 JS 部署，
// 不必再走它自己的 TS 編譯與 ESM 解析，徹底避開 directory-import / .js 副檔名問題。
import type { IncomingMessage, ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import express, { type NextFunction } from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../appRouter";
import { createContext } from "../_core/context";
import { logTrpcError } from "../_core/trpc";
import { registerLineOAuthRoutes } from "../lineOAuthRoutes";
import { registerLineWebhookRoutes } from "../lineWebhookRoutes";
import { enforceTrustedOrigin, publicServerError, setSecurityHeaders } from "../_core/httpSecurity";
import { serveSitemap } from "../sitemap";
import { productPageHandler } from "../productPage";

const app = express();
app.use(setSecurityHeaders);
registerLineWebhookRoutes(app);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));

app.get(["/api/trpc/ping", "/ping"], (_req, res) => {
  res.json({ ok: true, at: new Date().toISOString() });
});
app.get(["/sitemap.xml", "/api/trpc/sitemap", "/sitemap"], serveSitemap);
app.get(["/products/:id", "/api/trpc/product-page", "/product-page"], productPageHandler(() =>
  readFile(path.resolve("dist/public/index.html"), "utf8")
));
app.get(["/api/trpc/site-not-found", "/site-not-found"], async (_req, res, next) => {
  try {
    const template = await readFile(path.resolve("dist/public/index.html"), "utf8");
    res.status(404).set("X-Robots-Tag", "noindex").type("html").send(template);
  } catch (error) {
    next(error);
  }
});

// LINE Login：與本地 server 共用路由，且走已部署的 /api/trpc/* function（單一路徑段）
registerLineOAuthRoutes(app);

app.use(enforceTrustedOrigin);
app.use(
  createExpressMiddleware({
    router: appRouter,
    createContext,
    onError: logTrpcError,
  })
);

app.use((req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", path: req.url } });
});

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: NextFunction
  ) => {
    const message = publicServerError(err);
    console.error("[api/trpc] express error:", err);
    if (!res.headersSent) {
      res
        .status(500)
        .json({ error: { code: "TRPC_EXPRESS_ERROR", message } });
    }
  }
);

function writeJson(res: ServerResponse, status: number, body: unknown) {
  if (res.headersSent) return;
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    return (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(
      req,
      res
    );
  } catch (err) {
    const message = publicServerError(err);
    console.error("[api/trpc] handler threw:", err);
    writeJson(res, 500, { error: { code: "HANDLER_THREW", message } });
  }
}
