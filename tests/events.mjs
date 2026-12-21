import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
try {
  for (const width of [1428, 360, 320]) {
    const p = await b.newPage({
      viewport: { width, height: 820 },
      colorScheme: width === 360 ? "dark" : "light",
    });
    p.setDefaultTimeout(5000);
    await p.clock.setFixedTime(new Date(2026, 11, 21, 12));
    await p.goto(process.env.URL);
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    await p.context().setOffline(true);
    await p.reload();
    const at = (s) => p.locator(s),
      field = (name) => p.getByLabel(name, { exact: true }),
      click = (t) => p.getByText(t, { exact: true }).first().click(),
      shot = async (name) => {
        if (process.env.SHOTS)
          await p.screenshot({
            path: `${process.env.SHOTS}/${name}${width}.png`,
          });
      };
    await at("header .primary").click();
    await p.getByPlaceholder("Название").fill("Планирование");
    await field("Весь день").uncheck();
    await field("Начало").fill("10:00");
    await field("Длительность").fill("527040");
    await field("Весь день").click();
    assert.ok(await at(".editor .primary").isDisabled());
    await field("Длительность").fill("60");
    await field("Окончание").fill("09:00");
    assert.ok(await at(".editor .primary").isDisabled());
    await field("Дата окончания").fill("2026-12-23");
    await field("Весь день").check();
    await field("Весь день").uncheck();
    assert.equal(await field("Дата окончания").inputValue(), "2026-12-23");
    await shot("quick");
    await click("Другие параметры");
    await field("Место").fill("Переговорная");
    await field("Ссылка").fill("javascript:alert(1)");
    assert.ok(await at(".editor .primary").isDisabled());
    await field("Ссылка").fill("https://example.org/meeting");
    await field("Занятость").selectOption("free");
    await field("Цвет мероприятия").selectOption({ label: "Океан" });
    await field("Описание").fill("Повестка");
    await field("Описание").selectText();
    await p.getByTitle("Жирный").click();
    await at(".rich strong").waitFor();
    await shot("full");
    assert.ok(
      await at(".editor form").evaluate(
        (el) => el.scrollWidth <= el.clientWidth + 1,
      ),
    );
    await click("Сохранить");
    await at(".editor").waitFor({ state: "hidden" });
    await p.reload();
    await at(".slot.event").first().waitFor();
    assert.equal(await at(".slot.event").count(), 3);
    assert.equal(
      await at(".slot.event")
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(23, 100, 132)",
    );
    assert.match(await at(".slot.event").last().innerText(), /00:00–09:00/);
    await shot("multi");
    await at(".slot.event").first().click();
    await at(".editor .rich strong").waitFor();
    assert.equal(
      await at(".editor a").getAttribute("href"),
      "https://example.org/meeting",
    );
    await at(".editor").getByText("Свободен").waitFor();
    await shot("detail");
    await p.getByTitle("Редактировать").click();
    assert.equal(await field("Дата окончания").inputValue(), "2026-12-23");
    await field("Весь день").check();
    await click("Сохранить");
    await at(".editor").waitFor({ state: "hidden" });
    assert.equal(await at(".allDay .event").count(), 3);
    for (const [mode, selector, n] of [
      ["День", ".allDay .event", 1],
      ["3 дня", ".allDay .event", 3],
      ["4 дня", ".allDay .event", 3],
      ["Месяц", ".grid .chip.event", 3],
      ["Год", ".year [data-mark=true]", 3],
      ["Расписание", ".agendaDay>div button", 3],
    ]) {
      await at("header select").selectOption(mode);
      assert.equal(await at(selector).count(), n, mode);
    }
    console.log(width, "editor OK");
  }
} finally {
  await b.close();
}
