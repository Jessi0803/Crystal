/** 線上付款成功，或轉帳資料已送出待核對，即可填寫訂製需求。 */
export function canFillCustomForm(paymentStatus: string | null | undefined) {
  return paymentStatus === "paid" || paymentStatus === "confirmed" || paymentStatus === "transfer_pending";
}
