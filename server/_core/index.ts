import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import path from "node:path";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerLineOAuthRoutes } from "../lineOAuthRoutes";
import { registerLineWebhookRoutes } from "../lineWebhookRoutes";
import { appRouter } from "../appRouter";
import { createContext } from "./context";
import { logTrpcError } from "./trpc";
import { serveStatic, setupVite } from "./vite";
import { registerECPayRoutes } from "../ecpayRoutes";
import { enforceTrustedOrigin, setSecurityHeaders } from "./httpSecurity";
import { serveSitemap } from "../sitemap";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  app.use(setSecurityHeaders);
  app.get("/custom/form-c", (_req, res, next) => {
    res.set("X-Robots-Tag", "noindex");
    next();
  });
  app.get("/sitemap.xml", serveSitemap);
  const server = createServer(app);
  const uploadDir = process.env.LOCAL_STORAGE_DIR
    ? path.resolve(process.env.LOCAL_STORAGE_DIR)
    : path.resolve(process.cwd(), "uploads");
  app.use("/uploads", express.static(uploadDir));
  registerLineWebhookRoutes(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ limit: "10mb", extended: true }));
  // OAuth callback under /api/oauth/callback
  registerOAuthRoutes(app);
  registerLineOAuthRoutes(app);
  // 綠界 ECPay Webhook 通知接收
  registerECPayRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    enforceTrustedOrigin,
    createExpressMiddleware({
      router: appRouter,
      createContext,
      onError: logTrpcError,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
