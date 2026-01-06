import type { GelDatabase, GelSelect } from "drizzle-orm/gel-core";
import type { MySqlDatabase, MySqlSelect } from "drizzle-orm/mysql-core";
import type { PgDatabase, PgSelect } from "drizzle-orm/pg-core";
import type { BaseSQLiteDatabase, SQLiteSelect } from "drizzle-orm/sqlite-core";

export type AnySelect =
    | SQLiteSelect
    | PgSelect
    | GelSelect
    | MySqlSelect;

export type AnyDatabase = 
    | BaseSQLiteDatabase<any, any, any, any>
    | PgDatabase<any, any, any>
    | MySqlDatabase<any, any, any>
    | GelDatabase<any, any, any>;
