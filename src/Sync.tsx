import { createClient } from "@supabase/supabase-js";
import { useState } from "react";
import { z } from "zod";
import { merge, type Entry } from "./model";
import { save, type State } from "./store";
const entry = z.strictObject({
  id: z.uuid(),
  kind: z.enum(["event", "task", "note"]),
  title: z.string(),
  text: z.string(),
  date: z.string(),
  time: z.string(),
  done: z.boolean(),
  pinned: z.boolean(),
  group: z.string(),
  color: z.number().int().min(0).max(3),
  archived: z.boolean(),
  deleted: z.boolean(),
});
const schema = z
  .record(z.uuid(), entry)
  .refine((book) => Object.entries(book).every(([id, e]) => id === e.id));
function describe(e: Entry) {
  return e.deleted ? "Удалено" : JSON.stringify(e, null, 2);
}
export function Sync({
  state,
  close,
}: {
  state: State;
  close: (s: State) => void;
}) {
  const [busy, setBusy] = useState(false),
    [message, tell] = useState("");
  const [choice, ask] = useState<{
    left: Entry;
    right: Entry;
    resolve: (e: Entry | null) => void;
  }>();
  async function sync(data: FormData) {
    setBusy(true);
    tell("Соединение…");
    const value = (name: string) => String(data.get(name) ?? "");
    try {
      const url = value("url").trim().replace(/\/$/, ""),
        key = value("key").trim();
      if (
        !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
        !key.startsWith("sb_publishable_")
      )
        throw Error(
          "Нужны адрес проекта Supabase и публичный ключ sb_publishable_…",
        );
      const client = createClient(url, key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });
      const login = await client.auth.signInWithPassword({
        email: value("email").trim(),
        password: value("password"),
      });
      if (login.error) throw login.error;
      const owner = login.data.user.id,
        account = url + "/" + owner;
      if (state.owner && state.owner !== account)
        throw Error("Локальные данные связаны с другой учётной записью");
      if (
        !state.owner &&
        !confirm(
          `Объединить все записи на этом устройстве с ${value("email")} в ${url}?`,
        )
      )
        return;
      const table = client.from("pelot_books");
      const { data: row, error } = await table
        .select("revision,book")
        .eq("owner", owner)
        .maybeSingle();
      if (error) throw error;
      const cloud = schema.parse(row?.book ?? {}),
        book = { ...state.book };
      for (const [id, remote] of Object.entries(cloud)) {
        if (!book[id]) {
          book[id] = remote;
          continue;
        }
        const { left, right, conflict } = merge(
          state.base[id],
          book[id],
          remote,
        );
        const picked = conflict
          ? await new Promise<Entry | null>((resolve) =>
              ask({ left, right, resolve }),
            )
          : left;
        if (!picked) throw Error("Отменено");
        book[id] = picked;
      }
      const payload = { owner, book, revision: crypto.randomUUID() };
      const write = row
        ? table.update(payload).eq("owner", owner).eq("revision", row.revision)
        : table.insert(payload);
      const result = await write.select("revision").maybeSingle();
      if (result.error) throw result.error;
      if (result.data?.revision !== payload.revision)
        throw Error(
          "Данные изменились на другом устройстве. Повторите синхронизацию.",
        );
      const next = { book, base: book, owner: account };
      await save(next);
      localStorage.setItem("pelot-url", url);
      localStorage.setItem("pelot-key", key);
      close(next);
    } catch (err) {
      tell(err instanceof Error ? err.message : "Сбой синхронизации");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="veil">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sync(new FormData(e.currentTarget));
        }}
      >
        <h2>Синхронизация вручную</h2>
        {choice ? (
          <>
            <p>Обе версии изменены. Выберите, какую сохранить.</p>
            {[choice.left, choice.right, null].map((e, i) => (
              <button
                type="button"
                key={i}
                className="item outline"
                onClick={() => {
                  ask(undefined);
                  choice.resolve(e);
                }}
              >
                {["На устройстве", "В облаке", "Отменить"][i]}
                <small>{e && describe(e)}</small>
              </button>
            ))}
          </>
        ) : (
          <>
            <small>
              Выполните supabase/setup.sql в SQL Editor и создайте пользователя
              в Authentication → Users.
            </small>
            <input
              required
              name="url"
              type="url"
              placeholder="https://…supabase.co"
              defaultValue={localStorage.getItem("pelot-url") ?? ""}
            />
            <input
              required
              name="key"
              placeholder="sb_publishable_…"
              defaultValue={localStorage.getItem("pelot-key") ?? ""}
            />
            <input
              required
              name="email"
              type="email"
              placeholder="Электронная почта"
            />
            <input
              required
              name="password"
              type="password"
              placeholder="Пароль"
            />
            <small role="status">{message}</small>
            <footer>
              <button
                type="button"
                disabled={busy}
                onClick={() => close(state)}
              >
                Закрыть
              </button>
              <button disabled={busy} className="primary">
                Синхронизировать
              </button>
            </footer>
          </>
        )}
      </form>
    </div>
  );
}
