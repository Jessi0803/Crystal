import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Request } from "express";
import { decodeJwt } from "jose";
import { COOKIE_NAME } from "@shared/const";
import { sdk } from "./sdk";
import { ENV } from "./env";
import * as db from "../db";
import type { User } from "../../drizzle/schema";

vi.mock("../db", () => ({
  getUserByOpenId: vi.fn(),
  upsertUser: vi.fn(),
}));

const member = { id: 1, openId: "test-session", role: "user", sessionVersion: 0 } as User;
const originalSecret = ENV.cookieSecret;
const requestFor = (token: string) => ({ headers: { cookie: `${COOKIE_NAME}=${token}` } }) as Request;

describe("session authorization", () => {
  beforeEach(() => {
    ENV.cookieSecret = "test-only-session-secret-for-the-sdk";
    vi.mocked(db.getUserByOpenId).mockResolvedValue(member);
  });

  afterEach(() => {
    ENV.cookieSecret = originalSecret;
    vi.clearAllMocks();
  });

  it("rejects old sessions after a password reset and accepts a new login", async () => {
    const originalToken = await sdk.createSessionToken(member);
    await expect(sdk.authenticateRequest(requestFor(originalToken))).resolves.toEqual(member);

    const updatedMember = { ...member, sessionVersion: 1 };
    vi.mocked(db.getUserByOpenId).mockResolvedValue(updatedMember);
    await expect(sdk.authenticateRequest(requestFor(originalToken))).rejects.toThrow("Session expired");

    const newToken = await sdk.createSessionToken(updatedMember);
    await expect(sdk.authenticateRequest(requestFor(newToken))).resolves.toEqual(updatedMember);
  });

  it("requires an admin login and gives it an eight-hour lifetime", async () => {
    const ordinaryToken = await sdk.createSessionToken(member);
    const admin = { ...member, role: "admin" } as const;
    vi.mocked(db.getUserByOpenId).mockResolvedValue(admin);
    await expect(sdk.authenticateRequest(requestFor(ordinaryToken))).rejects.toThrow("Session expired");

    const adminToken = await sdk.createSessionToken(admin);
    const jwt = decodeJwt(adminToken);
    expect(jwt.exp! - Math.floor(Date.now() / 1000)).toBeLessThanOrEqual(8 * 60 * 60);
    expect(jwt.exp! - Math.floor(Date.now() / 1000)).toBeGreaterThan(7 * 60 * 60);
    await expect(sdk.authenticateRequest(requestFor(adminToken))).resolves.toEqual(admin);
  });
});
