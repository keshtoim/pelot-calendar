import { datesFor } from "./repeat";
import { RepeatFields, summary } from "./RepeatFields";
import { EventDates, EventOptions, Description, type End } from "./EventFields";
import { finishAt } from "./intervals";
import { z } from "zod";
import { calendarOf, personal, type Registry } from "./calendars";
import { eventStyle } from "./calendarStyles";
import { useState } from "react";
import { Clock, X, Trash2, Pencil, Copy } from "lucide-react";
import { format, parseISO, addMinutes } from "date-fns";
import { ru } from "date-fns/locale";
import type { Entry } from "./model";
const names = { event: "Мероприятие", task: "Задача", note: "Заметка" };
export function Editor({
  calendars,
  draft,
  original,
  edit,
  change,
  groups,
  calendar,
  twelve,
  anchor,
}: {
  calendars: Registry;
  draft: Entry;
  original?: Entry;
  edit: (v?: Entry) => void;
  change: (v: Entry) => Promise<void>;
  groups: string[];
  calendar: boolean;
  twelve: boolean;
  anchor?: { x: number; y: number };
}) {
  const [details, view] = useState(!!original && draft.kind === "event");
  const [full, expand] = useState(false),
    [invalid, setInvalid] = useState<End>();
  const event = draft.kind === "event",
    extended = event && full;
  const linkError =
    event &&
    !!draft.link &&
    !z.url({ protocol: /^https?$/ }).safeParse(draft.link).success;
  const emptySeries =
    event &&
    draft.repeat &&
    draft.date &&
    draft.repeat.step > 0 &&
    draft.repeat.until &&
    draft.repeat.until >= draft.date &&
    datesFor(draft, draft.date, draft.repeat.until).next().done;
  const final = finishAt(draft);
  const dirty = original
    ? JSON.stringify(original) !== JSON.stringify(draft)
    : !!(draft.title || draft.text || draft.place || draft.link || full);
  const date = parseISO(draft.date + "T" + (draft.time || "00:00"));
  const pattern = twelve ? "h:mm a" : "HH:mm";
  const end =
    draft.time && draft.date
      ? format(addMinutes(date, draft.duration), pattern)
      : "";
  const position = anchor
    ? {
        left: Math.max(
          10,
          anchor.x + 464 < innerWidth ? anchor.x + 14 : anchor.x - 454,
        ),
        top: Math.max(
          8,
          Math.min(anchor.y - 70, innerHeight - (details ? 400 : 690)),
        ),
      }
    : undefined;
  if (details)
    return (
      <div
        className="veil editor"
        onClick={(e) => {
          if (e.target === e.currentTarget) edit(undefined);
        }}
      >
        <form
          role="dialog"
          aria-label="Просмотр"
          style={position}
          onSubmit={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === "Escape") edit(undefined);
          }}
        >
          <footer>
            <button autoFocus title="Редактировать" onClick={() => view(false)}>
              <Pencil />
            </button>
            <button
              title="Создать копию"
              onClick={() =>
                edit({
                  ...draft,
                  id: crypto.randomUUID(),
                  repeat: undefined,
                  exceptions: undefined,
                })
              }
            >
              <Copy />
            </button>
            <button
              title="Удалить"
              onClick={() => change({ ...draft, deleted: true })}
            >
              <Trash2 />
            </button>
            <button title="Закрыть" onClick={() => edit(undefined)}>
              <X />
            </button>
          </footer>
          <h2>{draft.title}</h2>
          {draft.repeat && <small>{summary(draft.repeat)}</small>}
          <div className="calendarName" style={eventStyle(draft, calendars)}>
            {calendarOf(draft, calendars).title}
          </div>
          <div className="bar">
            <Clock />
            {format(date, "EEEE, d MMMM", { locale: ru })} ·{" "}
            {draft.time ? format(date, pattern) : "Весь день"}
            {final.date !== draft.date
              ? " – " +
                format(parseISO(final.date), "d MMMM yyyy", { locale: ru })
              : draft.time
                ? " – "
                : ""}
            {draft.time &&
              " " + format(parseISO(final.date + "T" + final.time), pattern)}
          </div>
          {draft.place && <div>{draft.place}</div>}
          {draft.link && !linkError && (
            <a href={draft.link} target="_blank" rel="noopener noreferrer">
              {draft.link}
            </a>
          )}
          <small>{draft.busy === false ? "Свободен" : "Занят"}</small>
          {draft.text && <Description entry={draft} />}
        </form>
      </div>
    );
  return (
    <div
      className={"veil editor" + (extended ? " expanded" : "")}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !dirty) edit(undefined);
      }}
    >
      <form
        role="dialog"
        aria-label={names[draft.kind]}
        style={extended ? undefined : position}
        onKeyDown={(e) => {
          if (e.key === "Escape") extended ? expand(false) : edit(undefined);
        }}
        onSubmit={(ev) => {
          ev.preventDefault();
          if (event && (invalid || linkError || emptySeries)) return;
          if (draft.title.trim() || draft.kind === "event")
            void change({
              ...draft,
              title: draft.title.trim() || "(Без названия)",
            });
        }}
      >
        <div className="bar">
          <h2>{names[draft.kind]}</h2>
          {!extended && !original && calendar && draft.kind !== "note" && (
            <button
              type="button"
              className="switchKind"
              onClick={() => {
                setInvalid(undefined);
                edit({
                  ...draft,
                  kind: draft.kind === "task" ? "event" : "task",
                  duration: !draft.time ? 60 : Math.min(1440, draft.duration),
                  calendarId: undefined,
                  eventColor: undefined,
                  place: undefined,
                  link: undefined,
                  busy: undefined,
                  format: undefined,
                  repeat: undefined,
                });
              }}
            >
              {draft.kind === "task" ? "Мероприятие" : "Задача"}
            </button>
          )}
          <button type="button" title="Закрыть" onClick={() => edit(undefined)}>
            <X />
          </button>
        </div>
        <input
          required={draft.kind !== "event"}
          autoFocus
          className="headingInput"
          placeholder="Название"
          value={draft.title}
          onChange={(e) => edit({ ...draft, title: e.target.value })}
        />
        {event ? (
          <EventDates
            draft={draft}
            edit={edit}
            invalid={invalid}
            setInvalid={setInvalid}
          />
        ) : (
          <div className="bar">
            <Clock />
            <input
              aria-label="Дата"
              type="date"
              required={false}
              value={draft.date}
              onChange={(e) => edit({ ...draft, date: e.target.value })}
            />
            <input
              aria-label="Начало"
              type="time"
              value={draft.time}
              onChange={(e) => edit({ ...draft, time: e.target.value })}
            />
          </div>
        )}
        {event && <RepeatFields entry={draft} edit={edit} />}
        {emptySeries && (
          <small role="alert">
            В выбранном диапазоне нет встреч. Измените дни или конец серии.
          </small>
        )}
        {draft.kind === "task" && draft.time && (
          <label>
            Длительность, мин
            <input
              aria-label="Длительность"
              type="number"
              min="1"
              max="1440"
              required
              value={draft.duration || ""}
              onChange={(e) =>
                edit({ ...draft, duration: Number(e.target.value) })
              }
            />
            <span>{end}</span>
          </label>
        )}
        {draft.kind !== "event" && (
          <input
            list={draft.kind === "task" ? "lists" : undefined}
            placeholder={draft.kind === "note" ? "Ярлык" : "Список"}
            value={draft.group}
            onChange={(e) => edit({ ...draft, group: e.target.value })}
          />
        )}
        <datalist id="lists">
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </datalist>
        {draft.kind === "event" && (
          <label className="calendarName" style={eventStyle(draft, calendars)}>
            Календарь
            <select
              aria-label="Календарь мероприятия"
              value={calendarOf(draft, calendars).id}
              onChange={(e) =>
                edit({
                  ...draft,
                  calendarId:
                    e.target.value === personal ? undefined : e.target.value,
                })
              }
            >
              {Object.values(calendars)
                .filter((c) => !c.deleted)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
            </select>
          </label>
        )}
        {extended ? (
          <EventOptions entry={draft} edit={edit} />
        ) : (
          <textarea
            placeholder="Описание"
            rows={3}
            value={draft.text}
            onChange={(e) => edit({ ...draft, text: e.target.value })}
          />
        )}
        {linkError && (
          <small role="alert">Введите ссылку с https:// или http://</small>
        )}
        {draft.kind !== "event" && (
          <div className="bar">
            <select
              aria-label="Цвет"
              value={draft.color}
              onChange={(e) =>
                edit({ ...draft, color: Number(e.target.value) })
              }
            >
              {["Без цвета", "Мята", "Персик", "Лаванда"].map((s, i) => (
                <option key={s} value={i}>
                  {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => edit({ ...draft, archived: !draft.archived })}
            >
              {draft.archived ? "Вернуть" : "В архив"}
            </button>
          </div>
        )}
        <footer>
          {event && (
            <button type="button" onClick={() => expand(!full)}>
              {extended ? "Свернуть" : "Другие параметры"}
            </button>
          )}
          {original && (
            <button
              title="Удалить"
              type="button"
              onClick={() => {
                void change({ ...original, deleted: true });
              }}
            >
              <Trash2 />
            </button>
          )}
          <button
            className="primary"
            disabled={
              event
                ? !!invalid || linkError || !!emptySeries
                : !draft.title.trim()
            }
          >
            Сохранить
          </button>
        </footer>
      </form>
    </div>
  );
}
