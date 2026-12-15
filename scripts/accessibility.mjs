import { chromium, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

const baseURL = process.env.A11Y_URL || "http://127.0.0.1:3210";
const browser = await chromium.launch({ channel: process.env.A11Y_BROWSER || "chrome" });
const issues = new Map();
try {
  const context = await browser.newContext({ baseURL, reducedMotion: "reduce", serviceWorkers: "block" });
  const page = await context.newPage();
  const routes = process.argv.slice(2);
  if (!routes.length) routes.push("/ar", "/fr", "/en/martyrs", "/ar/map", "/fr/testify", "/ar/track", "/en/gallery", "/admin/login",
    "/en", "/fr/map", "/ar/testify", "/en/testify", "/fr/track", "/ar/martyrs", "/fr/stats",
    "/ar/timeline", "/en/walk", "/ar/candle", "/fr/monuments", "/fr/gallery", "/en/ask",
    "/ar/privacy", "/fr/developers", "/en/contribute", "/ar/family", "/ar/m/ATH-0001", "/en/m/ATH-0002");
  for (const route of routes) {
    await page.setViewportSize({ width: 1280, height: 850 });
    const response = await page.goto(route, { waitUntil: "load", timeout: 45000 });
    if (!response.ok()) throw Error(route + " HTTP " + response.status());
    await page.locator("h1").first().waitFor();
    if (!route.startsWith("/admin")) {
      await page.keyboard.press("Tab");
      await expect(page.locator(".skip-link")).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.locator("main")).toBeFocused();
    }
    for (const width of [1280, 1024, 320]) {
      await page.setViewportSize({ width, height: 850 });
      await page.evaluate(async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await document.fonts.ready;
      });
      if (!route.startsWith("/admin")) {
        const menus = page.locator("header summary:visible");
        const clipped = await page.locator("header a:visible, header summary:visible").evaluateAll(nodes =>
          nodes.filter(el => el.getBoundingClientRect().left < -1 || el.getBoundingClientRect().right > innerWidth + 1).map(el => [el.textContent, el.getBoundingClientRect().left, el.getBoundingClientRect().right]));
        if (clipped.length) issues.set(route + " header clipping " + width, clipped);
        for (const menu of await menus.all()) { // every menu: navigation groups, language, small-screen menu
          await expect(menu).toBeInViewport({ ratio: 0.98 });
          await menu.focus();
          await page.keyboard.press("Enter");
          await page.keyboard.press("Tab");
          await page.keyboard.press("Escape");
          await expect(menu).toBeFocused({ timeout: 1500 });
          await expect(page.locator("header details[open]")).toHaveCount(0);
        }
        await expect(page.locator("html")).toHaveAttribute("dir", route.startsWith("/ar") ? "rtl" : "ltr");
      }
      if (width === 1024) continue;
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (overflow > 1) issues.set(route + " overflow " + width, overflow);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      for (const v of results.violations) {
        const k = route + " " + v.id;
        if (!issues.has(k)) issues.set(k, [width, v.nodes.length, v.nodes[0].target, v.nodes[0].failureSummary.slice(0, 175)]);
      }
    }
    if (route.endsWith("/testify")) {
      const next = page.locator("form button.btn-primary");
      const hint = page.locator('input[id$="-hint"]');
      await next.click();
      await expect(hint).toBeFocused();
      await hint.fill("Demo");
      await next.click();
      await expect(page.locator("form h2")).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(page.locator('input[name="kind"]:checked')).toBeFocused();
      await next.click();
      const body = page.locator("form textarea");
      await expect(body).toBeFocused();
      await body.fill("Fictional test only");
      await next.click();
      await expect(page.locator("form h2")).toBeFocused();
      await next.click();
      await expect(page.locator('input[autocomplete="name"]')).toBeFocused();
      const last = await new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
      for (const v of last.violations) issues.set(route + " consent " + v.id, v.nodes[0].target);
    }
    console.log(route, "checked");
  }
} finally {
  await browser.close();
  for (const [key, value] of issues) console.log(key, JSON.stringify(value));
  if (issues.size) process.exitCode = 1;
}
