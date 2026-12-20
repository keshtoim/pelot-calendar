import { useState, useEffect } from "react";
import { Sync } from "./Sync";
import { Cloud } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { createRoot } from "react-dom/client";
import {
  format,
  addMonths,
  startOfMonth,
  startOfISOWeek,
  addDays,
  isSameMonth,
} from "date-fns";
import { ru } from "date-fns/locale";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  X,
  Search,
  CalendarDays,
  ListChecks,
  StickyNote,
  Star,
  Pin,
} from "lucide-react";
import { create, type Entry } from "./model";
import { load, save, type State } from "./store";
import "./style.css";
const day = (d: Date) => format(d, "yyyy-MM-dd");
const label = (d: Date, pattern: string) => format(d, pattern, { locale: ru });
const names = { event: "Событие", task: "Задача", note: "Заметка" };
function App({ initial }: { initial: State }) {
  const [state, setState] = useState(initial),
    [date, select] = useState(new Date()),
    [draft, edit] = useState<Entry>(),
    [query, search] = useState("");
  const [view, show] = useState<Entry["kind"]>("event"),
    [archive, toggle] = useState(false),
    [group, filter] = useState("");
  const tabs = [
    ["event", "Календарь", CalendarDays],
    ["task", "Задачи", ListChecks],
    ["note", "Заметки", StickyNote],
  ] as const;
  const [sync, openSync] = useState(false);
  const [now, tick] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => tick(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const first = startOfISOWeek(startOfMonth(date));
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const entries = Object.values(state.book)
    .filter((e) => !e.deleted && !e.archived)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const selected = entries.filter((e) => e.date === day(date));
  async function change(e: Entry) {
    const next = { ...state, book: { ...state.book, [e.id]: e } };
    try {
      setState(next);
      await save(next);
      edit(undefined);
    } catch {
      setState(state);
      alert("Не удалось сохранить. Проверьте свободное место.");
    }
  }
  const results = entries.filter((e) =>
    [e.title, e.text, e.group]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const items = Object.values(state.book).filter(
    (e) => !e.deleted && e.kind === view && e.archived === archive,
  );
  const visible = items
    .filter((e) => !group || group === e.group)
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        Number(b.pinned) - Number(a.pinned) ||
        (a.date || "z").localeCompare(b.date || "z"),
    );
  function card(e: Entry) {
    return (
      <div key={e.id} className={"row tone" + e.color}>
        {e.kind === "task" && (
          <input
            aria-label="Выполнено"
            type="checkbox"
            checked={e.done}
            onChange={() => change({ ...e, done: !e.done })}
          />
        )}
        <button className="item" onClick={() => edit(e)}>
          <strong style={{ textDecoration: e.done ? "line-through" : "" }}>
            {e.time} {e.title}
          </strong>
          <small>
            {e.date} {e.group}
          </small>
          {e.text && <small>{e.text}</small>}
        </button>
        {e.kind !== "event" && (
          <button
            title="Закрепить"
            onClick={() => change({ ...e, pinned: !e.pinned })}
          >
            {e.kind === "note" ? (
              <Pin size={17} fill={e.pinned ? "currentColor" : "none"} />
            ) : (
              <Star size={17} fill={e.pinned ? "currentColor" : "none"} />
            )}
          </button>
        )}
      </div>
    );
  }
  return (
    <>
      <header>
        <b>
          <img src="./favicon.svg" width="32" />
          Pelot Calendar
        </b>
        <label>
          <Search size={18} />
          <input
            type="search"
            placeholder="Поиск"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <button title="Синхронизация" onClick={() => openSync(true)}>
          <Cloud />
        </button>
        <button
          className="primary"
          onClick={() => edit(create(view, view === "event" ? day(date) : ""))}
        >
          <Plus /> <span>Создать</span>
        </button>
      </header>
      <main>
        <aside>
          <nav>
            {tabs.map(([kind, name, Icon]) => (
              <button
                key={kind}
                className={view === kind ? "active" : ""}
                onClick={() => {
                  show(kind);
                  search("");
                  toggle(false);
                  filter("");
                }}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <section>
            <small>ПЛАН НА ДЕНЬ</small>
            <h2>{label(date, "d MMMM, EEE")}</h2>
            {selected.map(card)}
            {!selected.length && <p>На этот день планов нет</p>}
            <button onClick={() => edit(create("event", day(date)))}>
              <Plus size={17} />
              Событие
            </button>
          </section>
        </aside>
        <article>
          {query ? (
            <>
              <h2>Результаты поиска</h2>
              {results.length ? results.map(card) : <p>Ничего не найдено</p>}
            </>
          ) : view !== "event" ? (
            <>
              <div className="bar">
                <h1>{view === "note" ? "Заметки" : "Задачи"}</h1>
                <button
                  className={archive ? "active" : ""}
                  onClick={() => {
                    toggle(!archive);
                    filter("");
                  }}
                >
                  Архив
                </button>
              </div>
              <div className="filters">
                {[
                  "",
                  ...new Set(items.map((e) => e.group).filter(Boolean)),
                ].map((g) => (
                  <button
                    className={group === g ? "active" : ""}
                    key={g}
                    onClick={() => filter(g)}
                  >
                    {g || "Все"}
                  </button>
                ))}
              </div>
              <div className={view === "note" ? "notes" : "tasks"}>
                {visible.map(card)}
              </div>
              {!visible.length && (
                <p>
                  {archive
                    ? "Архив пуст"
                    : "Здесь пока пусто. Нажмите «+», чтобы добавить запись."}
                </p>
              )}
            </>
          ) : (
            <>
              <div className="bar">
                <h1>{label(date, "LLLL yyyy")}</h1>
                <button
                  title="Назад"
                  onClick={() => select(addMonths(date, -1))}
                >
                  <ChevronLeft />
                </button>
                <button
                  title="Вперёд"
                  onClick={() => select(addMonths(date, 1))}
                >
                  <ChevronRight />
                </button>
                <button className="outline" onClick={() => select(new Date())}>
                  Сегодня
                </button>
              </div>
              <div className="grid">
                {days.slice(0, 7).map((d) => (
                  <small key={day(d)}>{label(d, "EEEEEE")}</small>
                ))}
                {days.map((d) => {
                  const key = day(d);
                  return (
                    <div
                      key={key}
                      className={
                        "cell " +
                        (isSameMonth(d, date) ? "" : "muted ") +
                        (key === day(date) ? "chosen" : "")
                      }
                      onClick={() => select(d)}
                      onDoubleClick={() => edit(create("event", key))}
                    >
                      <button
                        className={key === day(now) ? "today" : ""}
                        aria-label={key}
                        onClick={() => select(d)}
                      >
                        {d.getDate()}
                      </button>
                      {entries
                        .filter((e) => e.date === key)
                        .map((e) => (
                          <button
                            className="chip"
                            key={e.id}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              edit(e);
                            }}
                          >
                            {e.time} {e.title}
                          </button>
                        ))}
                    </div>
                  );
                })}
              </div>
              <div className="mobile">{selected.map(card)}</div>
            </>
          )}
        </article>
      </main>
      {sync && (
        <Sync
          state={state}
          close={(next) => {
            setState(next);
            openSync(false);
            if (next !== state) alert("Синхронизация завершена");
          }}
        />
      )}
      {draft && (
        <div className="veil">
          <form
            onKeyDown={(e) => {
              if (e.key === "Escape") edit(undefined);
            }}
            onSubmit={(ev) => {
              ev.preventDefault();
              if (draft.title.trim())
                void change({ ...draft, title: draft.title.trim() });
            }}
          >
            <div className="bar">
              <h2>{names[draft.kind]}</h2>
              <button
                type="button"
                title="Закрыть"
                onClick={() => edit(undefined)}
              >
                <X />
              </button>
            </div>
            <input
              required
              autoFocus
              placeholder="Название"
              value={draft.title}
              onChange={(e) => edit({ ...draft, title: e.target.value })}
            />
            <div className="bar">
              <input
                type="date"
                required={draft.kind === "event"}
                value={draft.date}
                onChange={(e) => edit({ ...draft, date: e.target.value })}
              />
              <input
                type="time"
                value={draft.time}
                onChange={(e) => edit({ ...draft, time: e.target.value })}
              />
            </div>
            {draft.kind !== "event" && (
              <input
                placeholder={draft.kind === "note" ? "Ярлык" : "Список"}
                value={draft.group}
                onChange={(e) => edit({ ...draft, group: e.target.value })}
              />
            )}
            <textarea
              placeholder="Описание"
              rows={5}
              value={draft.text}
              onChange={(e) => edit({ ...draft, text: e.target.value })}
            />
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
              {state.book[draft.id] && (
                <button
                  title="Удалить"
                  type="button"
                  onClick={() => {
                    if (confirm("Удалить запись?"))
                      void change({ ...draft, deleted: true });
                  }}
                >
                  <Trash2 />
                </button>
              )}
              <button className="primary" disabled={!draft.title.trim()}>
                Сохранить
              </button>
            </footer>
          </form>
        </div>
      )}
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
load()
  .then((initial) => root.render(<App initial={initial} />))
  .catch(() => root.render("Не удалось открыть локальную базу"));
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  !Capacitor.isNativePlatform()
)
  void navigator.serviceWorker.register("./sw.js");
