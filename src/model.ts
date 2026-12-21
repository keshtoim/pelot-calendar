export type Entry = {
  id: string;
  calendarId?: string;
  place?: string;
  link?: string;
  busy?: boolean;
  eventColor?: number;
  format?: "markdown";
  kind: "event" | "task" | "note";
  title: string;
  text: string;
  date: string;
  time: string;
  duration: number;
  done: boolean;
  pinned: boolean;
  group: string;
  color: number;
  archived: boolean;
  deleted: boolean;
};
export type Book = Record<string, Entry>;
export const create = (kind: Entry["kind"], date = ""): Entry => ({
  id: crypto.randomUUID(),
  kind,
  title: "",
  text: "",
  date,
  time: "",
  duration: kind === "event" ? 60 : 30,
  done: false,
  pinned: false,
  group: "",
  color: 0,
  archived: false,
  deleted: false,
});
export function merge<T extends { deleted: boolean }>(
  base: T | undefined,
  local: T,
  cloud: T,
) {
  const keys = Object.keys({ ...local, ...cloud, ...base }) as (keyof T)[];
  const left = { ...local },
    right = { ...cloud };
  const deletion = local.deleted !== cloud.deleted;
  if (
    deletion &&
    keys.some((k) => local[k] !== base?.[k]) &&
    keys.some((k) => cloud[k] !== base?.[k])
  )
    return { left, right, conflict: true };
  let conflict = false;
  for (const k of keys) {
    if (local[k] === cloud[k]) continue;
    if (local[k] === base?.[k]) Object.assign(left, { [k]: cloud[k] });
    else if (cloud[k] === base?.[k]) Object.assign(right, { [k]: local[k] });
    else conflict = true;
  }
  return { left, right, conflict };
}
