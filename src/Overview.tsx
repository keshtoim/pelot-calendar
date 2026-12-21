import { addDays, format, startOfWeek, isSameMonth, parseISO } from "date-fns";
import { ru } from "date-fns/locale";
import type { Entry } from "./model";
const key = (d: Date) => format(d, "yyyy-MM-dd");
export function Overview({
  year,
  date,
  now,
  sunday,
  entries,
  open,
  edit,
  twelve,
}: {
  year: boolean;
  date: Date;
  now: Date;
  sunday: boolean;
  entries: Entry[];
  open: (date: Date) => void;
  edit: (e: Entry) => void;
  twelve: boolean;
}) {
  const marked = new Set(entries.map((e) => e.date));
  if (year)
    return (
      <div className="year">
        {Array.from({ length: 12 }, (_, month) => {
          const first = new Date(date.getFullYear(), month, 1);
          const start = startOfWeek(first, { weekStartsOn: sunday ? 0 : 1 });
          return (
            <div key={month}>
              <h3>{format(first, "LLLL", { locale: ru })}</h3>
              <div className="mini">
                {Array.from({ length: 7 }, (_, i) => (
                  <small key={i}>
                    {format(addDays(start, i), "EEEEEE", { locale: ru })}
                  </small>
                ))}
                {Array.from({ length: 42 }, (_, i) => {
                  const d = addDays(start, i);
                  return isSameMonth(first, d) ? (
                    <button
                      key={i}
                      title={key(d)}
                      data-mark={marked.has(key(d))}
                      className={key(d) === key(now) ? "today" : ""}
                      onClick={() => open(d)}
                    >
                      {d.getDate()}
                    </button>
                  ) : (
                    <span key={i} />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  const days = Array.from({ length: 7 }, (_, i) => addDays(date, i));
  return (
    <div className="agenda">
      {days.map((d) => (
        <div className="agendaDay" key={key(d)}>
          <button
            className={key(d) === key(now) ? "active" : ""}
            onClick={() => open(d)}
          >
            {format(d, "EEE, d MMM", { locale: ru })}
          </button>
          <div>
            {!marked.has(key(d)) && <p>Нет записей</p>}
            {entries
              .filter((e) => e.date === key(d))
              .map((e) => (
                <button
                  className={e.done ? "done" : ""}
                  key={e.id}
                  onClick={() => edit(e)}
                >
                  <small>
                    {e.time
                      ? format(
                          parseISO(e.date + "T" + e.time),
                          twelve ? "h:mm a" : "HH:mm",
                        )
                      : "Весь день"}
                  </small>
                  {e.title}
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
