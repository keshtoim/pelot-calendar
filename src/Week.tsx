import { useRef, useLayoutEffect } from "react";
import { format, addMinutes, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { create, type Entry } from "./model";
const day = (d: Date) => format(d, "yyyy-MM-dd");
const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes();
const start = (e: Entry) => minutes(parseISO(e.date + "T" + e.time));
const duration = (e: Entry) => e.duration;
export function Week({
  dates,
  now,
  entries,
  edit,
  select,
  twelve,
}: {
  dates: Date[];
  now: Date;
  entries: Entry[];
  edit: (e: Entry, point?: { x: number; y: number }) => void;
  select: (d: Date) => void;
  twelve: boolean;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const clock = (d: Date) => format(d, twelve ? "h:mm a" : "HH:mm");
  const current = minutes(now) * 0.8;
  useLayoutEffect(() => {
    const el = scroll.current!;
    el.scrollTop = Math.max(0, current - el.clientHeight * 0.55);
  }, []);
  function chip(e: Entry) {
    return (
      <button
        key={e.id}
        title={e.title}
        className={"chip " + e.kind + (e.done ? " done" : "")}
        onClick={(ev) => edit(e, { x: ev.clientX, y: ev.clientY })}
      >
        {e.kind === "task" && (e.done ? "✓ " : "○ ")}
        {e.title}
      </button>
    );
  }
  return (
    <div className="week" ref={scroll}>
      <div
        className="weekGrid"
        style={{
          gridTemplateColumns: `var(--axis) repeat(${dates.length},minmax(0,1fr))`,
        }}
      >
        <div className="weekTop">
          <small className="zone">{format(now, "O")}</small>
          {dates.map((d) => (
            <div key={day(d)}>
              <small>{format(d, "EEEEEE", { locale: ru })}</small>
              <button
                className={day(d) === day(now) ? "today" : ""}
                onClick={() => select(d)}
              >
                {d.getDate()}
              </button>
            </div>
          ))}
          <div />
          {dates.map((d) => (
            <div
              key={"a" + day(d)}
              className="allDay"
              onDoubleClick={(ev) => {
                if (ev.target === ev.currentTarget)
                  edit(create("event", day(d)));
              }}
            >
              {entries.filter((e) => e.date === day(d) && !e.time).map(chip)}
            </div>
          ))}
        </div>
        <div className="hours">
          {Array.from({ length: 24 }, (_, h) => (
            <small key={h}>
              {h
                ? twelve
                  ? (h % 12 || 12) + (h < 12 ? " AM" : " PM")
                  : String(h).padStart(2, "0") + ":00"
                : ""}
            </small>
          ))}
        </div>
        {dates.map((d) => {
          const key = day(d),
            timed = entries.filter((e) => e.date === key && e.time);
          return (
            <div
              className="column"
              key={key}
              onClick={(ev) => {
                if (ev.target !== ev.currentTarget) return;
                const offset =
                  ev.clientY - ev.currentTarget.getBoundingClientRect().top;
                edit({
                  ...create("event", key),
                  time: format(
                    addMinutes(parseISO(key), Math.floor(offset / 12) * 15),
                    "HH:mm",
                  ),
                });
              }}
            >
              {timed.map((e) => {
                const t = start(e),
                  date = parseISO(key + "T" + e.time),
                  overlap = timed.filter(
                    (x) =>
                      start(x) < t + duration(e) && start(x) + duration(x) > t,
                  );
                return (
                  <button
                    title={e.title}
                    key={e.id}
                    className={"slot " + e.kind + (e.done ? " done" : "")}
                    style={{
                      top: t * 0.8,
                      height: duration(e) * 0.8 - 2,
                      width: `calc(${100 / overlap.length}% - 4px)`,
                      left: `${(100 * overlap.indexOf(e)) / overlap.length}%`,
                    }}
                    onClick={(ev) => edit(e, { x: ev.clientX, y: ev.clientY })}
                  >
                    {e.kind === "event" ? (
                      <>
                        {e.title}
                        <br />
                        {clock(date)}–{clock(addMinutes(date, e.duration))}
                      </>
                    ) : (
                      <>
                        {e.kind === "task" ? "○ " : ""}
                        {e.title}, {clock(date)}
                      </>
                    )}
                  </button>
                );
              })}
              {key === day(now) && <i style={{ top: current }} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
