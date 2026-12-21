import { occurs } from "./intervals";
import { type Registry } from "./calendars";
import { eventStyle } from "./calendarStyles";
import { useState, useEffect, type PointerEvent } from "react";
import { layout, timeAt, minutes as at } from "./intervals";
import { useRef, useLayoutEffect } from "react";
import { format, addMinutes, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import { create, type Entry } from "./model";
const day = (d: Date) => format(d, "yyyy-MM-dd");
const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes();
export function Week({
  calendars,
  change,
  dates,
  now,
  entries,
  edit,
  select,
  twelve,
}: {
  calendars: Registry;
  change: (e: Entry) => Promise<void>;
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
    const align = () => el.style.setProperty("--scroll", el.scrollTop + "px");
    align();
    el.addEventListener("scroll", align, { passive: true });
    return () => el.removeEventListener("scroll", align);
  }, []);
  const [preview, draw] = useState<Entry>();
  const drag = useRef<{
    x: number;
    y: number;
    offset: number;
    type: "create" | "move" | "resize";
    entry: Entry;
    result?: Entry;
  } | null>(null);
  const suppress = useRef(false);
  function cancel() {
    drag.current = null;
    draw(undefined);
  }
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") cancel();
    }
    window.addEventListener("keydown", escape);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("blur", cancel);
    };
  }, []);
  function begin(ev: PointerEvent<HTMLDivElement>, key: string) {
    suppress.current = false;
    if (ev.button !== 0 || ev.pointerType === "touch") return;
    const node = ev.target as HTMLElement,
      button = node.closest<HTMLElement>("[data-id]"),
      item = entries.find((e) => e.id === button?.dataset.id);
    if (item && item.date !== key) return;
    const offset = ev.clientY - ev.currentTarget.getBoundingClientRect().top;
    const entry = item ?? {
      ...create("event", key),
      time: timeAt(Math.min(1425, Math.floor(offset / 12) * 15)),
    };
    drag.current = {
      entry,
      type: !item ? "create" : node.closest(".resize") ? "resize" : "move",
      x: ev.clientX,
      y: ev.clientY,
      offset,
    };
  }
  function move(ev: PointerEvent<HTMLDivElement>) {
    const g = drag.current;
    if (!g || !ev.buttons) return;
    if (!g.result && Math.hypot(ev.clientX - g.x, ev.clientY - g.y) < 5) return;
    ev.currentTarget.setPointerCapture(ev.pointerId);
    suppress.current = true;
    const col = document
      .elementFromPoint(ev.clientX, ev.clientY)
      ?.closest<HTMLElement>(".column");
    if (!col) {
      draw(undefined);
      g.result = undefined;
      return;
    }
    const raw = ev.clientY - col.getBoundingClientRect().top;
    const t = Math.max(0, Math.min(1440, Math.round(raw / 12) * 15)),
      first = at(g.entry.time);
    const result = { ...g.entry };
    if (g.type === "move") {
      result.date = col.dataset.day!;
      result.time = timeAt(
        Math.max(
          0,
          Math.min(
            1425,
            Math.round((first + (raw - g.offset) / 0.8) / 15) * 15,
          ),
        ),
      );
    } else if (g.type === "resize") result.duration = Math.max(15, t - first);
    else {
      result.time = timeAt(Math.min(first, t));
      result.duration = Math.max(15, Math.abs(t - first));
    }
    g.result = result;
    draw(result);
  }
  function finish(ev: PointerEvent<HTMLDivElement>) {
    const g = drag.current;
    cancel();
    if (!g?.result) return;
    if (g.type === "create") edit(g.result, { x: ev.clientX, y: ev.clientY });
    else void change(g.result);
  }
  function chip(e: Entry) {
    return (
      <button
        key={e.id}
        title={e.title}
        style={eventStyle(e, calendars)}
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
              {entries.filter((e) => occurs(e, day(d)) && !e.time).map(chip)}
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
          const key = day(d);
          return (
            <div
              className="column"
              data-day={key}
              onPointerDown={(ev) => begin(ev, key)}
              onPointerMove={move}
              onPointerUp={finish}
              onPointerCancel={cancel}
              onClickCapture={(ev) => {
                if (suppress.current && ev.detail) {
                  ev.stopPropagation();
                  suppress.current = false;
                }
              }}
              key={key}
              onClick={(ev) => {
                if (ev.target !== ev.currentTarget) return;
                const offset =
                  ev.clientY - ev.currentTarget.getBoundingClientRect().top;
                edit(
                  {
                    ...create("event", key),
                    time: format(
                      addMinutes(parseISO(key), Math.floor(offset / 12) * 15),
                      "HH:mm",
                    ),
                  },
                  { x: ev.clientX, y: ev.clientY },
                );
              }}
            >
              {preview?.date === key && (
                <div
                  className="ghost"
                  style={{
                    top: at(preview.time) * 0.8,
                    height: preview.duration * 0.8,
                  }}
                >
                  {preview.time} · {preview.duration} мин
                </div>
              )}
              {layout(entries, key).map(({ e, from, to, lane, count }) => {
                const date = parseISO(e.date + "T" + e.time);
                const showTime = (t: number) =>
                  t === 1440
                    ? "24:00"
                    : twelve
                      ? clock(parseISO("2000-01-01T" + timeAt(t)))
                      : timeAt(t);
                return (
                  <button
                    key={e.id}
                    data-id={e.id}
                    title={e.title}
                    className={"slot " + e.kind + (e.done ? " done" : "")}
                    style={{
                      ...eventStyle(e, calendars),
                      top: from * 0.8,
                      height: Math.max(10, (to - from) * 0.8 - 2),
                      width: `calc(${100 / count}% - 3px)`,
                      left: `${(100 * lane) / count}%`,
                    }}
                    onClick={(ev) => edit(e, { x: ev.clientX, y: ev.clientY })}
                  >
                    {e.date === key && at(e.time) + e.duration <= 1440 && (
                      <span className="resize" />
                    )}
                    {e.kind === "event" ? (
                      <span
                        className="blockTitle"
                        style={{
                          top: `clamp(1px, calc(var(--scroll,0px) - ${from * 0.8}px + 4px), ${Math.max(1, (to - from) * 0.8 - 33)}px)`,
                        }}
                      >
                        {e.title}
                        <br />
                        {showTime(from)}–{showTime(to)}
                      </span>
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
