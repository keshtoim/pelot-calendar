import { useState, useEffect } from "react";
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
      await save(next);
      setState(next);
      edit(undefined);
    } catch {
      alert("Не удалось сохранить. Проверьте свободное место.");
    }
  }
  const results = entries.filter((e) =>
    [e.title, e.text, e.group]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  function card(e: Entry) {
    return (
      <button key={e.id} className="item" onClick={() => edit(e)}>
        <strong>
          {e.time} {e.title}
        </strong>
        <small>
          {e.date} {e.text}
        </small>
      </button>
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
        <button
          className="primary"
          onClick={() => edit(create("event", day(date)))}
        >
          <Plus /> <span>Создать</span>
        </button>
      </header>
      <main>
        <aside>
          <nav>
            <button className="active" onClick={() => search("")}>
              <CalendarDays />
              Календарь
            </button>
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
                required
                value={draft.date}
                onChange={(e) => edit({ ...draft, date: e.target.value })}
              />
              <input
                type="time"
                value={draft.time}
                onChange={(e) => edit({ ...draft, time: e.target.value })}
              />
            </div>
            <textarea
              placeholder="Описание"
              rows={5}
              value={draft.text}
              onChange={(e) => edit({ ...draft, text: e.target.value })}
            />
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
