import { useEffect, useRef } from "react";
import { Repeat2 } from "lucide-react";
import { weekday, type Rule } from "./repeat";
import type { Entry } from "./model";
import { sameRule, type Scope } from "./series";
const labels = {
  daily: "Ежедневно",
  weekly: "Еженедельно",
  monthly: "Ежемесячно",
  yearly: "Ежегодно",
};
const days = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const work = [1, 2, 3, 4, 5];
const weekdays = (r: Rule) =>
  r.freq === "weekly" && r.days?.join() === work.join();
export function summary(r: Rule) {
  return [
    weekdays(r) ? "По будням" : labels[r.freq],
    r.step > 1 ? `интервал: ${r.step}` : "",
    r.days && !weekdays(r) ? r.days.map((n) => days[n - 1]).join(", ") : "",
    r.position === -2
      ? "последний будний день"
      : r.position === -1
        ? "последняя неделя"
        : r.position
          ? `неделя ${r.position}`
          : "",
    r.until ? "до " + r.until : r.count ? `всего: ${r.count}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function RepeatFields({
  entry,
  edit,
}: {
  entry: Entry;
  edit: (e: Entry) => void;
}) {
  const r = entry.repeat,
    wd = weekday(entry.date),
    selected = r?.days ?? [wd];
  function update(repeat?: Rule) {
    edit({ ...entry, repeat });
  }
  return (
    <div className="repeatFields">
      <label>
        <Repeat2 size={18} />
        <select
          aria-label="Повтор"
          value={!r ? "" : weekdays(r) ? "work" : r.freq}
          onChange={(e) => {
            const v = e.target.value;
            update(
              !v
                ? undefined
                : v === "work"
                  ? { freq: "weekly", days: work, step: 1 }
                  : { freq: v as Rule["freq"], step: 1 },
            );
          }}
        >
          <option value="">Не повторяется</option>
          <option value="daily">Ежедневно</option>
          <option value="work">По будням</option>
          <option value="weekly">Еженедельно</option>
          <option value="monthly">Ежемесячно</option>
          <option value="yearly">Ежегодно</option>
        </select>
      </label>
      {r && (
        <>
          <label>
            Интервал
            <input
              type="number"
              min={1}
              max={999}
              required
              aria-label="Интервал"
              value={r.step || ""}
              onChange={(e) => update({ ...r, step: Number(e.target.value) })}
            />
            {
              { daily: "дн.", weekly: "нед.", monthly: "мес.", yearly: "г." }[
                r.freq
              ]
            }
          </label>
          {r.freq === "weekly" && (
            <div className="repeatDays">
              {days.map((s, i) => {
                const d = i + 1,
                  active = selected.includes(d);
                return (
                  <button
                    type="button"
                    key={s}
                    aria-pressed={active}
                    disabled={active && selected.length === 1}
                    onClick={() =>
                      update({
                        ...r,
                        days: active
                          ? selected.filter((v) => v !== d)
                          : [...selected, d].sort(),
                      })
                    }
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          )}
          {r.freq === "monthly" && (
            <select
              aria-label="Правило месяца"
              value={r.position ?? 0}
              onChange={(e) =>
                update({ ...r, position: Number(e.target.value) || undefined })
              }
            >
              <option value={0}>По числу месяца</option>
              {[1, 2, 3, 4, 5, -1].map((i) => (
                <option key={i} value={i}>
                  {i === -1 ? "Последний" : i + "-й"} · {days[wd - 1]}
                </option>
              ))}
              <option value={-2}>Последний будний день</option>
            </select>
          )}
          <label>
            Конец
            <select
              aria-label="Конец серии"
              value={
                r.count !== undefined
                  ? "count"
                  : r.until !== undefined
                    ? "until"
                    : ""
              }
              onChange={(e) =>
                update({
                  ...r,
                  until: e.target.value === "until" ? entry.date : undefined,
                  count: e.target.value === "count" ? 5 : undefined,
                })
              }
            >
              <option value="">Никогда</option>
              <option value="until">В дату</option>
              <option value="count">После повторов</option>
            </select>
          </label>
          {r.count !== undefined && (
            <label>
              Всего встреч
              <input
                aria-label="Всего встреч"
                required
                type="number"
                min={1}
                max={10000}
                value={r.count || ""}
                onChange={(e) =>
                  update({ ...r, count: Number(e.target.value) })
                }
              />
            </label>
          )}
          {r.until !== undefined && (
            <input
              required
              type="date"
              aria-label="Последняя дата"
              min={entry.date}
              value={r.until}
              onChange={(e) => update({ ...r, until: e.target.value })}
            />
          )}
        </>
      )}
    </div>
  );
}
export function ScopeDialog({
  entry,
  root,
  close,
  save,
}: {
  entry: Entry;
  root: Entry;
  close: () => void;
  save: (s: Scope) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const changed = !sameRule(entry, root);
  return (
    <dialog
      className="scopeDialog"
      aria-labelledby="scopeTitle"
      ref={ref}
      onCancel={close}
    >
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          save(new FormData(ev.currentTarget).get("scope") as Scope);
        }}
      >
        <h2 id="scopeTitle">
          {entry.deleted ? "Удалить" : "Изменить"} повторяющееся мероприятие?
        </h2>
        {changed && (
          <small>
            Изменение правила затронет серию. Исключения вне нового расписания
            будут удалены.
          </small>
        )}
        {Object.entries({
          one: "Только это мероприятие",
          future: "Это и последующие",
          all: "Все мероприятия серии",
        }).map(([value, text]) =>
          changed && value === "one" ? null : (
            <label key={value}>
              <input
                name="scope"
                type="radio"
                value={value}
                defaultChecked={value === (changed ? "future" : "one")}
              />
              {text}
            </label>
          ),
        )}
        <footer>
          <button type="button" onClick={close}>
            Отмена
          </button>
          <button className="primary">
            {entry.deleted ? "Удалить" : "Применить"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
