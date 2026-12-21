import { useState } from "react";
import { backup, restore, type State } from "./data";
export function Backup({
  state,
  apply,
}: {
  state: State;
  apply: (next: State) => Promise<void>;
}) {
  const [message, tell] = useState(""),
    [pending, stage] = useState<string>();
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([backup(state)], { type: "application/json" }),
    );
    link.download = "pelot-calendar.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  return (
    <details>
      <summary>Резервная копия</summary>
      <button type="button" onClick={download}>
        Скачать JSON
      </button>
      <label>
        Восстановить
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            stage(undefined);
            if (!file) return;
            try {
              const text = await file.text();
              restore(state, text);
              stage(text);
              tell(
                "Записи добавятся к текущим. Отличающиеся версии сохранятся как копии.",
              );
            } catch {
              tell("Некорректная копия. Данные не изменены.");
            }
          }}
        />
      </label>
      <small role="status">{message}</small>
      {pending && (
        <button
          type="button"
          onClick={async () => {
            try {
              await apply(restore(state, pending));
              stage(undefined);
              tell("Данные восстановлены");
            } catch {
              tell("Ошибка записи");
            }
          }}
        >
          Восстановить записи
        </button>
      )}
    </details>
  );
}
