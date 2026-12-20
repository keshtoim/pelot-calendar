import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const sql = await readFile("supabase/setup.sql", "utf8"),
  db = new PGlite();
const a = crypto.randomUUID(),
  b = crypto.randomUUID();
await db.exec(
  `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$; grant usage on schema auth to authenticated;`,
);
await db.exec(sql);
await db.exec(sql);
await db.exec(
  `set role authenticated;set test.uid='${a}';insert into pelot_books values ('${a}',gen_random_uuid(),'{}');`,
);
assert.equal((await db.query("select * from pelot_books")).rows.length, 1);
await db.exec(`set test.uid='${b}'`);
assert.equal((await db.query("select * from pelot_books")).rows.length, 0);
assert.equal(
  (await db.query("update pelot_books set book='{}' returning *")).rows.length,
  0,
);
await assert.rejects(
  db.exec(`insert into pelot_books values ('${a}',gen_random_uuid(),'{}')`),
  /row-level security/,
);
await db.exec("set role anon");
await assert.rejects(
  db.query("select * from pelot_books"),
  /permission denied/,
);
await db.close();
console.log("RLS OK");
