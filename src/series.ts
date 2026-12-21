import { datesFor } from "./repeat.ts";
import { shiftDay, occurs } from "./intervals.ts";
import type { Entry, Book, Single } from "./model.ts";
export type Scope = "one" | "future" | "all";
export function instance(book: Book, id: string): Entry | undefined {
  const [key, date] = id.split("@"),
    root = book[key];
  if (!date || !root?.repeat) return root;
  const exception = root.exceptions?.[date];
  if (exception === null) return;
  const { exceptions, ...plain } = root;
  return { ...plain, date, ...exception, id };
}
export function expand(book: Book, from: string, to: string) {
  const result: Entry[] = [];
  for (const root of Object.values(book)) {
    if (root.deleted || root.archived) continue;
    if (!root.repeat) {
      result.push(root);
      continue;
    }
    const start = shiftDay(from, -Math.ceil(root.duration / 1440));
    const add = (date: string) => {
      const e = instance(book, root.id + "@" + date);
      if (e && e.date <= to && (e.date >= from || occurs(e, from)))
        result.push(e);
    };
    for (const date of datesFor(root, start, to))
      if (!(date in (root.exceptions ?? {}))) add(date);
    for (const date of Object.keys(root.exceptions ?? {})) add(date);
  }
  return result;
}
export function sameRule(a: Entry, b: Entry) {
  return JSON.stringify(a.repeat) === JSON.stringify(b.repeat);
}
export function revise(book: Book, edit: Entry, scope: Scope): Book {
  const [id, day] = edit.id.split("@"),
    root = book[id],
    original = instance(book, edit.id);
  if (!root?.repeat || !day || !original) throw Error("Серия не найдена");
  const next = { ...book },
    exceptions = { ...root.exceptions };
  const { repeat, exceptions: ignored, ...data } = edit;
  if (scope === "one") {
    exceptions[day] = edit.deleted ? null : { ...data, id };
    next[id] = { ...root, exceptions };
    return next;
  }
  const split = scope === "future" && day !== root.date;
  if (split) {
    const until = shiftDay(day, -1);
    const { count, ...rest } = root.repeat;
    next[id] = {
      ...root,
      repeat: { ...rest, until },
      exceptions: Object.fromEntries(
        Object.entries(exceptions).filter(([k]) => k < day),
      ),
    };
  } else if (edit.deleted) next[id] = { ...root, deleted: true };
  if (edit.deleted) return next;
  const delta = (Date.parse(edit.date) - Date.parse(original.date)) / 86400000;
  const newId = split ? crypto.randomUUID() : id;
  const anchor = split ? day : root.date;
  const result: Entry = {
    ...root,
    id: newId,
    date: shiftDay(anchor, delta),
    repeat: repeat ? { ...repeat } : undefined,
  };
  const changed = Object.keys({ ...original, ...data }).filter(
    (k) =>
      !["id", "date", "repeat", "exceptions"].includes(k) &&
      Reflect.get(original, k) !== Reflect.get(data, k),
  );
  function apply(e: Single) {
    for (const k of changed) Object.assign(e, { [k]: Reflect.get(data, k) });
  }
  apply(result);
  if (result.repeat && sameRule(root, edit)) {
    const r = result.repeat;
    if (split && r.count)
      r.count -= Array.from(
        datesFor(root, root.date, shiftDay(day, -1)),
      ).length;
    if (delta && r.days)
      r.days = r.days.map((w) => ((((w - 1 + delta) % 7) + 7) % 7) + 1).sort();
    if (delta && r.until) r.until = shiftDay(r.until, delta);
  }
  delete result.exceptions;
  if (result.repeat) {
    const keep: Record<string, Single | null> = {};
    for (const [k, v] of Object.entries(exceptions)) {
      if (split && k < day) continue;
      const key = shiftDay(k, delta);
      if (!datesFor(result, key, key).next().value) continue;
      if (!v) keep[key] = null;
      else {
        const updated = { ...v, id: newId, date: shiftDay(v.date, delta) };
        apply(updated);
        keep[key] = updated;
      }
    }
    if (Object.keys(keep).length) result.exceptions = keep;
  }
  next[newId] = result;
  return next;
}
