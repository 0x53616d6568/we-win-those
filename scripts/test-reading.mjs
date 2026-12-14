import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ channel: process.env.A11Y_BROWSER || "chrome" });
try {
  const page = await browser.newPage({
    baseURL: process.env.A11Y_URL || "http://localhost:3215",
    viewport: { width: 320, height: 860 }, reducedMotion: "reduce", serviceWorkers: "block",
  });
  page.setDefaultTimeout(15000);
  // Intercept the receipt locally. No contribution or notification reaches the server.
  await page.route("**/api/testimonies", route => route.fulfill({json: {ok: true, trackingCode: "TESTABC123"}}));
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async text => { window.testCode = text; } },
  }));
  const toggle = page.locator(".reading-tools button");
  const errors = [];
  async function checkLayout(label) {
    await page.evaluate(() => document.fonts.ready);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (extra > 1) errors.push([label, extra]);
  }
  await page.goto("/ar");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  for (const locale of ["ar", "fr", "en"]) {
    await page.goto("/" + locale);
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await checkLayout(locale);
    await page.locator(".home-actions a").first().click();
    await expect(page.locator("#q")).toBeVisible();
    await expect(page.locator("#region")).toBeHidden();
    await page.locator("main summary").first().click();
    await expect(page.locator("#region")).toBeVisible();
    await checkLayout(locale + "/filters");
    await page.goto("/" + locale + "/martyrs?q=Imed&sort=name");
    await expect(page.locator("#region")).toBeVisible();
    await expect(page.locator('header a[hreflang="fr"]')).toHaveAttribute("href", "/fr/martyrs?q=Imed&sort=name");
    await page.locator(".reading-tools a").click();
    await expect(page).toHaveURL(new RegExp("/" + locale + "/track$"));
    await checkLayout(locale + "/track");
    await page.goto("/" + locale + "/testify");
    const next = page.locator("form .btn-primary");
    await checkLayout(locale + "/step1");
    await page.locator('input[id$="-hint"]').fill("Demo");
    await next.click();
    await page.locator("textarea").fill("Fictional text for layout only");
    await checkLayout(locale + "/step2");
    await next.click();
    await expect(page.locator('input[autocomplete="name"]')).toBeVisible();
    await checkLayout(locale + "/step3");
    await page.locator('input[autocomplete="name"]').fill("Demo");
    await page.locator('select[id$="-rel"]').selectOption("friend");
    await page.locator('input[id$="-ct"]').fill("demo@example.test");
    await page.locator('form input[type="checkbox"]').first().check();
    await next.click();
    await page.getByRole("button", {name: /نسخ الرمز|Copier le code|Copy code/}).click();
    expect(await page.evaluate(() => window.testCode)).toBe("TESTABC123");
    await checkLayout(locale + "/receipt");
  }
  await toggle.click();
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  expect(errors).toEqual([]);
  console.log("Reading controls, search, tracking, and three testimony steps passed in ar/fr/en.");
} finally {
  await browser.close();
}
