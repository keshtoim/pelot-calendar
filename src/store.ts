import { createStore, get, set } from "idb-keyval";
import type { Book } from "./model";
const db = createStore("pelot-calendar", "data");
export type State = { book: Book; base: Book; owner?: string };
export const load = async (): Promise<State> =>
  (await get("state", db)) ?? { book: {}, base: {} };
export const save = (state: State) => set("state", state, db);
