import { ScopeDialog } from "./RepeatFields";
import { expand, instance, revise, type Scope } from "./series";
import { Description } from "./EventFields";
import { occurs } from "./intervals";
import { dayMarks, eventStyle } from "./calendarStyles";
import { CalendarMenu } from "./CalendarMenu";
import { calendarOf, updateCalendar } from "./calendars";
import { Overview } from "./Overview";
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
import { Editor } from "./Editor";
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
  const [anchor, position] = useState<{ x: number; y: number }>();
  useEffect(() => {
    if (!draft) position(undefined);
  }, [draft]);
  const [sync, openSync] = useState(false);
  const [now, tick] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => tick(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const [sunday, setSunday] = useState(localStorage.weekStart === "sun"),
    [twelve, setTwelve] = useState(localStorage.clock === "12");
  const [mode, modeSet] = useState("Неделя"),
    [menu, setMenu] = useState(!matchMedia("(max-width:1199px)").matches),
    [settings, config] = useState(false),
    [finding, find] = useState(false),
    [rail, panel] = useState(""),
    [hidden, hide] = useState<string[]>(() => {
      try {
        const ids = JSON.parse(localStorage.pelotHidden ?? "[]");
        return Array.isArray(ids) ? ids : [];
      } catch {
        return [];
      }
    });
  useEffect(() => {
    localStorage.pelotHidden = JSON.stringify(hidden);
  }, [hidden]);
  const [theme, setTheme] = useState(localStorage.pelotTheme || "system");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.pelotTheme = theme;
  }, [theme]);
  useEffect(() => {
    const media = matchMedia("(min-width:1200px)");
    const resize = () => setMenu(media.matches);
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const [scrollKey, jump] = useState(0);
  const today = () => {
    select(new Date());
    jump((v) => v + 1);
  };
  const overview = mode === "Год" || mode === "Расписание";
  const begin = (d: Date) => startOfWeek(d, { weekStartsOn: sunday ? 0 : 1 });
  const first = begin(startOfMonth(date));
  const dates =
    mode === "День"
      ? [date]
      : mode === "3 дня" || mode === "4 дня"
        ? Array.from({ length: parseInt(mode) }, (_, i) => addDays(date, i))
        : Array.from({ length: 7 }, (_, i) => addDays(begin(date), i));
  const move = (n: number) =>
    select(
      mode === "Год"
        ? addMonths(date, 12 * n)
        : mode === "Месяц"
          ? addMonths(date, n)
          : addDays(date, n * dates.length),
    );
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const [pending, askScope] = useState<Entry>();
  const yearly = mode === "Год" || !!query;
  const entries = expand(
    state.book,
    yearly ? `${date.getFullYear()}-01-01` : day(first),
    yearly ? `${date.getFullYear()}-12-31` : day(addDays(first, 48)),
  ).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const shown = entries.filter(
    (e) =>
      !hidden.includes(
        e.kind === "event" ? calendarOf(e, state.calendars).id : e.kind,
      ),
  );
  const marks = dayMarks(shown, state.calendars);
  function startEntry(e: Entry) {
    if (
      e.kind === "event" &&
      !instance(state.book, e.id) &&
      hidden.includes("personal")
    ) {
      const other = Object.values(state.calendars).find(
        (c) => !c.deleted && !hidden.includes(c.id),
      );
      if (other) e = { ...e, calendarId: other.id };
    }
    edit(e);
  }
  const selected = shown.filter((e) => occurs(e, day(date)));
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
  async function saveSeries(scope: Scope) {
    if (!pending) return;
    try {
      const book = revise(state.book, pending, scope);
      await apply({ ...state, book });
      askScope(undefined);
      edit(undefined);
      notify({
        message: pending.deleted
          ? "Мероприятия удалены"
          : "Изменения сохранены",
      });
    } catch {
      askScope(undefined);
      notify({ message: "Не удалось сохранить серию" });
    }
  }
  async function change(e: Entry, undo = false) {
    if (e.id.includes("@")) {
      askScope(e);
      return;
    }
    const next = { ...state, book: { ...state.book, [e.id]: e } };
    try {
      setState(next);
      await save(next);
      const previous = state.book[e.id];
      if (
        e.kind === "event" &&
        !e.deleted &&
        (!previous || previous.calendarId !== e.calendarId)
      )
        hide((ids) =>
          ids.filter((id) => id !== calendarOf(e, state.calendars).id),
        );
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
    [e.title, e.text, e.group, e.place, e.link]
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
        <button
          className="item"
          style={eventStyle(e, state.calendars)}
          onClick={() => edit(e)}
        >
          <strong style={{ textDecoration: e.done ? "line-through" : "" }}>
            {e.time} {e.title}
          </strong>
          <small>
            {e.date}{" "}
            {e.kind === "event"
              ? calendarOf(e, state.calendars).title
              : e.group}
          </small>
          {e.text && (
            <small>
              <Description entry={e} />
            </small>
          )}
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
      if (matchMedia("(max-width:1199px)").matches) setMenu(false);
    },
  );
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        draft ||
        settings ||
        sync ||
        finding ||
        document.querySelector("dialog[open]") ||
        (e.target instanceof HTMLElement &&
          e.target.closest("textarea,input,select,[contenteditable=true]"))
      )
        return;
      if (e.ctrlKey && e.code === "KeyZ" && notice?.undo) {
        e.preventDefault();
        void change(notice.undo, true);
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.code === "KeyC")
        startEntry(create(view, calendar ? day(date) : ""));
      else if (e.code === "Slash") {
        e.preventDefault();
        find(true);
      } else if (calendar) {
        switch (e.code) {
          case "KeyT":
            today();
            break;
          case "KeyD":
            modeSet("День");
            break;
          case "KeyW":
            modeSet("Неделя");
            break;
          case "KeyM":
            modeSet("Месяц");
            break;
          case "ArrowLeft":
            move(-1);
            break;
          case "ArrowRight":
            move(1);
            break;
        }
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function go(kind: Entry["kind"]) {
    show(kind);
    search("");
    find(false);
    toggle(false);
    filter("");
    panel("");
    if (matchMedia("(max-width:1199px)").matches) setMenu(false);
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
                <button className="outline todayBtn" onClick={today}>
                  Сегодня
                </button>
                <button title="Назад" onClick={() => move(-1)}>
                  <ChevronLeft />
                </button>
                <button title="Вперёд" onClick={() => move(1)}>
                  <ChevronRight />
                </button>
                <h1>{label(date, mode === "Год" ? "yyyy" : "LLLL yyyy")}</h1>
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
                {[
                  "День",
                  "3 дня",
                  "4 дня",
                  "Неделя",
                  "Месяц",
                  "Год",
                  "Расписание",
                ].map((x) => (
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
          onClick={() => startEntry(create(view, calendar ? day(date) : ""))}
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
                        data-mark={marks.has(day(d))}
                        style={marks.get(day(d))}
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
                  <CalendarMenu
                    items={state.calendars}
                    hidden={hidden}
                    hide={hide}
                    apply={async (c) => {
                      await apply({
                        ...state,
                        ...updateCalendar(state.book, state.calendars, c),
                      });
                      notify(undefined);
                    }}
                  />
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
            calendar && !query && !overview && mode !== "Месяц"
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
          ) : overview ? (
            <Overview
              calendars={state.calendars}
              year={mode === "Год"}
              now={now}
              date={date}
              sunday={sunday}
              entries={shown}
              open={(d) => {
                select(d);
                modeSet("День");
              }}
              edit={edit}
              twelve={twelve}
            />
          ) : mode !== "Месяц" ? (
            <Week
              calendars={state.calendars}
              key={scrollKey}
              change={change}
              dates={dates}
              entries={shown}
              now={now}
              twelve={twelve}
              edit={(e, point) => {
                position(point);
                startEntry(e);
              }}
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
                      onDoubleClick={() => startEntry(create("event", key))}
                    >
                      <button
                        className={key === day(now) ? "today" : ""}
                        aria-label={key}
                        onClick={() => select(d)}
                      >
                        {d.getDate()}
                      </button>
                      {shown
                        .filter((e) => occurs(e, key))
                        .map((e) => (
                          <button
                            className={"chip " + e.kind}
                            style={eventStyle(e, state.calendars)}
                            key={e.id}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              edit(e);
                            }}
                          >
                            {e.date === key ? e.time : "↪"} {e.title}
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
            <label>
              Тема
              <select value={theme} onChange={(e) => setTheme(e.target.value)}>
                <option value="system">Системная</option>
                <option value="light">Светлая</option>
                <option value="dark">Тёмная</option>
              </select>
            </label>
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
      {pending && (
        <ScopeDialog
          entry={pending}
          root={state.book[pending.id.split("@")[0]]}
          close={() => askScope(undefined)}
          save={saveSeries}
        />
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
        <Editor
          calendars={state.calendars}
          key={draft.id}
          draft={draft}
          original={instance(state.book, draft.id)}
          groups={lists.groups}
          edit={edit}
          change={change}
          calendar={calendar}
          twelve={twelve}
          anchor={anchor}
        />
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
