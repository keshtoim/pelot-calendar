import type { Entry } from "./model";
export function minutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}
export const timeAt = (t: number) =>
  String(Math.floor(t / 60)).padStart(2, "0") +
  ":" +
  String(t % 60).padStart(2, "0");
export function layout(entries: Entry[], date: string, yesterday: string) {
  const blocks = entries
    .filter((e) => e.time && (e.date === date || e.date === yesterday))
    .map((e) => {
      const start = minutes(e.time) - (e.date === date ? 0 : 1440);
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
