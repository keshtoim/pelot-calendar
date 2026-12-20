import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  for (const width of [1280, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(4000);
    page.on("pageerror", console.error);
    await page.goto(process.env.URL || "http://localhost:5173/");
    const click = (text) =>
      page.getByText(text, { exact: true }).first().click();
    const add = async (name) => {
      await page.locator("header .primary").click();
      await page.getByPlaceholder("Название").fill(name);
      await click("Сохранить");
      await page.locator("form").waitFor({ state: "hidden" });
    };
    await add("Встреча");
    await page.reload();
    await page.locator(".chip").first().waitFor();
    assert.equal(await page.locator(".chip").first().innerText(), "Встреча");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log(width, "OK");
  }
} finally {
  await browser.close();
}
