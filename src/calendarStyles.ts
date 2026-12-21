import { occurs } from "./intervals";
import type { CSSProperties } from "react";
import { calendarOf, palette, type Registry } from "./calendars";
import type { Entry } from "./model";
export function eventStyle(
  e: Entry,
  calendars: Registry,
): CSSProperties | undefined {
  if (e.kind !== "event") return;
  return {
    "--calendar-color":
      Object.values(palette)[e.eventColor ?? calendarOf(e, calendars).color],
  } as CSSProperties;
}
export function dayMarks(entries: Entry[], calendars: Registry) {
  const marks = new Map<string, CSSProperties | undefined>();
  function mark(date: string) {
    if (!marks.has(date)) {
      const e =
        entries.find((e) => e.kind === "event" && occurs(e, date)) ??
        entries.find((e) => occurs(e, date));
      if (e) marks.set(date, eventStyle(e, calendars));
    }
    return marks.get(date);
  }
  return {
    get: mark,
    has: (date: string) => {
      mark(date);
      return marks.has(date);
    },
  };
}
