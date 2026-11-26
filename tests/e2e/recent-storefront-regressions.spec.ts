import { expect, test } from "@playwright/test";

const customProductPaths = [
  "/products/custom-deposit-product",
  "/products/tarot-crystal-deposit-product",
  "/products/chakra-crystal-deposit-product",
  "/products/numerology-crystal-deposit-product",
] as const;

test("custom service plans and product details use the updated bracelet price notation", async ({ page }) => {
  await page.goto("/custom");
  await expect(page.getByText("手鍊價格：NT$2,500 ± NT$500")).toHaveCount(4);

  for (const path of customProductPaths) {
    await page.goto(path);
    await expect(page.locator("body")).toContainText("NT$2,500 ± NT$500");
    await expect(page.locator("body")).not.toContainText("NT$1,500 ± NT$300");
    await expect(page.locator("body")).not.toContainText("NT$1,200 ~ 1,800");
  }
});

test("home hero uses a single editorial cover and links to product paths", async ({ page }) => {
  await page.goto("/");
  const hero = page.getByRole("region", { name: "找到屬於你的能量水晶" });
  await expect(hero.getByRole("img")).toHaveCount(1);
  await expect(hero.getByRole("img")).toHaveAttribute("src", "/images/editorial/cover.jpg");
  await expect(hero.getByRole("link", { name: /每月限量/ })).toHaveAttribute("href", "/products?category=monthly");
  await expect(hero.getByRole("link", { name: /客製款/ })).toHaveAttribute("href", "/custom");
  await hero.getByRole("link", { name: "探索水晶飾品" }).click();
  await expect(page).toHaveURL(/\/products$/);
});

test("registration links open the service terms and privacy policy", async ({ page }) => {
  await page.goto("/register");

  await page.getByRole("link", { name: "服務條款", exact: true }).click();
  await expect(page).toHaveURL(/\/terms$/);
  await expect(page.getByRole("heading", { name: "服務條款", level: 1 })).toBeVisible();

  await page.goto("/register");
  await page.getByRole("link", { name: "隱私政策", exact: true }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { name: "隱私政策", level: 1 })).toBeVisible();
});
