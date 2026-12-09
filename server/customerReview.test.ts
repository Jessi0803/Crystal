import { describe, expect, it, vi } from "vitest";
import superjson from "superjson";
import { createReviewFetch } from "../client/src/review/runtime";
import { reviewFixture } from "../client/src/review/fixtures";

const origin = "https://review.example.test";
const rpc = (name: string, input?: unknown) =>
  `${origin}/api/trpc/${name}?input=${encodeURIComponent(JSON.stringify(superjson.serialize(input)))}`;

describe("customer review isolation", () => {
  it("blocks payment, consultation, profile and email mutations without a real request", async () => {
    const network = vi.fn();
    const fetchReview = createReviewFetch(
      origin,
      new URLSearchParams(),
      network
    );
    for (const name of [
      "order.createAndPay",
      "order.getBalancePaymentCheckout",
      "order.submitCustomConsultation",
      "member.updateProfile",
      "member.resendVerification",
    ]) {
      const response = await fetchReview(rpc(name), {
        method: "POST",
        body: "{}",
      });
      expect((await response.json()).error.json.data.code).toBe("FORBIDDEN");
    }
    expect(network).not.toHaveBeenCalled();
  });

  it("never falls back to real endpoints, uploads or third party requests", async () => {
    const network = vi.fn();
    const fetchReview = createReviewFetch(
      origin,
      new URLSearchParams(),
      network
    );
    for (const url of [
      `${origin}/api/upload`,
      `${origin}/api/ecpay/cvs-map`,
      "https://external.example.test/pay",
    ]) {
      await expect(fetchReview(url, { method: "POST" })).rejects.toThrow(
        "示範模式"
      );
    }
    expect(
      (await (await fetchReview(rpc("unknown.query"))).json()).result.data.json
    ).toBeNull();
    expect(network).not.toHaveBeenCalled();
  });

  it("returns only fixtures and preserves the guest state for login screens", async () => {
    const network = vi.fn();
    const loggedIn = createReviewFetch(origin, new URLSearchParams(), network);
    const guest = createReviewFetch(
      origin,
      new URLSearchParams("guest=1"),
      network
    );
    const response = await (
      await loggedIn(rpc("order.getOrder", { merchantTradeNo: "REVIEW-paid" }))
    ).json();
    expect(superjson.deserialize<any>(response.result.data).paymentStatus).toBe(
      "paid"
    );
    expect(
      (await (await guest(rpc("auth.me"))).json()).result.data.json
    ).toBeNull();
    expect(network).not.toHaveBeenCalled();
  });

  it("simulates automatic email verification without sending any request", async () => {
    const network = vi.fn();
    const fetchReview = createReviewFetch(
      origin,
      new URLSearchParams(),
      network
    );
    expect(
      (
        await (
          await fetchReview(rpc("member.verifyEmail"), { method: "POST" })
        ).json()
      ).result.data.json.message
    ).toContain("示範");
    expect(network).not.toHaveBeenCalled();
  });

  it("matches the transfer-entry and email-expiry states to their labels", async () => {
    const transfer = reviewFixture("order.getBalancePayment", { merchantTradeNo: "REVIEW-transfer" });
    const submitted = reviewFixture("order.getBalancePayment", { merchantTradeNo: "REVIEW-atm" });
    expect(transfer.paymentStatus).toBe("transfer_pending");
    expect(transfer.transferLastFive).toBeNull();
    expect(submitted.transferLastFive).toBe("12345");
    const network = vi.fn();
    const response = await createReviewFetch(origin, new URLSearchParams("state=error"), network)(rpc("member.verifyEmail"), { method: "POST" });
    expect((await response.json()).error.json.message).toContain("驗證連結已失效");
    expect(network).not.toHaveBeenCalled();
  });

  it("returns a valid review page including the terminal cursor for product detail", async () => {
    const network = vi.fn();
    const fetchReview = createReviewFetch(origin, new URLSearchParams(), network);
    const result = await (await fetchReview(rpc("reviews.listByProduct", { productId: "d001-moon-secret", cursor: 0 }))).json();
    const page = superjson.deserialize<any>(result.result.data);
    expect(page.items).toHaveLength(2);
    expect(page.nextCursor).toBeNull();
    expect(page.items.every((item: any) => item.verifiedPurchase === false)).toBe(true);
    expect(reviewFixture("reviews.summaryByProduct").count).toBe(page.items.length);
    expect(reviewFixture("reviews.listByProduct", { cursor: 2 })).toEqual({ items: [], nextCursor: null });
    expect(network).not.toHaveBeenCalled();
  });

  it("provides paid custom items for all four actual form gates and fake bank details", () => {
    const order = reviewFixture(
      "order.getOrder",
      { merchantTradeNo: "REVIEW-deposit" },
      "pendant"
    );
    expect(order.paymentStatus).toBe("paid");
    expect(order.isCustomOrder).toBe(true);
    expect(order.items.map((item: any) => item.productId)).toEqual(
      expect.arrayContaining([
        "custom-deposit-product",
        "tarot-crystal-deposit-product",
        "chakra-crystal-deposit-product",
        "numerology-crystal-deposit-product",
      ])
    );
    expect(
      order.items.every(
        (item: any) => item.configurationSnapshot.spec.code === "pendant"
      )
    ).toBe(true);
    expect(order.bankInfo.accountNumber).toBe("000-000000000");
    expect(
      reviewFixture("order.getBalancePayment", {
        merchantTradeNo: "REVIEW-transfer",
      }).paymentStatus
    ).toBe("transfer_pending");
  });
});
