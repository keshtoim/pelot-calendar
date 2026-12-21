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
    await page.clock.setFixedTime(new Date(2026, 11, 21, 12, 30));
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
    await click("Лаванда");
    await dialog.locator(".primary").click();
    await dialog.waitFor({ state: "hidden" });
    const closeMenu = async () => {
      if (width < 1200) await click("Меню");
    };
    await closeMenu();
    const save = async () => {
      await at(".editor .primary").click();
      await at(".editor").waitFor({ state: "hidden" });
    };
    const color = (el) =>
      el.evaluate((n) => getComputedStyle(n).backgroundColor);
    const picker = at('.editor select[aria-label="Календарь мероприятия"]');
    const add = async (title, time, group) => {
      await at("header .primary").click();
      await page.getByPlaceholder("Название", { exact: true }).fill(title);
      if (time) await at(".editor input[type=time]").fill(time);
      if (group) await picker.selectOption({ label: group });
      await save();
    };
    await add("Встреча", "10:00", "Проекты");
    await add("Обед", "13:00", "Личный");
    await add("Дедлайн", "", "Проекты");
    const purple = "rgb(104, 85, 150)";
    const slots = at(".slot.event");
    assert.equal(await color(by("Встреча")), purple);
    assert.equal(await color(by("Дедлайн")), purple);
    await shot("layers");
    await menu();
    const toggle = at(".layer").filter({ hasText: "Проекты" }).locator("input");
    await toggle.uncheck();
    assert.equal(await slots.count(), 1);
    assert.equal(await by("Дедлайн").count(), 0);
    await toggle.check();
    await closeMenu();
    await by("Встреча").click();
    await at(".editor .calendarName")
      .getByText("Проекты")
      .or(at(".editor .calendarName"))
      .first()
      .waitFor();
    await click("Редактировать");
    await picker.selectOption({ label: "Личный" });
    await save();
    assert.equal(await color(by("Встреча")), await color(by("Обед")));
    const mode = at("header select");
    for (const label of ["День", "3 дня", "4 дня", "Неделя"]) {
      await mode.selectOption(label);
      assert.equal(await color(by("Дедлайн")), purple);
    }
    await mode.selectOption("Месяц");
    assert.equal(
      await color(at(".grid .chip").filter({ hasText: "Дедлайн" })),
      purple,
    );
    await mode.selectOption("Год");
    assert.equal(await at(".year [data-mark=true]").count(), 1);
    await mode.selectOption("Расписание");
    assert.equal(
      await at(".agendaDay")
        .getByText("Дедлайн", { exact: false })
        .first()
        .evaluate((n) => getComputedStyle(n, "::before").backgroundColor),
      purple,
    );
    await mode.selectOption("Неделя");
    await menu();
    await click("Настроить: Проекты");
    await click("Удалить календарь");
    await at("body>dialog .primary").click();
    await by("Настроить: Проекты").waitFor({ state: "detached" });
    await page.reload();
    await by("Дедлайн").waitFor();
    assert.equal(await color(by("Дедлайн")), await color(by("Обед")));
    console.log("Календари", width, "OK");
  }
} finally {
  await browser.close();
}
