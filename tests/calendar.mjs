import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
try {
  for (const width of [1428, 360, 320]) {
    const page = await b.newPage({
      viewport: { width, height: 713 },
      colorScheme: width === 360 ? "dark" : "light",
    });
    page.setDefaultTimeout(4000);
    await page.clock.setFixedTime(new Date(2026, 11, 20, 19, 30));
    await page.goto(process.env.URL || "http://localhost:5173/");
    const at = (s) => page.locator(s),
      click = (t) => page.getByTitle(t, { exact: true }).first().click(),
      shot = async (name) => {
        if (process.env.SHOTS)
          await page.screenshot({
            path: process.env.SHOTS + "/" + name + width + ".png",
          });
      };
    if (process.env.OFFLINE) {
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      await page.context().setOffline(true);
      await page.reload();
    }
    await click("Настройки");
    await page.getByLabel("Начало недели").selectOption("sun");
    await page.getByLabel("Тема").selectOption("dark");
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
    await page.getByLabel("Тема").selectOption("system");
    await page.getByText("Готово").click();
    await at("header .primary").click();
    await at("form input[placeholder=Название]").fill("Планирование");
    await at("form input[type=time]").fill("17:00");
    await page.getByText("Сохранить").click();
    await at(".slot.event").waitFor();
    await at(".slot.event").click();
    await at("[aria-label=Просмотр]").waitFor();
    await click("Редактировать");
    await page.getByLabel("Длительность", { exact: true }).fill("90");
    await shot("editor");
    await page.getByText("Сохранить").click();
    await at("form").waitFor({ state: "hidden" });
    assert.match(await at(".slot.event").innerText(), /18:30/);
    await page.getByText("Отменить").click();
    await at(".slot.event").filter({ hasText: "18:00" }).waitFor();
    await click("Задачи");
    await at("header .primary").click();
    await at("form input[placeholder=Название]").fill("Забрать заказ");
    await at("form input[type=date]").fill("2026-12-21");
    await page.getByText("Сохранить").click();
    await at("form").waitFor({ state: "hidden" });
    await shot("tasks");
    await at(".quick").click();
    const input = page.getByLabel("Текст задачи");
    await input.fill("Тест");
    await input.press("Enter");
    await page.getByText("Тест", { exact: true }).click();
    await input.fill("Изменено");
    await input.press("Enter");
    await page.getByText("Изменено").waitFor();
    await at(".taskRow").last().getByTitle("Пометить").click();
    if (width > 900) {
      await page.getByText("Помеченные").click();
      assert.equal(await at(".taskRow").count(), 1);
      await page.getByText("Все задачи").click();
      assert.equal(await at(".taskRow").count(), 2);
      await page.getByText("Создать список").click();
      await at("dialog input").fill("Дом");
      await at("dialog .primary").click();
      await at(".list h2").getByText("Дом").waitFor();
      await at(".taskMenu label input").last().uncheck();
      assert.equal(await at(".list").count(), 1);
    }
    await click("Календарь");
    await at(".allDay .task").click();
    await at("form input[type=time]").fill("17:15");
    await page.getByText("Сохранить").click();
    await at(".slot.task").waitFor();
    assert.equal(await at(".allDay .task").count(), 0);
    await shot("week");
    await at("header .primary").click();
    await page.getByText("Сохранить").click();
    const unnamed = page.getByTitle("(Без названия)", { exact: true });
    await unnamed.click();
    await click("Удалить");
    await unnamed.waitFor({ state: "detached" });
    await at(".editor").waitFor({ state: "hidden" });
    if (width > 900) {
      const column = at(".column").nth(2);
      const box = await column.boundingBox();
      const x = box.x + 35,
        y = box.y + 16 * 48;
      async function drag(x, y, dx, dy) {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y + dy, { steps: 8 });
        await at(".ghost").waitFor();
        await page.mouse.up();
      }
      await drag(x, y, 0, 72);
      assert.equal(
        await page.getByLabel("Длительность", { exact: true }).inputValue(),
        "90",
      );
      await page.getByPlaceholder("Название").fill("Интервал");
      await page.getByText("Сохранить").click();
      const block = page.getByTitle("Интервал", { exact: true });
      await block.waitFor();
      await at(".editor").waitFor({ state: "hidden" });
      await drag(x, y + 15, box.width, 24);
      await at(".column")
        .nth(3)
        .getByText(/Интервал/)
        .waitFor();
      assert.match(await block.innerText(), /16:30/);
      const slot = await block.boundingBox();
      await drag(slot.x + 32, slot.y + slot.height - 2, 0, 24);
      await block.filter({ hasText: "18:30" }).waitFor();
      await page.reload();
      await block.filter({ hasText: "18:30" }).waitFor();
      await shot("moved");
    }

    await at("header select").selectOption("День");
    assert.equal(await at(".column").count(), 1);
    await at("header select").selectOption("Месяц");
    await at(".cell .chip").first().waitFor();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    for (const [label, n] of [
      ["3 дня", 3],
      ["4 дня", 4],
    ]) {
      await at("header select").selectOption(label);
      assert.equal(await at(".column").count(), n);
    }
    await at("header select").selectOption("Год");
    assert.equal(await at(".year h3").count(), 12);
    await shot("year");
    await at("header select").selectOption("Расписание");
    assert.equal(await at(".agendaDay").count(), 7);
    await at(".agenda").getByText("Планирование").waitFor();
    await at("header select").blur();
    await page.keyboard.press("w");
    await at(".week").waitFor();
    if (width === 1428) {
      for (const size of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
        await page.setViewportSize({ width: size, height: 800 });
        await page.waitForFunction(
          () => !!document.querySelector("aside") === innerWidth >= 1200,
        );
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          String(size),
        );
        if (size === 768) await shot("tablet");
      }
    }
    console.log(width, "OK");
  }
} finally {
  await b.close();
}
