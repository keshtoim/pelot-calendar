import { rule } from "./repeat.ts";
import { initial, registry, reassign, personal } from "./calendars.ts";
import { z } from "zod";
const fieldsOfEntry = z.strictObject({
  id: z.uuid(),

  place: z.string().optional(),
  link: z.url({ protocol: /^https?$/ }).optional(),
  busy: z.boolean().optional(),
  eventColor: z.number().int().min(0).max(7).optional(),
  format: z.literal("markdown").optional(),
  calendarId: z.uuid().optional(),
  kind: z.enum(["event", "task", "note"]),
  title: z.string(),
  text: z.string(),
  date: z.union([z.literal(""), z.iso.date()]),
  time: z.union([z.literal(""), z.iso.time()]),
  duration: z.number().int().min(1).max(527040).optional(),
  done: z.boolean(),
  pinned: z.boolean(),
  group: z.string(),
  color: z.number().int().min(0).max(3),
  archived: z.boolean(),
  deleted: z.boolean(),
});
const entry = fieldsOfEntry
  .extend({
    repeat: rule.optional(),
    exceptions: z
      .record(
        z.iso.date(),
        fieldsOfEntry
          .extend({ duration: z.number().int().min(1).max(527040) })
          .nullable(),
      )
      .optional(),
  })
  .refine((e) => !e.repeat || !!e.date)
  .transform((e) => ({
    ...e,
    duration: e.duration ?? (e.kind === "event" ? 60 : 30),
  }));
export const schema = z
  .record(z.uuid(), entry)
  .refine((book) => Object.entries(book).every(([id, e]) => id === e.id));
const fields = { book: schema, base: schema, owner: z.string().optional() };
const lists = z.array(z.string());
const defaults = () => ({ [personal]: { ...initial } });
const old = z.strictObject({ ...fields, version: z.literal(2), lists });
const state = z.strictObject({
  ...fields,
  version: z.literal(3),
  lists,
  calendars: registry,
  calendarBase: registry,
});
export type State = z.infer<typeof state>;
export function migrate(raw: unknown, legacy: string | null): State {
  if (raw && typeof raw === "object" && "version" in raw) {
    if (raw.version !== 2) return state.parse(raw);
    return {
      ...old.parse(raw),
      version: 3,
      calendars: defaults(),
      calendarBase: defaults(),
    };
  }
  return {
    ...z.strictObject(fields).parse(raw ?? { book: {}, base: {} }),
    version: 3,
    lists: lists.parse(JSON.parse(legacy ?? "[]")),
    calendars: defaults(),
    calendarBase: defaults(),
  };
}
const format = z.literal("pelot-calendar");
const copy = z.strictObject({
  format,
  version: z.literal(3),
  book: schema,
  lists,
  calendars: registry,
});
const previous = z.strictObject({
  format,
  version: z.literal(2),
  book: schema,
  lists,
});
export function backup({ book, lists, calendars }: State) {
  return JSON.stringify(
    copy.parse({
      format: "pelot-calendar",
      version: 3,
      book,
      lists,
      calendars,
    }),
  );
}
export function restore(current: State, text: string) {
  const saved = z.union([copy, previous]).parse(JSON.parse(text));
  const calendars = { ...current.calendars };
  if (saved.version === 3)
    for (const c of Object.values(saved.calendars)) {
      if (
        !c.deleted &&
        (!calendars[c.id] ||
          calendars[c.id].deleted ||
          (c.id === personal &&
            !Object.keys(current.book).length &&
            calendars.personal.title === initial.title &&
            calendars.personal.color === 0))
      )
        calendars[c.id] = c;
    }
  const book = { ...current.book };
  for (const item of Object.values(saved.book)) {
    if (item.deleted) continue;
    const old = book[item.id];
    if (
      old &&
      !old.deleted &&
      JSON.stringify(schema.parse({ [item.id]: old })[item.id]) !==
        JSON.stringify(item)
    ) {
      const id = crypto.randomUUID();
      book[id] = { ...item, id, title: item.title + " (копия)" };
    } else book[item.id] = item;
  }
  return {
    ...current,
    calendars,
    book: reassign(book, calendars),
    lists: [...new Set([...current.lists, ...saved.lists])],
  };
}
// Снимки со стандартными интервалами должны оставаться читаемыми в первой версии.
export function cloudBook(book: State["book"]) {
  return Object.fromEntries(
    Object.entries(schema.parse(book)).map(([id, e]) => {
      const { duration, ...legacy } = e;
      return [id, duration === (e.kind === "event" ? 60 : 30) ? legacy : e];
    }),
  );
}
export function snapshot({
  book,
  calendars,
}: Pick<State, "book" | "calendars">) {
  const entries = cloudBook(book);
  return Object.keys(calendars).length === 1 &&
    calendars.personal.title === initial.title &&
    calendars.personal.color === 0
    ? entries
    : { version: 3, calendars, book: entries };
}
export function readSnapshot(value: unknown) {
  if (value && typeof value === "object" && "version" in value)
    return z
      .strictObject({
        version: z.literal(3),
        book: schema,
        calendars: registry,
      })
      .parse(value);
  return { book: schema.parse(value), calendars: defaults() };
}
