import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import { createServer as createViteServer } from "vite";
import viteConfig from "../../vite.config";
import { productPageHandler } from "../productPage";
import { isSiteRoute } from "@shared/siteRoutes";
import { getLandingPage } from "@shared/landingSeo";

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    server: serverOptions,
    appType: "custom",
  });

  async function loadPage(url: string) {
    const clientTemplate = path.resolve(import.meta.dirname, "../..", "client", "index.html");
    // Reload the template for each development request so HTML edits appear immediately.
    const template = (await fs.promises.readFile(clientTemplate, "utf-8")).replace(
      `src="/src/main.tsx"`,
      `src="/src/main.tsx?v=${nanoid()}"`
    );
    return vite.transformIndexHtml(url, template);
  }

  app.use(vite.middlewares);
  app.get("/products/:id", productPageHandler(req => loadPage(req.originalUrl)));
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const page = await loadPage(url);
      const pathname = new URL(url, "http://localhost").pathname;
      res.status(isSiteRoute(pathname) || pathname === "/__review" ? 200 : 404).type("html").send(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const distPath =
    process.env.NODE_ENV === "development"
      ? path.resolve(import.meta.dirname, "../..", "dist", "public")
      : path.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }

  app.use(express.static(distPath, { redirect: false }));
  app.get("/products/:id", productPageHandler(() => fs.promises.readFile(path.join(distPath, "index.html"), "utf8")));

  app.get("*", (req, res) => {
    const url = new URL(req.originalUrl, "http://localhost");
    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    const exists = isSiteRoute(pathname) || (pathname === "/__review" && process.env.VERCEL_ENV === "preview");
    if (!exists) {
      res.status(404).set("X-Robots-Tag", "noindex").sendFile(path.resolve(distPath, "index.html"));
      return;
    }
    const landing = getLandingPage(pathname, url.search);
    const file = landing?.file ?? (pathname.startsWith("/journal") ? `.${pathname}/index.html` : "index.html");
    res.sendFile(path.resolve(distPath, file));
  });
}
