import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  for (const width of [1428, 360]) {
    const page = await browser.newPage({
      viewport: { width, height: 810 },
      colorScheme: width === 360 ? "dark" : "light",
    });
    page.setDefaultTimeout(5000);
    const by = (t) => page.getByTitle(t, { exact: true }),
      click = (t) => by(t).click(),
      at = (s) => page.locator(s),
      dialog = at(".calendarMenu dialog"),
      name = dialog.locator("input");
    const menu = async () => {
      if (width < 1200) await click("Меню");
    };
    const shot = async (key) => {
      if (process.env.SHOTS)
        await page.screenshot({
          path: `${process.env.SHOTS}/${key}${width}.png`,
        });
    };
    await page.goto(process.env.URL);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.context().setOffline(true);
    await page.reload();
    await menu();
    await click("Создать календарь");
    await name.fill("Работа");
    await click("Океан");
    await shot("palette");
    await dialog.locator(".primary").click();
    await click("Настроить: Работа");
    await name.fill("Проекты");
    await dialog.locator(".primary").click();
    await click("Настроить: Проекты");
    await dialog.getByText("Только этот календарь").click();
    assert.equal(await at(".layer input:checked").count(), 1);
    await page.reload();
    await menu();
    await by("Настроить: Проекты").waitFor();
    assert.equal(await at(".layer input:checked").count(), 1);
    await at(".calendarMenu").getByText("Показать все").click();
    assert.equal(await at(".layer input:checked").count(), 4);
    await click("Настроить: Личный");
    assert.equal(await by("Удалить календарь").count(), 0);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await click("Настроить: Проекты");
    await click("Удалить календарь");
    await at("body>dialog .primary").click();
    await by("Настроить: Проекты").waitFor({ state: "detached" });
    console.log("Календари", width, "OK");
  }
} finally {
  await browser.close();
}
