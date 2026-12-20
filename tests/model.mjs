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
