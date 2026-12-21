import { Component, type ReactNode } from "react";
import { Backup } from "./Backup";
import { useTasks } from "./Tasks";
import { useState, useEffect } from "react";
import { Sync } from "./Sync";
import { Week } from "./Week";
import { Menu, Settings, Cloud } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { createRoot } from "react-dom/client";
import {
  format,
  addMonths,
  startOfMonth,
  startOfWeek,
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
  const [sunday, setSunday] = useState(localStorage.weekStart === "sun"),
    [twelve, setTwelve] = useState(localStorage.clock === "12");
  const [mode, modeSet] = useState("Неделя"),
    [menu, setMenu] = useState(!matchMedia("(max-width:900px)").matches),
    [settings, config] = useState(false),
    [finding, find] = useState(false),
    [rail, panel] = useState(""),
    [hidden, hide] = useState<string[]>([]);
  const begin = (d: Date) => startOfWeek(d, { weekStartsOn: sunday ? 0 : 1 });
  const first = begin(startOfMonth(date));
  const dates =
    mode === "День"
      ? [date]
      : Array.from({ length: 7 }, (_, i) => addDays(begin(date), i));
  const move = (n: number) =>
    select(
      mode === "Месяц" ? addMonths(date, n) : addDays(date, n * dates.length),
    );
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const entries = Object.values(state.book)
    .filter((e) => !e.deleted && !e.archived)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const shown = entries.filter((e) => !hidden.includes(e.kind));
  const selected = shown.filter((e) => e.date === day(date));
  const [notice, notify] = useState<{ message: string; undo?: Entry }>();
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => notify(undefined), 4000);
    return () => clearTimeout(id);
  }, [notice]);
  async function apply(next: State) {
    await save(next);
    setState(next);
  }
  async function change(e: Entry, undo = false) {
    const next = { ...state, book: { ...state.book, [e.id]: e } };
    try {
      setState(next);
      await save(next);
      const previous = state.book[e.id];
      notify(undefined);
      if (previous && !undo) {
        const message = e.deleted
          ? "Запись удалена"
          : e.archived && !previous.archived
            ? "Запись в архиве"
            : e.done && !previous.done
              ? "Задача выполнена"
              : previous.date !== e.date ||
                  previous.time !== e.time ||
                  previous.duration !== e.duration
                ? "Время изменено"
                : "";
        if (message) notify({ message, undo: previous });
      }
      edit(undefined);
    } catch {
      setState(state);
      notify({ message: "Не удалось сохранить. Проверьте свободное место." });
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
  const calendar = view === "event";
  const lists = useTasks(
    Object.values(state.book),
    state.lists,
    (lists) =>
      void apply({ ...state, lists }).catch(() =>
        notify({ message: "Ошибка записи" }),
      ),
    archive,
    toggle,
    edit,
    change,
    now,
    twelve,
    () => {
      if (matchMedia("(max-width:900px)").matches) setMenu(false);
    },
  );
  function go(kind: Entry["kind"]) {
    show(kind);
    search("");
    find(false);
    toggle(false);
    filter("");
    panel("");
    if (matchMedia("(max-width:900px)").matches) setMenu(false);
  }
  return (
    <>
      <header>
        <div className="brand">
          <button title="Меню" onClick={() => setMenu(!menu)}>
            <Menu />
          </button>
          <img src="./favicon.svg" width="30" />
          <span>Pelot Calendar</span>
        </div>
        {!calendar && !finding && (
          <strong className="mobileHeading">
            {view === "task" ? "Задачи" : "Заметки"}
          </strong>
        )}
        {finding ? (
          <label>
            <Search />
            <input
              autoFocus
              type="search"
              placeholder="Поиск"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <button
              title="Закрыть поиск"
              onClick={() => {
                find(false);
                search("");
              }}
            >
              <X />
            </button>
          </label>
        ) : (
          <>
            {calendar && (
              <>
                <button
                  className="outline todayBtn"
                  onClick={() => select(new Date())}
                >
                  Сегодня
                </button>
                <button title="Назад" onClick={() => move(-1)}>
                  <ChevronLeft />
                </button>
                <button title="Вперёд" onClick={() => move(1)}>
                  <ChevronRight />
                </button>
                <h1>{label(date, "LLLL yyyy")}</h1>
              </>
            )}
            <button className="search" title="Поиск" onClick={() => find(true)}>
              <Search />
            </button>
            <button title="Настройки" onClick={() => config(true)}>
              <Settings />
            </button>
            {calendar && (
              <select
                aria-label="Режим"
                className="outline"
                value={mode}
                onChange={(e) => modeSet(e.target.value)}
              >
                {["День", "Неделя", "Месяц"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
          </>
        )}
        <nav>
          {tabs.map(([kind, name, Icon]) => (
            <button
              key={kind}
              title={name}
              className={view === kind ? "active" : ""}
              onClick={() => go(kind)}
            >
              <Icon />
              <span>{name}</span>
            </button>
          ))}
        </nav>
        <button
          className="primary"
          onClick={() => edit(create(view, calendar ? day(date) : ""))}
        >
          <Plus />
          <span>Создать</span>
        </button>
      </header>
      <main>
        {menu && (
          <>
            <div className="shade" onClick={() => setMenu(false)} />
            <aside>
              {calendar ? (
                <>
                  <div className="bar">
                    <h3>{label(date, "LLLL yyyy")}</h3>
                    <button
                      title="Предыдущий месяц"
                      onClick={() => select(addMonths(date, -1))}
                    >
                      <ChevronLeft />
                    </button>
                    <button
                      title="Следующий месяц"
                      onClick={() => select(addMonths(date, 1))}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                  <div className="mini">
                    {days.slice(0, 7).map((d) => (
                      <small key={day(d)}>{label(d, "EEEEEE")}</small>
                    ))}
                    {days.map((d) => (
                      <button
                        key={day(d)}
                        className={
                          day(d) === day(now)
                            ? "today"
                            : day(d) === day(date)
                              ? "active"
                              : !isSameMonth(d, date)
                                ? "muted"
                                : ""
                        }
                        onClick={() => {
                          select(d);
                          go("event");
                        }}
                      >
                        {d.getDate()}
                      </button>
                    ))}
                  </div>
                  <details open>
                    <summary>Мои календари</summary>
                    {tabs.map(([kind, name]) => (
                      <label key={kind}>
                        <input
                          type="checkbox"
                          checked={!hidden.includes(kind)}
                          onChange={() =>
                            hide(
                              hidden.includes(kind)
                                ? hidden.filter((k) => k !== kind)
                                : [...hidden, kind],
                            )
                          }
                        />
                        {kind === "event" ? "События" : name}
                      </label>
                    ))}
                  </details>
                  <h3>{label(date, "d MMMM, EEE")}</h3>
                  {selected.map(card)}
                </>
              ) : view === "task" ? (
                lists.sidebar
              ) : (
                <h2>Заметки</h2>
              )}
              <button onClick={() => openSync(true)}>
                <Cloud />
                Синхронизация
              </button>
            </aside>
          </>
        )}
        <article
          className={
            calendar && !query && mode !== "Месяц"
              ? "timeline"
              : view === "task" && !query
                ? "board"
                : ""
          }
        >
          {query ? (
            <>
              <h2>Результаты поиска</h2>
              {results.length ? results.map(card) : <p>Ничего не найдено</p>}
            </>
          ) : view === "task" ? (
            lists.board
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
          ) : mode !== "Месяц" ? (
            <Week
              dates={dates}
              entries={shown}
              now={now}
              twelve={twelve}
              edit={edit}
              select={(d) => {
                select(d);
                modeSet("День");
              }}
            />
          ) : (
            <>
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
                      {shown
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
        {rail && (
          <section>
            <div className="bar">
              <h2>{rail === "task" ? "Задачи" : "Заметки"}</h2>
              <button title="Закрыть панель" onClick={() => panel("")}>
                <X />
              </button>
            </div>
            <button
              onClick={() => edit(create(rail === "task" ? "task" : "note"))}
            >
              <Plus />
              Добавить
            </button>
            {entries.filter((e) => e.kind === rail).map(card)}
          </section>
        )}
        <div className="rail">
          {tabs.slice(1).map(([kind, name, Icon]) => (
            <button
              key={kind}
              title={"Панель: " + name}
              className={rail === kind ? "active" : ""}
              onClick={() => panel(rail === kind ? "" : kind)}
            >
              <Icon />
            </button>
          ))}
          <button title="Синхронизация" onClick={() => openSync(true)}>
            <Cloud />
          </button>
        </div>
      </main>
      {settings && (
        <div className="veil">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              config(false);
            }}
          >
            <h2>Настройки</h2>
            <Backup state={state} apply={apply} />
            <label>
              Начало недели
              <select
                value={sunday ? "sun" : "mon"}
                onChange={(e) => {
                  localStorage.weekStart = e.target.value;
                  setSunday(e.target.value === "sun");
                }}
              >
                <option value="mon">Понедельник</option>
                <option value="sun">Воскресенье</option>
              </select>
            </label>
            <label>
              Время
              <select
                value={twelve ? "12" : "24"}
                onChange={(e) => {
                  localStorage.clock = e.target.value;
                  setTwelve(e.target.value === "12");
                }}
              >
                <option>24</option>
                <option>12</option>
              </select>
            </label>
            <button className="primary">Готово</button>
          </form>
        </div>
      )}
      {notice && (
        <div role="status" className="snack">
          {notice.message}
          {notice.undo && (
            <button onClick={() => notice.undo && change(notice.undo, true)}>
              Отменить
            </button>
          )}
        </div>
      )}
      {sync && (
        <Sync
          state={state}
          close={(next) => {
            setState(next);
            openSync(false);
            if (next !== state) notify({ message: "Синхронизация завершена" });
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
                list={draft.kind === "task" ? "lists" : undefined}
                placeholder={draft.kind === "note" ? "Ярлык" : "Список"}
                value={draft.group}
                onChange={(e) => edit({ ...draft, group: e.target.value })}
              />
            )}
            <datalist id="lists">
              {lists.groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </datalist>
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
                    void change({ ...state.book[draft.id], deleted: true });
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
class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main role="alert">
        <p>Не удалось отобразить календарь. Данные не удалены.</p>
        <button onClick={() => location.reload()}>Перезагрузить</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
const root = createRoot(document.getElementById("root")!);
load()
  .then((initial) =>
    root.render(
      <Boundary>
        <App initial={initial} />
      </Boundary>,
    ),
  )
  .catch(() => root.render("Не удалось открыть локальную базу"));
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  !Capacitor.isNativePlatform()
)
  void navigator.serviceWorker.register("./sw.js");
