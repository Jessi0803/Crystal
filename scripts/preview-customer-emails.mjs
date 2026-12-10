/** 本機預覽實際郵件模板；打包時以記憶體替身取代 Resend，完全不寄信。 */
import { build } from "esbuild";
import { mkdir, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";

process.env.RESEND_API_KEY = "preview-only-not-a-real-key";
process.env.SITE_URL = "https://example.test";

const result = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
      import { messages } from "resend";
      export { BRAND_LOGO_PATH as logoPath } from "./shared/branding.ts";
      import { sendVerificationEmail, sendPasswordResetEmail, sendOrderConfirmEmail,
        sendOrderShippedEmail, sendCustomFormReminderEmail } from "./server/email.ts";
      const order = { to: "preview@example.test", buyerName: "預覽顧客", merchantTradeNo: "PREVIEW001",
        totalAmount: 1480, shippingMethod: "cvs_711", paymentMethod: "credit", cvsStoreName: "示意門市",
        items: [{ productName: "白水晶手鍊（示意商品）", quantity: 1, unitPrice: 1480, subtotal: 1480 }] };
      await sendVerificationEmail({ to: order.to, name: order.buyerName, verifyUrl: "https://example.test/verify-email?token=preview" });
      await sendPasswordResetEmail({ to: order.to, name: order.buyerName, resetUrl: "https://example.test/reset-password?token=preview" });
      await sendOrderConfirmEmail(order);
      await sendOrderShippedEmail(order);
      const reminder = { to: order.to, buyerName: order.buyerName, merchantTradeNo: order.merchantTradeNo, formUrl: "https://example.test/order/PREVIEW001" };
      await sendCustomFormReminderEmail({ ...reminder, reminderStage: "24h" });
      await sendCustomFormReminderEmail({ ...reminder, reminderStage: "72h" });
      export default messages;
    `,
  },
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
  plugins: [{
    name: "preview-without-delivery",
    setup(builder) {
      builder.onResolve({ filter: /^resend$/ }, () => ({ path: "resend", namespace: "preview" }));
      builder.onLoad({ filter: /.*/, namespace: "preview" }, () => ({
        contents: `export const messages = []; export class Resend {
          emails = { send: async (message) => { messages.push(message); return { data: { id: "preview" } }; } };
        }`,
      }));
    },
  }],
});

const { default: messages, logoPath } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
const names = ["Email 驗證信", "密碼重設信", "訂單確認信", "出貨通知信", "客製資料提醒信", "客製資料再次提醒信"];
const out = path.resolve("artifacts/customer-email-previews");
await mkdir(out, { recursive: true });
await copyFile(path.join("client/public", logoPath.slice(1)), path.join(out, "brand-logo.png"));
// srcdoc 維持不允許 same-origin 的隔離設定，圖片內嵌以免受部署存取保護影響。
await writeFile(path.join("client/src/review", "brandLogo.ts"),
  `// 由 scripts/preview-customer-emails.mjs 依目前品牌 LOGO 產生；只供 review 預覽內嵌。\nexport { default } from ${JSON.stringify(`../../public${logoPath}?inline`)};\n`);
for (const [index, message] of messages.entries()) {
  if ((message.html.match(/alt="椛 LaFleur 能量水晶"/g) ?? []).length !== 1) {
    throw new Error(`${names[index]} 的品牌標頭數量不正確`);
  }
  const html = message.html.replace(`https://example.test${logoPath}`, "./brand-logo.png");
  await writeFile(path.join(out, `${index + 1}.html`), html);
}
await writeFile(path.join(out, "index.html"), `<!doctype html>
<html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>顧客通知信預覽</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#ede8e1;color:#4e3c36;font:14px/1.6 system-ui,sans-serif}
header{padding:20px 24px;background:#fff;border-bottom:1px solid #ddd5cb}h1{font-size:18px;font-weight:400;margin:0 0 6px}p{margin:0;color:#786b60}
nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}a,button{font:inherit;color:inherit;background:#faf8f5;border:1px solid #ddd5cb;padding:7px 12px;text-decoration:none;cursor:pointer}a[aria-current]{background:#4e3c36;color:white}
main{padding:24px;overflow:auto}iframe{display:block;margin:auto;border:0;width:100%;max-width:760px;height:1100px;background:#fff}button{margin-top:12px}
</style>
<header><h1>顧客通知信預覽</h1><p>使用實際郵件模板與示意資料產生，未寄出任何信件。五類信件，另附第二次提醒版本。</p>
<nav>${names.map((name, i) => `<a href="${i + 1}.html" target="mail"${i === 0 ? ' aria-current="page"' : ""}>${name}</a>`).join("")}</nav>
<button id="width">切換為窄螢幕檢視</button></header>
<main><iframe title="通知信預覽" name="mail" src="1.html"></iframe></main>
<script>
document.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',()=>{document.querySelectorAll('nav a').forEach(b=>b.removeAttribute('aria-current'));a.setAttribute('aria-current','page')}));
let narrow=false;document.querySelector('#width').onclick=()=>{narrow=!narrow;document.querySelector('iframe').style.maxWidth=narrow?'390px':'760px';document.querySelector('#width').textContent=narrow?'切換為桌面檢視':'切換為窄螢幕檢視'};
</script></html>`);
console.log(`已產生 ${messages.length} 封預覽（無寄送）：${out}/index.html`);
