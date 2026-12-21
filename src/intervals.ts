import type { Entry } from "./model";
export function minutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}
export const timeAt = (t: number) =>
  String(Math.floor(t / 60)).padStart(2, "0") +
  ":" +
  String(t % 60).padStart(2, "0");
// Считаем календарные минуты на циферблате без сдвига дат при смене часового пояса.
const dayNumber = (date: string) => Date.parse(date + "T00:00:00Z") / 86400000;
export const shiftDay = (date: string, days: number) =>
  new Date((dayNumber(date) + days) * 86400000).toISOString().slice(0, 10);
export function span(e: Entry, date: string, time: string) {
  const days = dayNumber(date) - dayNumber(e.date);
  return e.time
    ? days * 1440 + minutes(time) - minutes(e.time)
    : (days + 1) * 1440;
}
export function finishAt(e: Entry) {
  if (!e.date || !e.duration || e.duration > 527040)
    return { date: e.date, time: "" };
  const total = (e.time ? minutes(e.time) : 0) + e.duration;
  return {
    date: shiftDay(e.date, Math.floor((total - (e.time ? 0 : 1)) / 1440)),
    time: e.time ? timeAt(total % 1440) : "",
  };
}
export function occurs(e: Entry, date: string) {
  if (!e.date || date < e.date) return false;
  if (date === e.date) return true;
  return (
    (dayNumber(date) - dayNumber(e.date)) * 1440 <
    (e.time ? minutes(e.time) : 0) + e.duration
  );
}
export function layout(entries: Entry[], date: string, _yesterday?: string) {
  const blocks = entries
    .filter((e) => e.time && occurs(e, date))
    .map((e) => {
      const start =
        minutes(e.time) - (dayNumber(date) - dayNumber(e.date)) * 1440;
      return {
        e,
        from: Math.max(0, start),
        to: Math.min(1440, start + e.duration),
        lane: 0,
        count: 1,
      };
    })
    .filter((b) => b.to > b.from)
    .sort((a, b) => a.from - b.from || b.to - a.to);
  // Для всей цепочки пересечений сохраняем одну ширину колонок.
  let end = 0,
    lanes: number[] = [],
    group: typeof blocks = [];
  function finish() {
    for (const b of group) b.count = lanes.length;
    group = [];
    lanes = [];
  }
  for (const b of blocks) {
    if (b.from >= end) finish();
    end = Math.max(end, b.to);
    const free = lanes.findIndex((t) => t <= b.from);
    b.lane = free < 0 ? lanes.length : free;
    lanes[b.lane] = b.to;
    group.push(b);
  }
  finish();
  return blocks;
}
