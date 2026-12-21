import { test } from "node:test";
import assert from "node:assert/strict";
import { create, merge } from "../src/model.ts";
const a = create("note"),
  b = { ...a, title: "Б" };
test("Независимые изменения", () => {
  const m = merge(a, b, { ...a, text: "Текст" });
  assert.equal(m.conflict, false);
  assert.deepEqual(m.left, { ...b, text: "Текст" });
  assert.deepEqual(m.left, m.right);
});
test("Один заголовок, две версии", () => {
  const m = merge(a, b, { ...b, title: "В", color: 2 });
  assert.ok(m.conflict);
  assert.equal(m.left.color, 2);
  assert.equal(m.right.title, "В");
});
test("Удаление и правка", () => {
  const d = { ...a, deleted: true };
  assert.ok(merge(a, d, b).conflict);
  assert.deepEqual(merge(a, a, d).left, d);
});
import { migrate, backup, restore } from "../src/data.ts";
test("Миграция старых записей и базы сравнения", () => {
  const { duration, ...old } = create("event");
  const book = { [old.id]: old };
  const next = migrate({ book, base: book }, '["Дом"]');
  assert.equal(next.book[old.id].duration, 60);
  assert.deepEqual(next.book, next.base);
  assert.deepEqual(migrate(next, null), next);
  assert.deepEqual(next.lists, ["Дом"]);
  assert.throws(() => migrate({ ...next, version: 4 }, null));
});
test("Копия без аккаунта; конфликт не затирает запись", () => {
  const original = migrate(
    { book: { [a.id]: a }, base: {}, owner: "private" },
    null,
  );
  const text = backup(original);
  assert.ok(!text.includes("private"));
  assert.deepEqual(restore(migrate(null, null), text).book, original.book);
  const changed = { ...original, book: { [b.id]: b } };
  const result = restore(changed, text);
  assert.equal(Object.keys(result.book).length, 2);
  assert.deepEqual(result.book[b.id], b);
  assert.throws(() => restore(original, "{}"));
  assert.deepEqual(restore(original, text), original);
});
import { layout } from "../src/intervals.ts";
test("Цепочка пересечений и переход через полночь", () => {
  const times = ["09:00", "09:45", "10:30", "11:30", "23:45"].map((time) => ({
    ...create("event", "2026-12-20"),
    time,
  }));
  const blocks = layout(times, "2026-12-20", "2026-12-19");
  assert.deepEqual(
    blocks.map((b) => [b.lane, b.count]),
    [
      [0, 2],
      [1, 2],
      [0, 2],
      [0, 1],
      [0, 1],
    ],
  );
  assert.equal(blocks.at(-1).to, 1440);
  const [next] = layout(times, "2026-12-21", "2026-12-20");
  assert.equal(next.from, 0);
  assert.equal(next.to, 45);
});
import { schema, cloudBook } from "../src/data.ts";
test("Облачный снимок: старый формат для обычных интервалов и сохранение нестандартной длительности", () => {
  const e = create("event", "2026-12-21");
  const custom = { ...create("task", e.date), duration: 75 };
  const book = { [e.id]: e, [custom.id]: custom };
  const payload = cloudBook(book);
  assert.ok(!("duration" in payload[e.id]));
  assert.deepEqual(schema.parse(payload), book);
  assert.throws(() => schema.parse({ [e.id]: { ...e, duration: -1 } }));
});
import { snapshot, readSnapshot } from "../src/data.ts";
import { updateCalendar, calendarOf } from "../src/calendars.ts";
test("Календари: миграция, пустой календарь, резервная копия, перенос при удалении", () => {
  const e = create("event", "2026-12-21"),
    book = { [e.id]: e };
  const v2 = { version: 2, book, base: book, lists: [] };
  const state = migrate(v2, null);
  assert.equal(calendarOf(e, state.calendars).title, "Личный");
  assert.deepEqual(
    restore(
      migrate(null, null),
      JSON.stringify({ ...v2, format: "pelot-calendar", base: undefined }),
    ).book,
    book,
  );
  const c = {
    id: crypto.randomUUID(),
    title: "Работа",
    color: 2,
    deleted: false,
  };
  const added = { ...state, ...updateCalendar(book, state.calendars, c) };
  assert.deepEqual(readSnapshot(snapshot(added)).calendars, added.calendars);
  assert.deepEqual(
    restore(migrate(null, null), backup(added)).calendars,
    added.calendars,
  );
  const moved = { ...e, calendarId: c.id };
  assert.deepEqual(merge(e, e, moved).left, moved);
  const removed = updateCalendar({ [e.id]: moved }, added.calendars, {
    ...c,
    deleted: true,
  });
  assert.deepEqual(removed.book, book);
  assert.throws(() =>
    updateCalendar(book, state.calendars, {
      ...state.calendars.personal,
      deleted: true,
    }),
  );
  assert.equal(
    merge(c, { ...c, title: "Офис" }, { ...c, color: 5 }).left.color,
    5,
  );
});
import { finishAt, span, occurs } from "../src/intervals.ts";
test("Несколько дней: последний день включён для всего дня, полночь исключена для времени", () => {
  const e = { ...create("event", "2026-12-30"), duration: 4320 };
  assert.deepEqual(finishAt(e), { date: "2027-01-01", time: "" });
  assert.equal(span(e, "2027-01-01", ""), 4320);
  assert.ok(occurs(e, "2027-01-01"));
  assert.ok(!occurs(e, "2027-01-02"));
  const t = { ...e, time: "21:00", duration: 1620 };
  assert.equal(span(t, "2027-01-01", "00:00"), 1620);
  assert.equal(layout([t], "2026-12-31", "2026-12-30")[0].to, 1440);
  assert.ok(!occurs(t, "2027-01-01"));
  assert.equal(
    layout([{ ...t, duration: 1680 }], "2027-01-01", "2026-12-31")[0].to,
    60,
  );
  assert.ok(span(t, t.date, "20:00") < 0);
});
test("Поля события в копии и облаке, запрет опасных ссылок", () => {
  const e = {
    ...create("event", "2026-12-30"),
    duration: 4320,
    place: "Офис",
    link: "https://example.org/",
    busy: false,
    eventColor: 4,
    format: "markdown",
  };
  const v = { ...migrate(null, null), book: { [e.id]: e } };
  assert.deepEqual(restore(migrate(null, null), backup(v)).book, v.book);
  assert.deepEqual(readSnapshot(snapshot(v)).book, v.book);
  assert.throws(() =>
    schema.parse({ [e.id]: { ...e, link: "javascript:alert(1)" } }),
  );
});
