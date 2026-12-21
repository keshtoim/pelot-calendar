import { useState, useRef, useEffect } from "react";
import {
  Plus,
  EllipsisVertical,
  Check,
  Trash2,
  ChevronDown,
} from "lucide-react";
import { type Registry, type Calendar, personal, palette } from "./calendars";
import { requestDecision } from "./dialog";
export function CalendarMenu({
  items,
  hidden,
  hide,
  apply,
}: {
  items: Registry;
  hidden: string[];
  hide: (ids: string[]) => void;
  apply: (calendar: Calendar) => Promise<void>;
}) {
  const [draft, set] = useState<Calendar>(),
    [busy, wait] = useState(false),
    [error, tell] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const calendars = Object.values(items).filter((c) => !c.deleted);
  const layers = [
    ...calendars,
    { id: "task", title: "Задачи", color: 1 },
    { id: "note", title: "Заметки", color: 0 },
  ];
  const existing = draft && items[draft.id];
  useEffect(() => {
    if (draft && !ref.current?.open) ref.current?.showModal();
  }, [draft]);
  function close() {
    ref.current?.close();
    set(undefined);
    tell("");
  }
  async function submit(c: Calendar) {
    if (busy) return;
    if (
      !c.deleted &&
      calendars.some(
        (item) =>
          item.id !== c.id &&
          item.title.toLowerCase() === c.title.trim().toLowerCase(),
      )
    ) {
      tell("Календарь с таким названием уже есть");
      return;
    }
    if (
      c.deleted &&
      !(await requestDecision(
        `Удалить «${items[c.id].title}»? Все мероприятия перейдут в «${items[personal].title}».`,
        "Удалить календарь",
      ))
    )
      return;
    wait(true);
    try {
      await apply({ ...c, title: c.title.trim() });
      if (!existing || c.deleted)
        hide(
          hidden.filter((id) => id !== c.id && (!c.deleted || id !== personal)),
        );
      close();
    } catch {
      tell("Не удалось сохранить календарь");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="calendarMenu">
      <details open>
        <summary>
          <ChevronDown />
          Мои календари
        </summary>
        {layers.map((c) => (
          <div className="layer" key={c.id}>
            <label title={c.title}>
              <input
                type="checkbox"
                style={{ accentColor: Object.values(palette)[c.color] }}
                checked={!hidden.includes(c.id)}
                onChange={(e) =>
                  hide(
                    e.target.checked
                      ? hidden.filter((id) => id !== c.id)
                      : [...hidden, c.id],
                  )
                }
              />
              <span>{c.title}</span>
            </label>
            {items[c.id] && (
              <button
                title={"Настроить: " + c.title}
                onClick={() => set(items[c.id])}
              >
                <EllipsisVertical />
              </button>
            )}
          </div>
        ))}
        {hidden.length > 0 && (
          <button onClick={() => hide([])}>Показать все</button>
        )}
      </details>
      <button
        className="addCalendar"
        title="Создать календарь"
        onClick={() =>
          set({
            id: crypto.randomUUID(),
            title: "",
            color: calendars.length % Object.keys(palette).length,
            deleted: false,
          })
        }
      >
        <Plus />
      </button>
      <dialog
        ref={ref}
        aria-label="Календарь"
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) close();
        }}
      >
        {draft && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(draft);
            }}
          >
            <h2>{existing ? "Настройки календаря" : "Новый календарь"}</h2>
            <input
              autoFocus
              required
              maxLength={80}
              aria-label="Название календаря"
              placeholder="Название календаря"
              value={draft.title}
              onChange={(e) => {
                set({ ...draft, title: e.target.value });
                tell("");
              }}
            />
            <div className="swatches" aria-label="Цвет календаря">
              {Object.entries(palette).map(([label, color], i) => (
                <button
                  title={label}
                  aria-pressed={draft.color === i}
                  type="button"
                  style={{ background: color }}
                  key={label}
                  onClick={() => set({ ...draft, color: i })}
                >
                  {draft.color === i && <Check />}
                </button>
              ))}
            </div>
            {existing && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  hide(layers.map((c) => c.id).filter((id) => id !== draft.id));
                  close();
                }}
              >
                Только этот календарь
              </button>
            )}
            {error && <small role="alert">{error}</small>}
            <footer>
              {existing && draft.id !== personal && (
                <button
                  disabled={busy}
                  type="button"
                  title="Удалить календарь"
                  onClick={() => submit({ ...existing, deleted: true })}
                >
                  <Trash2 />
                </button>
              )}
              <button type="button" disabled={busy} onClick={close}>
                Отмена
              </button>
              <button
                className="primary"
                disabled={busy || !draft.title.trim()}
              >
                {existing ? "Сохранить" : "Создать"}
              </button>
            </footer>
          </form>
        )}
      </dialog>
    </div>
  );
}
