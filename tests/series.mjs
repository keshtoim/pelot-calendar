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
    const title = p.getByPlaceholder("Название"),
      rows = at(".allDay .event"),
      closed = () => at(".editor").waitFor({ state: "hidden" });
    await title.fill("Планёрка");
    await field("Повтор").selectOption("weekly");
    await click("Ср");
    await click("Пн");
    await field("Конец серии").selectOption("until");
    assert.ok(await at(".editor .primary").isDisabled());
    await click("Пн");
    await click("Пт");
    await field("Конец серии").selectOption("count");
    await field("Всего встреч").fill("3");
    await shot("repeat");
    assert.ok(
      await at(".editor form").evaluate(
        (el) => el.scrollWidth <= el.clientWidth + 1,
      ),
    );
    await click("Сохранить");
    await closed();
    await p.reload();
    await rows.first().waitFor();
    assert.equal(await rows.count(), 3);
    async function rename(i, name, scope) {
      await rows.nth(i).click();
      await p.getByTitle("Редактировать").click();
      await title.fill(name);
      await click("Сохранить");
      await at(".scopeDialog").waitFor();
      await shot("scope");
      await field(scope).check();
      await click("Применить");
      await closed();
    }
    await rename(1, "Обед", "Только это мероприятие");
    assert.equal(await rows.filter({ hasText: "Обед" }).count(), 1);
    await rename(1, "Встреча", "Это и последующие");
    assert.equal(await rows.filter({ hasText: "Встреча" }).count(), 2);
    await rename(2, "Новая", "Все мероприятия серии");
    assert.equal(await rows.filter({ hasText: "Новая" }).count(), 2);
    await rows.last().click();
    await p.getByTitle("Удалить", { exact: true }).click();
    await at(".scopeDialog").waitFor();
    await p.keyboard.press("Escape");
    await at(".scopeDialog").waitFor({ state: "hidden" });
    assert.equal(await rows.count(), 3);
    await p.getByTitle("Удалить", { exact: true }).click();
    await at(".scopeDialog .primary").click();
    await closed();
    await p.reload();
    await rows.first().waitFor();
    assert.equal(await rows.count(), 2);
    console.log(width, "series OK");
    await p.close();
  }
} finally {
  await b.close();
}
