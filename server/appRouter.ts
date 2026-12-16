import { promotionRouter } from "./routers/promotions";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { orderRouter } from "./routers/order";
import { chatbotRouter } from "./routers/chatbot";
import { inventoryRouter } from "./routers/inventory";
import { memberRouter } from "./routers/member";
import { productRouter } from "./routers/products";
import { reviewRouter } from "./routers/reviews";
import { adminMembersRouter } from "./routers/adminMembers";
import { siteSettingsRouter } from "./routers/siteSettings";
import { auditRouter } from "./routers/audit";
import { couponRouter } from "./routers/coupons";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(({ ctx }) => {
      ctx.res.setHeader?.("Cache-Control", "private, no-store");
      const user = ctx.user;
      if (!user) return null;
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        role: user.role,
        lineConnected: user.openId.startsWith("line:"),
        birthYear: user.birthYear,
        birthMonth: user.birthMonth,
        birthDay: user.birthDay,
      };
    }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),
  order: orderRouter,
  chatbot: chatbotRouter,
  inventory: inventoryRouter,
  member: memberRouter,
  product: productRouter,
  reviews: reviewRouter,
  adminMembers: adminMembersRouter,
  siteSettings: siteSettingsRouter,
  audit: auditRouter,
  coupons: couponRouter,
  promotions: promotionRouter,
});

export type AppRouter = typeof appRouter;
