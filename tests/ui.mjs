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
    if (process.env.OFFLINE) {
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      await page.context().setOffline(true);
      await page.reload();
    }
    await add("Встреча");
    await page.reload();
    await page.locator(".chip").first().waitFor();
    assert.equal(await page.locator(".chip").first().innerText(), "Встреча");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await click("Задачи");
    await add("Звонок");
    await page.locator(".tasks input").check();
    await click("Отменить");
    await page.locator(".tasks input:not(:checked)").waitFor();
    await page.locator(".tasks input").check();
    await click("Заметки");
    await add("Набросок");
    await page.locator(".notes strong").waitFor();
    await page.reload();
    await click("Задачи");
    assert.ok(await page.locator(".tasks input").isChecked());
    await click("Заметки");
    await click("Набросок");
    await click("В архив");
    await click("Сохранить");
    await click("Архив");
    await page.locator(".notes strong").waitFor();
    if (width === 1280) {
      const fresh = await browser.newPage();
      await fresh.goto(page.url());
      await fresh.getByTitle("Настройки").click();
      await fresh.getByText("Резервная копия").click();
      await page.getByTitle("Настройки").click();
      await click("Резервная копия");
      const download = page.waitForEvent("download");
      await click("Скачать JSON");
      const file = await download;
      await fresh.locator("input[type=file]").setInputFiles(await file.path());
      await fresh.getByText("Восстановить записи").click({ timeout: 4000 });
      await fresh.getByText("Данные восстановлены").waitFor({ timeout: 4000 });
      await fresh.reload();
      await fresh.locator(".chip").first().waitFor({ timeout: 4000 });
      assert.equal(await fresh.locator(".chip").first().innerText(), "Встреча");
      await fresh.close();
    }
    console.log(width, "OK");
  }
} finally {
  await browser.close();
}
