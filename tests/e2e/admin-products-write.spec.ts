import { expect, test } from "@playwright/test";
import { loginAsAdminByCookie, selectProductImage } from "./helpers";

// 手機版有固定購買列（StickyBuyBar），頁面上會有兩顆「加入購物袋」，
// 所以一律從商品選項區 #product-options 內點。

test.describe.configure({ mode: "serial" });

function uniqueProductName(prefix: string, projectName: string) {
  return `${prefix} ${projectName} ${Date.now()} ${Math.random().toString(36).slice(2, 7)}`;
}

test("admin can create a product and edit its inline stock", async ({ page }, testInfo) => {
  const productName = uniqueProductName("E2E 後台新增商品", testInfo.project.name);

  await loginAsAdminByCookie(page);

  await page.goto("/admin/products");
  await expect(page.locator("body")).toContainText("商品管理");
  await page.getByRole("button", { name: "新增商品", exact: true }).click();

  await selectProductImage(page, "/images/d-design/d001.jpg");
  await expect(page.getByRole("dialog").locator('img[src="/images/d-design/d001.jpg"]')).toBeVisible();
  await page.locator('input[placeholder="例：紫水晶手鍊"]').fill(productName);
  await page.locator('input[placeholder="1200"]').fill("777");
  await page.locator('input[placeholder="紫水晶, 愛情"]').fill("E2E, 後台");
  await page.getByLabel(/初始庫存/).fill("3");
  await page.getByLabel("功效說明", { exact: true }).fill("E2E 後台新增商品測試功效");
  await page.locator("textarea").last().fill("白水晶");
  await page.getByRole("dialog").getByRole("button", { name: "新增商品", exact: true }).click();

  await expect(page.locator("body")).toContainText(productName);

  await page.locator('input[placeholder="搜尋商品名稱或分類"]').fill(productName);
  await expect(page.locator("body")).toContainText(productName);
  await expect(page.locator("body")).toContainText("NT$ 777");

  await page.getByRole("button", { name: `編輯 ${productName} 庫存` }).click();
  await page.locator('input[type="number"]').fill("4");
  await page.getByRole("button", { name: "儲存庫存" }).click();

  await expect(page.getByRole("button", { name: `編輯 ${productName} 庫存` })).toHaveText("4");
});

test("admin can choose which clasp options a product shows", async ({ page }, testInfo) => {
  const productName = uniqueProductName("E2E 扣具選項商品", testInfo.project.name);

  await loginAsAdminByCookie(page);

  await page.goto("/admin/products");
  await expect(page.locator("body")).toContainText("商品管理");
  await page.getByRole("button", { name: "新增商品", exact: true }).click();

  await selectProductImage(page, "/images/d-design/d003.jpg");
  await expect(page.getByRole("dialog").locator('img[src="/images/d-design/d003.jpg"]')).toBeVisible();
  await page.locator('input[placeholder="例：紫水晶手鍊"]').fill(productName);
  await page.locator('input[placeholder="1200"]').fill("888");
  await page.locator('input[placeholder="紫水晶, 愛情"]').fill("E2E, 扣具");
  await page.getByLabel(/初始庫存/).fill("2");
  await page.getByLabel("功效說明", { exact: true }).fill("後台扣具選項測試");
  await page.locator("textarea").last().fill("白水晶");
  await page.getByLabel(/彈力繩/).uncheck();
  await page.getByLabel(/龍蝦扣/).uncheck();
  await page.getByRole("dialog").getByRole("button", { name: "新增商品", exact: true }).click();
  await expect(page.locator("body")).toContainText(productName);

  await page.goto("/products");
  const productLink = page.locator('a[href^="/products/"]').filter({ hasText: productName }).first();
  await expect(productLink).toBeVisible();
  await productLink.click();

  await expect(page.getByRole("heading", { name: productName })).toBeVisible();
  await expect(page.locator("#product-options").getByRole("button", { name: /磁扣/ })).toBeVisible();
  await expect(page.locator("#product-options").getByRole("button", { name: /龍蝦扣/ })).toHaveCount(0);
  await expect(page.locator("#product-options").getByRole("button", { name: /彈力繩/ })).toHaveCount(0);

  await page.locator("#product-options").getByRole("button", { name: /加入購物袋/ }).click();
  const drawer = page.locator("div.fixed").filter({ hasText: "SHOPPING BAG" });
  await expect(drawer).toContainText("磁扣");
  await expect(drawer).toContainText("NT$ 1,088");
});

test("admin can set a product wrist size range shown on storefront", async ({ page }, testInfo) => {
  const productName = uniqueProductName("E2E 手圍範圍商品", testInfo.project.name);

  await loginAsAdminByCookie(page);

  await page.goto("/admin/products");
  await expect(page.locator("body")).toContainText("商品管理");
  await page.getByRole("button", { name: "新增商品", exact: true }).click();

  await selectProductImage(page, "/images/d-design/d001.jpg");
  await expect(page.getByRole("dialog").locator('img[src="/images/d-design/d001.jpg"]')).toBeVisible();
  await page.locator('input[placeholder="例：紫水晶手鍊"]').fill(productName);
  await page.locator('input[placeholder="1200"]').fill("888");
  await page.locator('input[placeholder="紫水晶, 愛情"]').fill("E2E, 手圍");
  await page.getByLabel(/初始庫存/).fill("2");
  await page.getByLabel("功效說明", { exact: true }).fill("後台手圍範圍測試");
  await page.locator("textarea").last().fill("白水晶");
  await page.getByLabel("最小手圍（cm）").fill("14");
  await page.getByLabel("最大手圍（cm）").fill("16");
  await page.getByRole("dialog").getByRole("button", { name: "新增商品", exact: true }).click();
  await expect(page.locator("body")).toContainText(productName);

  await page.goto("/products");
  const productLink = page.locator('a[href^="/products/"]').filter({ hasText: productName }).first();
  await expect(productLink).toBeVisible();
  await productLink.click();

  await expect(page.getByRole("heading", { name: productName })).toBeVisible();
  const wristSelect = page.getByRole("combobox").first();
  await expect(wristSelect).toHaveValue("14");
  await expect(wristSelect.locator("option")).toHaveText(["14 cm", "14.5 cm", "15 cm", "15.5 cm", "16 cm"]);
  await expect(wristSelect.locator('option[value="13.5"]')).toHaveCount(0);
  await expect(wristSelect.locator('option[value="16.5"]')).toHaveCount(0);
});

test("admin can set wrist size price rules used on storefront", async ({ page }, testInfo) => {
  const productName = uniqueProductName("E2E 手圍價格商品", testInfo.project.name);

  await loginAsAdminByCookie(page);

  await page.goto("/admin/products");
  await expect(page.locator("body")).toContainText("商品管理");
  await page.getByRole("button", { name: "新增商品", exact: true }).click();

  await selectProductImage(page, "/images/d-design/d005.jpg");
  await expect(page.getByRole("dialog").locator('img[src="/images/d-design/d005.jpg"]')).toBeVisible();
  await page.locator('input[placeholder="例：紫水晶手鍊"]').fill(productName);
  await page.locator('input[placeholder="1200"]').fill("1580");
  await page.locator('input[placeholder="紫水晶, 愛情"]').fill("E2E, 手圍價格");
  await page.getByLabel(/初始庫存/).fill("2");
  await page.getByLabel("功效說明", { exact: true }).fill("後台手圍價格測試");
  await page.locator("textarea").last().fill("白水晶");

  const dialog = page.getByRole("dialog");
  const save = dialog.getByRole("button", { name: "新增商品", exact: true });
  const addRule = dialog.getByRole("button", { name: "新增價格區間" });
  const start = (index: number) => dialog.getByLabel(`第 ${index} 區間起始手圍`, { exact: true });
  const end = (index: number) => dialog.getByLabel(`第 ${index} 區間結束手圍`, { exact: true });
  const price = (index: number) => dialog.getByLabel(`第 ${index} 區間售價`, { exact: true });
  const remove = (index: number) => dialog.getByRole("button", { name: `刪除第 ${index} 價格區間` });
  const warning = dialog.getByText("請檢查價格區間", { exact: true });

  await expect(start(1)).toHaveValue("13");
  await expect(start(1)).not.toBeEditable();
  await expect(end(1)).toHaveValue("19");
  await expect(end(1)).not.toBeEditable();
  await expect(remove(1)).toBeDisabled();
  await addRule.click();
  await expect(end(1)).toHaveValue("16");
  await expect(start(2)).toHaveValue("16.5");
  await expect(price(1)).toHaveValue("1580");
  await expect(price(2)).toHaveValue("1580");
  await end(1).fill("13.5");
  await expect(start(2)).toHaveValue("14");
  await price(1).fill("1480");
  await addRule.click();
  await expect(end(3)).toHaveValue("19");
  await expect(end(3)).not.toBeEditable();
  await remove(2).click();
  await expect(start(2)).toHaveValue("14");
  await expect(end(2)).toHaveValue("19");
  await addRule.click();

  for (const invalidEnd of ["", "abc", "13.5", "17.2", "19.5"]) {
    await end(2).fill(invalidEnd);
    await expect(end(2)).toHaveAttribute("aria-invalid", "true");
    await expect(warning).toBeVisible();
    await expect(save).toBeDisabled();
  }
  await end(2).fill("17");
  await expect(start(3)).toHaveValue("17.5");

  for (const invalidPrice of ["", "-1", "10.5"]) {
    await price(3).fill(invalidPrice);
    await expect(price(3)).toHaveAttribute("aria-invalid", "true");
    await expect(save).toBeDisabled();
  }
  await price(3).fill("1680");
  await expect(warning).toHaveCount(0);
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.locator("body")).toContainText(productName);

  await page.goto("/products");
  const productLink = page.locator('a[href^="/products/"]').filter({ hasText: productName }).first();
  await expect(productLink).toBeVisible();
  await productLink.click();

  await expect(page.getByRole("heading", { name: productName })).toBeVisible();
  const wristSelect = page.getByRole("combobox").first();
  await expect(page.locator("body")).toContainText("NT$ 1,580");
  await wristSelect.selectOption("13.5");
  await expect(page.locator("body")).toContainText("NT$ 1,480");
  await wristSelect.selectOption("18");
  await expect(page.locator("body")).toContainText("NT$ 1,680");
});

test("admin can set a purchase option image shown on storefront and in cart", async ({ page }, testInfo) => {
  const productName = uniqueProductName("E2E 方案圖片商品", testInfo.project.name);
  const galleryImage = "/images/d-design/d001.jpg";
  const optionImage = "/images/d-design/d003.jpg";

  await loginAsAdminByCookie(page);

  await page.goto("/admin/products");
  await expect(page.locator("body")).toContainText("商品管理");
  await page.getByRole("button", { name: "新增商品", exact: true }).click();

  await selectProductImage(page, galleryImage);
  await expect(page.getByRole("dialog").locator(`img[src="${galleryImage}"]`)).toBeVisible();
  await page.locator('input[placeholder="例：紫水晶手鍊"]').fill(productName);
  await page.locator('input[placeholder="1200"]').fill("990");
  await page.locator('input[placeholder="紫水晶, 愛情"]').fill("E2E, 方案圖片");
  await page.getByLabel(/初始庫存/).fill("5");
  await page.getByLabel("功效說明", { exact: true }).fill("後台方案圖片測試");
  await page.locator("textarea").last().fill("白水晶");

  // 方案一沒有圖片，方案二帶自己的圖片
  const addOption = page.getByTestId("add-purchase-option");
  await addOption.click();
  await page.locator('input[placeholder="男款"]').nth(0).fill("女款");
  await addOption.click();
  await page.locator('input[placeholder="男款"]').nth(1).fill("男款");
  await selectProductImage(page, optionImage, 2);
  await expect(page.getByRole("dialog").locator(`img[src="${optionImage}"]`)).toBeVisible();

  await page.getByRole("dialog").getByRole("button", { name: "新增商品", exact: true }).click();
  await expect(page.locator("body")).toContainText(productName);

  // 重開編輯視窗，確認方案圖片有存下來
  await page.locator('input[placeholder="搜尋商品名稱或分類"]').fill(productName);
  await page.getByRole("button", { name: "編輯", exact: true }).click();
  await expect(page.getByRole("dialog").locator(`img[src="${optionImage}"]`)).toBeVisible();
  await expect(page.getByPlaceholder(/貼上.*圖片網址/)).toHaveCount(0);
  await page.getByRole("button", { name: "取消" }).click();

  await page.goto("/products");
  const productLink = page.locator('a[href^="/products/"]').filter({ hasText: productName }).first();
  await expect(productLink).toBeVisible();
  await productLink.click();

  await expect(page.getByRole("heading", { name: productName })).toBeVisible();
  const mainImage = page.getByAltText(productName, { exact: true });

  // 預設方案沒設圖，顯示商品主圖
  await expect(mainImage).toHaveAttribute("src", galleryImage);

  // 選有圖的方案，主圖換成方案圖
  await page.getByRole("button", { name: /男款/ }).click();
  await expect(mainImage).toHaveAttribute("src", optionImage);

  // 換回沒設圖的方案，主圖回到商品主圖
  await page.getByRole("button", { name: /女款/ }).click();
  await expect(mainImage).toHaveAttribute("src", galleryImage);

  // 購物袋顯示所選方案的圖片
  await page.getByRole("button", { name: /男款/ }).click();
  await page.locator("#product-options").getByRole("button", { name: /加入購物袋/ }).click();
  const drawer = page.locator("div.fixed").filter({ hasText: "SHOPPING BAG" });
  await expect(drawer).toContainText("男款");
  await expect(drawer.locator(`img[src="${optionImage}"]`)).toBeVisible();
});
