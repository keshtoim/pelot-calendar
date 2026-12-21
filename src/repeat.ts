import { z } from "zod";
import type { Entry } from "./model";
export const rule = z
  .strictObject({
    freq: z.enum(["daily", "weekly", "monthly", "yearly"]),
    step: z.number().int().min(1).max(999),
    days: z.array(z.number().int().min(1).max(7)).min(1).max(7).optional(),
    position: z
      .union([z.literal(-2), z.literal(-1), z.number().int().min(1).max(5)])
      .optional(),
    until: z.iso.date().optional(),
    count: z.number().int().min(1).max(10000).optional(),
  })
  .refine((r) => !(r.count && r.until));
export type Rule = z.infer<typeof rule>;
const day = 86400000;
const utc = (s: string) => Date.parse(s + "T00:00:00Z");
const iso = (n: number) => new Date(n).toISOString().slice(0, 10);
export const weekday = (s: string) => new Date(utc(s)).getUTCDay() || 7;
const month = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();
// Даты считаются без локального смещения. Отсутствующее число месяца пропускается.
export function* datesFor(entry: Entry, from: string, to: string) {
  const r = entry.repeat;
  if (!r || !entry.date) return;
  const first = utc(entry.date),
    lo = Math.max(first, utc(from)),
    hi = Math.min(utc(to), r.until ? utc(r.until) : Infinity);
  if (!(lo <= hi)) return;
  const wd = weekday(entry.date),
    base = new Date(first);
  let remaining = r.count ?? Infinity;
  if (r.freq === "daily" || r.freq === "weekly") {
    const weekly = r.freq === "weekly",
      period = r.step * (weekly ? 7 : 1) * day;
    const origin = weekly ? first - (wd - 1) * day : first;
    const offsets = weekly
      ? [...new Set(r.days ?? [wd])].sort().map((d) => (d - 1) * day)
      : [0];
    const skip = Math.floor((lo - origin) / period);
    if (skip)
      remaining -=
        skip * offsets.length -
        offsets.filter((n) => origin + n < first).length;
    for (let start = origin + skip * period; start <= hi; start += period)
      for (const delta of offsets) {
        const t = start + delta;
        if (t < first) continue;
        if (t > hi || remaining-- <= 0) return;
        if (t >= lo) yield iso(t);
      }
    return;
  }
  const step = r.step * (r.freq === "yearly" ? 12 : 1),
    m = month(base),
    last = month(new Date(hi));
  const skip = r.count ? 0 : Math.floor((month(new Date(lo)) - m) / step);
  for (let i = m + skip * step; i <= last; i += step) {
    const d = new Date(first);
    d.setUTCFullYear(Math.floor(i / 12), i % 12, 1);
    let n = base.getUTCDate();
    if (r.freq === "monthly" && r.position) {
      if (r.position === -2) {
        d.setUTCMonth(d.getUTCMonth() + 1, 0);
        n = d.getUTCDate() - Math.max(0, (d.getUTCDay() || 7) - 5);
      } else if (r.position === -1) {
        d.setUTCMonth(d.getUTCMonth() + 1, 0);
        n = d.getUTCDate() - ((d.getUTCDay() - wd + 7) % 7);
      } else n = 1 + ((wd - d.getUTCDay() + 7) % 7) + 7 * (r.position - 1);
    }
    d.setUTCDate(n);
    if (month(d) !== i || +d < first) continue;
    if (+d > hi || remaining-- <= 0) return;
    if (+d >= lo) yield iso(+d);
  }
}
