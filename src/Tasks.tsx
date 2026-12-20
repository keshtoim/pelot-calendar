import { useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import {
  Plus,
  Star,
  Clock,
  Ellipsis,
  Archive,
  ListChecks,
  CirclePlus,
} from "lucide-react";
import { create, type Entry } from "./model";
export const defaultList = "Мои задачи";
const list = (t: Entry) => t.group || defaultList;
export function useTasks(
  all: Entry[],
  archive: boolean,
  toggle: (a: boolean) => void,
  edit: (e: Entry) => void,
  change: (e: Entry) => Promise<void>,
  now: Date,
  twelve: boolean,
  close: () => void,
) {
  const [extra, setExtra] = useState<string[]>(() =>
    JSON.parse(localStorage.pelotLists || "[]"),
  );
  const [hidden, hide] = useState<string[]>([]),
    [stars, star] = useState(false);
  const tasks = all.filter((t) => t.kind === "task" && !t.deleted);
  const groups = [...new Set([defaultList, ...extra, ...tasks.map(list)])];
  const active = tasks.filter((t) => !t.archived);
  function addList() {
    const name = prompt("Название списка")?.trim();
    if (!name) return;
    if (!groups.includes(name)) {
      localStorage.pelotLists = JSON.stringify([...extra, name]);
      setExtra([...extra, name]);
    }
    hide(hidden.filter((g) => g !== name));
    star(false);
    toggle(false);
    close();
  }
  function choose(s: boolean, a = false) {
    star(s);
    toggle(a);
    hide([]);
    close();
  }
  const sidebar = (
    <div className="taskMenu">
      <button
        className={!stars && !archive ? "active" : ""}
        onClick={() => choose(false)}
      >
        <ListChecks />
        Все задачи
      </button>
      <button className={stars ? "active" : ""} onClick={() => choose(true)}>
        <Star />
        Помеченные
      </button>
      <details open>
        <summary>Списки</summary>
        {groups.map((g) => (
          <label key={g}>
            <input
              type="checkbox"
              checked={!hidden.includes(g)}
              onChange={() =>
                hide(
                  hidden.includes(g)
                    ? hidden.filter((n) => n !== g)
                    : [...hidden, g],
                )
              }
            />
            {g}
            <small>
              {active.filter((t) => list(t) === g && !t.done).length}
            </small>
          </label>
        ))}
        <button onClick={addList}>
          <Plus />
          Создать список
        </button>
      </details>
      <button
        className={archive ? "active" : ""}
        onClick={() => choose(false, true)}
      >
        <Archive />
        Архив
      </button>
    </div>
  );
  const columns = groups
    .filter((g) => !hidden.includes(g))
    .map((g) => ({
      g,
      rows: tasks
        .filter(
          (t) =>
            list(t) === g && t.archived === archive && (!stars || t.pinned),
        )
        .sort((a, b) => Number(a.done) - Number(b.done)),
    }))
    .filter((c) => c.rows.length || (!archive && !stars));
  const board = (
    <div className="tasks">
      {columns.map(({ g, rows }) => (
        <div className="list" key={g}>
          <h2>{g}</h2>
          {!archive && <Quick name={g} stars={stars} change={change} />}
          {rows.map((t) => (
            <div className="taskRow" key={t.id}>
              <input
                type="checkbox"
                aria-label="Выполнено"
                checked={t.done}
                onChange={() => change({ ...t, done: !t.done })}
              />
              <div className="taskBody">
                <Quick key={t.title} name={g} task={t} change={change} />
                {t.text && <p>{t.text}</p>}
                {t.date && (
                  <button className="due" onClick={() => edit(t)}>
                    <Clock />
                    {t.date === format(now, "yyyy-MM-dd")
                      ? "Сегодня"
                      : t.date === format(addDays(now, 1), "yyyy-MM-dd")
                        ? "Завтра"
                        : format(parseISO(t.date), "d MMM yyyy", {
                            locale: ru,
                          })}{" "}
                    {t.time &&
                      format(
                        parseISO(t.date + "T" + t.time),
                        twelve ? "h:mm a" : "HH:mm",
                      )}
                  </button>
                )}
              </div>
              <button
                title="Пометить"
                onClick={() => change({ ...t, pinned: !t.pinned })}
              >
                <Star fill={t.pinned ? "currentColor" : "none"} />
              </button>
              <button title="Подробности" onClick={() => edit(t)}>
                <Ellipsis />
              </button>
            </div>
          ))}
        </div>
      ))}
      {!columns.length && (
        <p>
          {archive
            ? "Архив пуст"
            : stars
              ? "Нет помеченных задач"
              : "Выберите список в меню"}
        </p>
      )}
    </div>
  );
  return { sidebar, board, groups };
}
function Quick({
  task,
  name,
  change,
  stars,
}: {
  task?: Entry;
  name: string;
  change: (t: Entry) => Promise<void>;
  stars?: boolean;
}) {
  const [text, set] = useState(task?.title || ""),
    [typing, start] = useState(false);
  function submit() {
    const title = text.trim();
    if (title && title !== task?.title)
      void change(
        task
          ? { ...task, title }
          : { ...create("task"), title, group: name, pinned: !!stars },
      );
    set(task?.title || "");
    start(false);
  }
  if (!typing)
    return task ? (
      <button
        className={task.done ? "done title" : "title"}
        onClick={() => start(true)}
      >
        {task.title}
      </button>
    ) : (
      <button className="quick" onClick={() => start(true)}>
        <CirclePlus />
        Добавить задачу
      </button>
    );
  return (
    <input
      autoFocus
      aria-label="Текст задачи"
      value={text}
      onChange={(e) => set(e.target.value)}
      onBlur={submit}
      onKeyDown={(e) => {
        if (e.key === "Enter") submit();
        if (e.key === "Escape") {
          set(task?.title || "");
          start(false);
        }
      }}
    />
  );
}
