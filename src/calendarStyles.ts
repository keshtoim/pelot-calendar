import type { CSSProperties } from "react";
import { calendarOf, palette, type Registry } from "./calendars";
import type { Entry } from "./model";
export function eventStyle(
  e: Entry,
  calendars: Registry,
): CSSProperties | undefined {
  if (e.kind !== "event") return;
  return {
    "--calendar-color": Object.values(palette)[calendarOf(e, calendars).color],
  } as CSSProperties;
}
export function dayMarks(entries: Entry[], calendars: Registry) {
  const marks = new Map<string, CSSProperties | undefined>();
  for (const e of entries)
    if (e.date && !marks.get(e.date))
      marks.set(e.date, eventStyle(e, calendars));
  return marks;
}
