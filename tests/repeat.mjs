import { test } from "node:test";
import assert from "node:assert/strict";
import { create } from "../src/model.ts";
import { datesFor } from "../src/repeat.ts";
const series = (date, freq, more = {}) => ({
  ...create("event", date),
  repeat: { freq, step: 1, ...more },
});
const dates = (entry, end, from = entry.date) => [
  ...datesFor(entry, from, end),
];
test("Каждый второй день, границы и счётчик до окна", () => {
  const e = series("2026-12-29", "daily", { step: 2, count: 4 });
  assert.deepEqual(dates(e, "2027-02-01", "2027-01-01"), [
    "2027-01-02",
    "2027-01-04",
  ]);
  assert.deepEqual(
    dates(series("2026-12-29", "daily", { until: "2026-12-30" }), "2027-01-01"),
    ["2026-12-29", "2026-12-30"],
  );
});
test("Будни и несколько дней через неделю", () => {
  assert.deepEqual(
    dates(
      series("2026-12-18", "weekly", { days: [1, 2, 3, 4, 5] }),
      "2026-12-22",
    ),
    ["2026-12-18", "2026-12-21", "2026-12-22"],
  );
  assert.deepEqual(
    dates(
      series("2026-12-23", "weekly", { days: [1, 3], step: 2 }),
      "2027-01-06",
    ),
    ["2026-12-23", "2027-01-04", "2027-01-06"],
  );
});
test("31 число, високосный день, второй и последний понедельники", () => {
  assert.deepEqual(dates(series("2026-01-31", "monthly"), "2026-04-30"), [
    "2026-01-31",
    "2026-03-31",
  ]);
  assert.deepEqual(dates(series("2024-02-29", "yearly"), "2028-03-01"), [
    "2024-02-29",
    "2028-02-29",
  ]);
  assert.deepEqual(
    dates(series("2026-12-14", "monthly", { position: 2 }), "2027-01-31"),
    ["2026-12-14", "2027-01-11"],
  );
  assert.deepEqual(
    dates(series("2026-12-28", "monthly", { position: -1 }), "2027-01-31"),
    ["2026-12-28", "2027-01-25"],
  );
});
import { expand, revise } from "../src/series.ts";
import {
  backup,
  restore,
  migrate,
  snapshot,
  readSnapshot,
} from "../src/data.ts";
test("Исключение, перенос за границу окна и восстановление серии", () => {
  const e = series("2026-12-21", "daily", { count: 5 });
  const book = { [e.id]: e };
  const rows = expand(book, e.date, "2026-12-31");
  const moved = revise(book, { ...rows[1], date: "2027-05-01" }, "one");
  const skipped = revise(moved, { ...rows[2], deleted: true }, "one");
  assert.equal(expand(skipped, e.date, "2026-12-31").length, 3);
  assert.equal(expand(skipped, "2027-05-01", "2027-05-02").length, 1);
  assert.equal(Object.keys(skipped).length, 1);
  const state = { ...migrate(null, null), book: skipped };
  assert.deepEqual(restore(migrate(null, null), backup(state)).book, skipped);
  assert.deepEqual(readSnapshot(snapshot(state)).book, skipped);
});
test("Изменение хвоста сохраняет счётчик и не меняет начало", () => {
  const e = series("2026-12-21", "daily", { count: 5 });
  const b = { [e.id]: e };
  const [, second, third] = expand(b, e.date, "2027-01-01");
  const changed = revise(b, { ...third, title: "Б" }, "future");
  assert.deepEqual(
    expand(changed, e.date, "2027-01-01").map((e) => e.title),
    ["", "", "Б", "Б", "Б"],
  );
  assert.equal(
    expand(
      revise(b, { ...second, deleted: true }, "future"),
      e.date,
      "2027-01-01",
    ).length,
    1,
  );
  assert.equal(
    expand(revise(b, { ...third, deleted: true }, "all"), e.date, "2027-01-01")
      .length,
    0,
  );
  assert.equal(
    expand(
      revise(b, { ...third, title: "В" }, "all"),
      e.date,
      "2027-01-01",
    ).filter((r) => r.title === "В").length,
    5,
  );
});
test("Последний будний день пропускает субботу и воскресенье", () =>
  assert.deepEqual(
    dates(series("2026-12-01", "monthly", { position: -2 }), "2027-02-28"),
    ["2026-12-31", "2027-01-29", "2027-02-26"],
  ));
