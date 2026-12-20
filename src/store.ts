import { createStore, get, set } from "idb-keyval";
import { Capacitor } from "@capacitor/core";
import type { Book } from "./model";
export type State = { book: Book; base: Book; owner?: string };
async function androidDB() {
  const { SQLiteConnection, CapacitorSQLite } =
    await import("@capacitor-community/sqlite");
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  const db = await sqlite.createConnection(
    "pelot",
    false,
    "no-encryption",
    1,
    false,
  );
  await db.open();
  await db.execute(
    "CREATE TABLE IF NOT EXISTS organizer (id INTEGER PRIMARY KEY, data TEXT NOT NULL);",
  );
  return db;
}
const native = Capacitor.getPlatform() === "android" ? androidDB() : null;
const web = createStore("pelot-calendar", "data");
export async function load(): Promise<State> {
  const empty = { book: {}, base: {} };
  if (!native) return (await get("state", web)) ?? empty;
  const result = await (
    await native
  ).query("SELECT data FROM organizer WHERE id=1");
  return result.values?.length ? JSON.parse(result.values[0].data) : empty;
}
export async function save(state: State) {
  if (!native) return set("state", state, web);
  await (
    await native
  ).run("INSERT OR REPLACE INTO organizer(id,data) VALUES (1,?)", [
    JSON.stringify(state),
  ]);
}
