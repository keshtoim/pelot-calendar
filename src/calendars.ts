import { z } from "zod";
import type { Book, Entry } from "./model";
export const personal = "personal";
export const palette = {
  Графит: "#525861",
  Олива: "#55652a",
  Океан: "#176484",
  Лаванда: "#685596",
  Терракота: "#a54432",
  Ягода: "#943d65",
  Хвоя: "#216858",
  Охра: "#885916",
};
export const initial = {
  id: personal,
  title: "Личный",
  color: 0,
  deleted: false,
};
const id = z.union([z.literal(personal), z.uuid()]);
const calendar = z.strictObject({
  id,
  title: z.string().trim().min(1).max(80),
  color: z
    .number()
    .int()
    .min(0)
    .max(Object.keys(palette).length - 1),
  deleted: z.boolean(),
});
export const registry = z
  .record(id, calendar)
  .refine(
    (map) =>
      !!map[personal] &&
      !map[personal].deleted &&
      Object.entries(map).every(([key, c]) => key === c.id),
  );
export type Calendar = z.infer<typeof calendar>;
export type Registry = Record<string, Calendar>;
export function calendarOf(e: Entry, map: Registry) {
  const item = map[e.calendarId ?? personal];
  return item && !item.deleted ? item : map[personal];
}
export function reassign(book: Book, map: Registry): Book {
  const next = { ...book };
  for (const e of Object.values(next))
    if (
      e.kind === "event" &&
      e.calendarId &&
      calendarOf(e, map).id !== e.calendarId
    ) {
      const { calendarId, ...rest } = e;
      next[e.id] = rest;
    }
  return next;
}
export function updateCalendar(book: Book, map: Registry, item: Calendar) {
  const calendars = registry.parse({ ...map, [item.id]: item });
  return { calendars, book: reassign(book, calendars) };
}
