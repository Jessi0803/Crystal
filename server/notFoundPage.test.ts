import { afterEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { notFoundPageHandler } from "./notFoundPage";

afterEach(() => vi.unstubAllEnvs());

describe("404 HTML preview embedding", () => {
  it.each([
    ["preview", "production", "demo", true],
    ["production", "development", "demo", true],
    ["preview", "production", undefined, false],
    ["production", "production", "demo", false],
  ])("limits embedding to demo pages in %s / %s", async (vercelEnv, nodeEnv, review, allowed) => {
    vi.stubEnv("VERCEL_ENV", vercelEnv);
    vi.stubEnv("NODE_ENV", nodeEnv);
    const res = { status: vi.fn().mockReturnThis(), set: vi.fn().mockReturnThis(), type: vi.fn().mockReturnThis(), send: vi.fn() };
    const next = vi.fn();
    await notFoundPageHandler(async () => "<html>404</html>")({ query: { review } } as unknown as Request, res as unknown as Response, next);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.set).toHaveBeenCalledWith("X-Robots-Tag", "noindex");
    expect(res.send).toHaveBeenCalledWith("<html>404</html>");
    expect(next).not.toHaveBeenCalled();
    if (allowed) {
      expect(res.set).toHaveBeenCalledWith("X-Frame-Options", "SAMEORIGIN");
      expect(res.set).toHaveBeenCalledWith("Content-Security-Policy", "frame-ancestors 'self'");
    } else {
      expect(res.set).not.toHaveBeenCalledWith("X-Frame-Options", expect.anything());
      expect(res.set).not.toHaveBeenCalledWith("Content-Security-Policy", expect.anything());
    }
  });

  it("passes template loading errors to the error handler", async () => {
    const error = new Error("Missing template");
    const next = vi.fn();
    await notFoundPageHandler(async () => { throw error; })({} as Request, {} as Response, next);
    expect(next).toHaveBeenCalledWith(error);
  });
});
