/**
 * 會員系統 Router（Email 登入）
 * - register: 註冊（email + 密碼 + 姓名）
 * - login: 登入
 * - logout: 登出
 * - me: 取得目前登入會員資訊
 * - forgotPassword: 申請重設密碼（回傳 token，實際發信由前端提示）
 * - resetPassword: 使用 token 重設密碼
 * - updateProfile: 更新會員資料（姓名、生日；生日只能填寫一次）
 * - myOrders: 查詢自己的訂單
 */
import { TRPCError } from "@trpc/server";
import * as bcrypt from "bcryptjs";
import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions, sessionLifetime } from "../_core/cookies";
import { protectedProcedure, rateLimitedProtectedProcedure, rateLimitedPublicProcedure, router } from "../_core/trpc";
import { isOrderOwnedByMember, resolveMemberIdentity } from "../memberOrderAccess";
import { sdk } from "../_core/sdk";
import * as crypto from "crypto";
import * as db from "../db";
import { getOrdersForMember, toCustomerFacingOrder } from "../orderDb";
import { birthdayFromUser, validateBirthday } from "@shared/birthday";
import { sendPasswordResetEmail, sendVerificationEmail } from "../email";

const SALT_ROUNDS = 10;

const BIRTHDAY_LOCKED_MESSAGE = "生日已填寫，如需修改請聯絡客服";

export const birthdaySchema = z
  .object({
    year: z.number().int().nullable(),
    month: z.number().int(),
    day: z.number().int(),
  })
  .superRefine((birthday, ctx) => {
    const error = validateBirthday(birthday);
    if (error) ctx.addIssue({ code: "custom", message: error });
  });

function trustedSiteOrigin() {
  return process.env.SITE_URL?.trim().replace(/\/$/, "") || "https://goodaytarot.com";
}

// 密碼規則：至少 8 字元
const passwordSchema = z.string().min(8, "密碼至少需要 8 個字元");

export const memberRouter = router({
  /** 註冊 */
  register: rateLimitedPublicProcedure({ scope: "member-auth", limit: 20, windowMs: 15 * 60_000 })
    .input(
      z.object({
        email: z.string().email("請輸入有效的 Email"),
        password: passwordSchema,
        name: z.string().min(1, "請輸入姓名").max(50),
        origin: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // 檢查 Email 是否已被使用
      const existing = await db.getUserByEmail(input.email);
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "此 Email 已被註冊，請直接登入或使用忘記密碼",
        });
      }

      const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
      const user = await db.createEmailUser({
        email: input.email,
        passwordHash,
        name: input.name,
      });

      if (!user) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "註冊失敗，請稍後再試" });
      }

      // 自動登入：建立 session cookie
      const token = await sdk.createSessionToken(user);
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(COOKIE_NAME, token, cookieOptions);

      // 發送驗證信（必須 await，否則 Vercel Serverless 會在 response 結束後凍結 function）
      const verifyToken = crypto.randomBytes(32).toString("hex");
      const verifyExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 小時
      await db.setVerifyToken(input.email, verifyToken, verifyExpiresAt);
      const siteOrigin = trustedSiteOrigin();
      const verifyUrl = `${siteOrigin}/verify-email?token=${verifyToken}`;
      let verificationEmailSent = false;
      try {
        await sendVerificationEmail({
          to: input.email,
          name: input.name,
          verifyUrl,
        });
        verificationEmailSent = true;
      } catch (err) {
        console.error("[Email] 驗證信發送失敗:", err);
      }

      return {
        success: true,
        verificationEmailSent,
        user: { id: user.id, name: user.name, email: user.email },
      };
    }),

  /** 登入 */
  login: rateLimitedPublicProcedure({ scope: "member-auth", limit: 20, windowMs: 15 * 60_000 })
    .input(
      z.object({
        email: z.string().email("請輸入有效的 Email"),
        password: z.string().min(1, "請輸入密碼"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      let user = await db.getUserByEmail(input.email);

      if (!user || !user.passwordHash) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Email 或密碼錯誤",
        });
      }

      const valid = await bcrypt.compare(input.password, user.passwordHash);
      if (!valid) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Email 或密碼錯誤",
        });
      }

      // 既有帳號若符合 admin 名單，登入時自動補齊 admin 權限。
      if (db.shouldGrantAdminRole(user.openId, user.email, user.emailVerified === true) && user.role !== "admin") {
        const db2 = await db.getDb();
        if (db2) {
          const { users } = await import("../../drizzle/schema");
          const { eq } = await import("drizzle-orm");
          await db2.update(users).set({ role: "admin" }).where(eq(users.id, user.id));
          user = { ...user, role: "admin" };
        }
      }

      // 建立 session cookie
      const token = await sdk.createSessionToken(user);
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(COOKIE_NAME, token, user.role === "admin" ? { ...cookieOptions, maxAge: sessionLifetime(user) } : cookieOptions);

      return { success: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
    }),

  /** 驗證 Email */
  verifyEmail: rateLimitedPublicProcedure({ scope: "member-verify", limit: 20, windowMs: 15 * 60_000 })
    .input(z.object({ token: z.string().min(1) }))
    .mutation(async ({ input }) => {
      const user = await db.getUserByVerifyToken(input.token);
      if (!user) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "驗證連結已失效或不存在，請重新發送驗證信",
        });
      }
      await db.markEmailVerified(user.id);
      return { success: true, message: "Email 已驗證成功" };
    }),

  /** 重新發送驗證信 */
  resendVerification: rateLimitedProtectedProcedure({ scope: "member-verification-email", limit: 5, windowMs: 60 * 60_000 })
    .input(z.object({ origin: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      if (!ctx.user.email) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "無法取得 Email" });
      }
      const user = await db.getUserByEmail(ctx.user.email);
      if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "帳號不存在" });
      if (user.emailVerified) {
        return { success: true, message: "Email 已經驗證過" };
      }
      const verifyToken = crypto.randomBytes(32).toString("hex");
      const verifyExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await db.setVerifyToken(ctx.user.email, verifyToken, verifyExpiresAt);
      const siteOrigin = trustedSiteOrigin();
      const verifyUrl = `${siteOrigin}/verify-email?token=${verifyToken}`;
      await sendVerificationEmail({
        to: ctx.user.email,
        name: ctx.user.name ?? ctx.user.email,
        verifyUrl,
      });
      return { success: true, message: "驗證信已重新發送" };
    }),

  /** 申請重設密碼 */
  forgotPassword: rateLimitedPublicProcedure({ scope: "member-password", limit: 5, windowMs: 60 * 60_000 })
    .input(z.object({
      email: z.string().email(),
      origin: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const user = await db.getUserByEmail(input.email);

      // 不論 email 是否存在都回傳成功，避免洩漏帳號資訊
      if (!user || !user.passwordHash) {
        return { success: true, message: "若此 Email 已註冊，重設連結已發送" };
      }

      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 小時後過期
      await db.setResetToken(input.email, token, expiresAt);

      const siteOrigin = trustedSiteOrigin();
      const resetUrl = `${siteOrigin}/reset-password?token=${token}`;

      // 必須 await，Vercel Serverless 會在 response 結束後凍結 function
      try {
        await sendPasswordResetEmail({
          to: input.email,
          name: user.name ?? input.email,
          resetUrl,
        });
      } catch (err) {
        console.error("[Email] 忘記密碼信發送失敗:", err);
      }

      return {
        success: true,
        message: "若此 Email 已註冊，重設連結已發送",
      };
    }),

  /** 使用 token 重設密碼 */
  resetPassword: rateLimitedPublicProcedure({ scope: "member-password", limit: 10, windowMs: 60 * 60_000 })
    .input(
      z.object({
        token: z.string().min(1),
        newPassword: passwordSchema,
      })
    )
    .mutation(async ({ input }) => {
      const user = await db.getUserByResetToken(input.token);
      if (!user) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "重設連結已失效或不存在，請重新申請",
        });
      }

      const passwordHash = await bcrypt.hash(input.newPassword, SALT_ROUNDS);
      if (!await db.updatePasswordAndClearToken(user.id, input.token, passwordHash)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "重設連結已失效或不存在，請重新申請" });
      }

      return { success: true, message: "密碼已重設，請重新登入" };
    }),

  /** 更新會員資料：姓名可隨時修改；生日只能填寫一次，之後需由客服（管理員）修改 */
  updateProfile: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(50),
        birthday: birthdaySchema.optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db2 = await db.getDb();
      if (!db2) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const { users } = await import("../../drizzle/schema");
      const { and, eq, isNull } = await import("drizzle-orm");

      if (input.birthday) {
        const current = birthdayFromUser(ctx.user);
        const same =
          current &&
          current.year === input.birthday.year &&
          current.month === input.birthday.month &&
          current.day === input.birthday.day;
        if (current && !same) {
          throw new TRPCError({ code: "FORBIDDEN", message: BIRTHDAY_LOCKED_MESSAGE });
        }
        if (!current) {
          // 條件式更新：同時送出的請求只有第一個能寫入生日
          const result = await db2
            .update(users)
            .set({
              name: input.name,
              birthYear: input.birthday.year,
              birthMonth: input.birthday.month,
              birthDay: input.birthday.day,
            })
            .where(and(eq(users.id, ctx.user.id), isNull(users.birthMonth)));
          const affected = (Array.isArray(result) ? result[0] : result) as { affectedRows?: number };
          if (!affected?.affectedRows) {
            throw new TRPCError({ code: "FORBIDDEN", message: BIRTHDAY_LOCKED_MESSAGE });
          }
          return { success: true };
        }
      }

      await db2.update(users).set({ name: input.name }).where(eq(users.id, ctx.user.id));
      return { success: true };
    }),

  /** 查詢自己的訂單 */
  myOrders: protectedProcedure.query(async ({ ctx }) => {
    // 未驗證的 Email 不可用來比對訪客訂單，避免冒用他人 Email 註冊後看到對方訂單；
    // 規則與顧客評價資格共用 memberOrderAccess
    const identity = await resolveMemberIdentity(ctx.user);
    const memberOrders = await getOrdersForMember({
      userId: identity.userId,
      email: identity.verifiedEmail,
    });
    return memberOrders.map(order => ({
      ...toCustomerFacingOrder(order),
      canResumePayment:
        isOrderOwnedByMember(order, identity) &&
        order.orderStatus === "pending_payment" && order.paymentStatus === "pending" &&
        (order.paymentMethod === "credit" || (order.paymentMethod === "paypal" && Boolean(order.paypalOrderId))),
    }));
  }),
});
