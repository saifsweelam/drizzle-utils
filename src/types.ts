import type { GelDatabase, GelSelect } from "drizzle-orm/gel-core";
import type { MySqlDatabase, MySqlSelect } from "drizzle-orm/mysql-core";
import type { PgDatabase, PgSelect } from "drizzle-orm/pg-core";
import type { BaseSQLiteDatabase, SQLiteSelect } from "drizzle-orm/sqlite-core";

export type AnySelect = SQLiteSelect | PgSelect | GelSelect | MySqlSelect;

export type AnyDatabase =
  // biome-ignore lint/suspicious/noExplicitAny: <IGNORE>
  | BaseSQLiteDatabase<any, any, any, any>
  // biome-ignore lint/suspicious/noExplicitAny: <IGNORE>
  | PgDatabase<any, any, any>
  // biome-ignore lint/suspicious/noExplicitAny: <IGNORE>
  | MySqlDatabase<any, any, any>
  // biome-ignore lint/suspicious/noExplicitAny: <IGNORE>
  | GelDatabase<any, any, any>;
