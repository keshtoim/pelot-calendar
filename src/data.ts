import { z } from "zod";
const entry = z
  .strictObject({
    id: z.uuid(),
    kind: z.enum(["event", "task", "note"]),
    title: z.string(),
    text: z.string(),
    date: z.union([z.literal(""), z.iso.date()]),
    time: z.union([z.literal(""), z.iso.time()]),
    duration: z.number().int().min(1).max(1440).optional(),
    done: z.boolean(),
    pinned: z.boolean(),
    group: z.string(),
    color: z.number().int().min(0).max(3),
    archived: z.boolean(),
    deleted: z.boolean(),
  })
  .transform((e) => ({
    ...e,
    duration: e.duration ?? (e.kind === "event" ? 60 : 30),
  }));
export const schema = z
  .record(z.uuid(), entry)
  .refine((book) => Object.entries(book).every(([id, e]) => id === e.id));
const fields = { book: schema, base: schema, owner: z.string().optional() };
const lists = z.array(z.string());
const state = z.strictObject({ ...fields, version: z.literal(2), lists });
export type State = z.infer<typeof state>;
export function migrate(raw: unknown, legacy: string | null) {
  if (raw && typeof raw === "object" && "version" in raw)
    return state.parse(raw);
  const data = z.strictObject(fields).parse(raw ?? { book: {}, base: {} });
  return state.parse({
    ...data,
    version: 2,
    lists: JSON.parse(legacy ?? "[]"),
  });
}
const copy = z.strictObject({
  format: z.literal("pelot-calendar"),
  version: z.literal(2),
  book: schema,
  lists,
});
export function backup({ book, lists }: State) {
  return JSON.stringify(
    copy.parse({ format: "pelot-calendar", version: 2, book, lists }),
  );
}
export function restore(current: State, text: string) {
  const saved = copy.parse(JSON.parse(text));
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
    book,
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
