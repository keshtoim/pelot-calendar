import { useRef } from "react";
import { Bold, Italic, Strikethrough, Link2, MapPin } from "lucide-react";
import type { Entry } from "./model";
import { palette } from "./calendars";
import { finishAt, span, minutes } from "./intervals";
export type End = { date: string; time: string };
export function EventDates({
  draft,
  edit,
  invalid,
  setInvalid,
}: {
  draft: Entry;
  edit: (e: Entry) => void;
  invalid?: End;
  setInvalid: (e?: End) => void;
}) {
  const end = invalid ?? finishAt(draft);
  const previous = useRef({ time: "09:00", duration: 60, days: 1 });
  function start(time: string) {
    setInvalid();
    if (!time && draft.time) {
      const days = Math.max(
        1,
        Math.ceil((draft.duration + minutes(draft.time)) / 1440),
      );
      if (days > 366) {
        setInvalid(finishAt(draft));
        return;
      }
      previous.current = { time: draft.time, duration: draft.duration, days };
      edit({
        ...draft,
        time: "",
        duration: days * 1440,
      });
    } else
      edit({
        ...draft,
        time,
        duration: draft.time
          ? draft.duration
          : Math.max(
              1,
              previous.current.duration +
                (Math.ceil(draft.duration / 1440) - previous.current.days) *
                  1440,
            ),
      });
  }
  function finish(v: End) {
    const duration = span(draft, v.date, v.time);
    if (!v.date || !(duration > 0 && duration <= 527040)) {
      setInvalid(v);
      return;
    }
    setInvalid();
    edit({ ...draft, duration });
  }
  return (
    <div className="eventDates">
      <label>
        <input
          type="checkbox"
          checked={!draft.time}
          onChange={(e) => start(e.target.checked ? "" : previous.current.time)}
        />
        Весь день
      </label>
      <div>
        <span>Начало</span>
        <input
          aria-label="Дата начала"
          type="date"
          required
          max="9998-12-31"
          value={draft.date}
          onChange={(e) => {
            setInvalid();
            edit({ ...draft, date: e.target.value });
          }}
        />
        <input
          type="time"
          aria-label="Начало"
          value={draft.time}
          onChange={(e) => start(e.target.value)}
        />
      </div>
      <div>
        <span>Конец</span>
        <input
          aria-label="Дата окончания"
          type="date"
          required
          min={draft.date}
          max="9999-12-31"
          value={end.date}
          onChange={(e) => finish({ ...end, date: e.target.value })}
        />
        {draft.time && (
          <input
            type="time"
            required
            aria-label="Окончание"
            value={end.time}
            onChange={(e) => finish({ ...end, time: e.target.value })}
          />
        )}
      </div>
      {draft.time && (
        <label>
          Длительность, мин
          <input
            type="number"
            aria-label="Длительность"
            required
            min={1}
            max={527040}
            value={draft.duration || ""}
            onChange={(e) => {
              setInvalid();
              edit({ ...draft, duration: Number(e.target.value) });
            }}
          />
        </label>
      )}
      {invalid && (
        <small role="alert">
          Окончание должно быть позже начала. Максимум — 366 дней.
        </small>
      )}
    </div>
  );
}
export function Description({ entry }: { entry: Entry }) {
  return (
    <span className="rich">
      {entry.format !== "markdown"
        ? entry.text
        : entry.text
            .split(/(\*\*[^*]+\*\*|_[^_]+_|~~[^~]+~~)/g)
            .map((s, i) =>
              i % 2 === 0 ? (
                s
              ) : s.startsWith("**") ? (
                <strong key={i}>{s.slice(2, -2)}</strong>
              ) : s.startsWith("_") ? (
                <em key={i}>{s.slice(1, -1)}</em>
              ) : (
                <s key={i}>{s.slice(2, -2)}</s>
              ),
            )}
    </span>
  );
}
export function EventOptions({
  entry,
  edit,
}: {
  entry: Entry;
  edit: (e: Entry) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  function wrap(mark: string) {
    const el = ref.current!;
    const { selectionStart: a, selectionEnd: b, value } = el;
    edit({
      ...entry,
      format: "markdown",
      text:
        value.slice(0, a) + mark + value.slice(a, b) + mark + value.slice(b),
    });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + mark.length, b + mark.length);
    });
  }
  return (
    <div className="eventOptions">
      <label>
        <MapPin />
        <input
          aria-label="Место"
          placeholder="Добавить место"
          value={entry.place ?? ""}
          onChange={(e) => edit({ ...entry, place: e.target.value })}
        />
      </label>
      <label>
        <Link2 />
        <input
          type="url"
          aria-label="Ссылка"
          placeholder="Ссылка на встречу"
          value={entry.link ?? ""}
          onChange={(e) =>
            edit({ ...entry, link: e.target.value || undefined })
          }
        />
      </label>
      <label>
        Занятость
        <select
          aria-label="Занятость"
          value={entry.busy === false ? "free" : "busy"}
          onChange={(e) => edit({ ...entry, busy: e.target.value === "busy" })}
        >
          <option value="busy">Занят</option>
          <option value="free">Свободен</option>
        </select>
      </label>
      <label>
        Цвет
        <select
          aria-label="Цвет мероприятия"
          value={entry.eventColor ?? ""}
          onChange={(e) =>
            edit({
              ...entry,
              eventColor:
                e.target.value === "" ? undefined : Number(e.target.value),
            })
          }
        >
          <option value="">Цвет календаря</option>
          {Object.keys(palette).map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div className="bar">
        {(
          [
            ["Жирный", "**", Bold],
            ["Курсив", "_", Italic],
            ["Зачёркнутый", "~~", Strikethrough],
          ] as const
        ).map(([name, m, Icon]) => (
          <button
            key={String(name)}
            type="button"
            title={String(name)}
            onClick={() => wrap(String(m))}
          >
            <Icon />
          </button>
        ))}
      </div>
      <textarea
        ref={ref}
        aria-label="Описание"
        placeholder="Описание"
        rows={5}
        value={entry.text}
        onChange={(e) => edit({ ...entry, text: e.target.value })}
      />
      {entry.format && <Description entry={entry} />}
    </div>
  );
}
