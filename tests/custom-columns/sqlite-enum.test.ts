import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { sqliteEnum } from "../../src/custom-columns/sqlite-enum";

describe("sqliteEnum", () => {
  const statusValues = ["pending", "active", "completed"] as const;

  it("should create a column that accepts valid enum values", () => {
    const statusColumn = sqliteEnum(statusValues, "status");
    expect(statusColumn).toBeDefined();
  });

  it("should create a column without a name", () => {
    const statusColumn = sqliteEnum(statusValues);
    expect(statusColumn).toBeDefined();
  });

  describe("with database integration", () => {
    const statusEnum = sqliteEnum(
      ["pending", "active", "completed"] as const,
      "status",
    );

    const tasks = sqliteTable("tasks", {
      id: integer("id").primaryKey(),
      name: text("name").notNull(),
      status: statusEnum.notNull(),
    });

    let db: ReturnType<typeof drizzle>;
    let sqlite: Database.Database;

    beforeAll(() => {
      sqlite = new Database(":memory:");
      db = drizzle(sqlite);

      sqlite.exec(`
        CREATE TABLE tasks (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          status TEXT NOT NULL
        )
      `);
    });

    beforeEach(() => {
      sqlite.exec("DELETE FROM tasks");
    });

    it("should insert valid enum values", async () => {
      await db
        .insert(tasks)
        .values({ id: 1, name: "Task 1", status: "pending" });
      const result = await db.select().from(tasks);
      expect(result).toHaveLength(1);
      expect(result[0].status).toBe("pending");
    });

    it("should throw error for invalid enum values", async () => {
      await expect(
        db
          .insert(tasks)
          // @ts-expect-error - intentionally passing invalid value
          .values({ id: 2, name: "Task 2", status: "invalid" }),
      ).rejects.toThrow("Invalid enum value");
    });

    it("should allow all valid enum values", async () => {
      await db.insert(tasks).values([
        { id: 1, name: "Task 1", status: "pending" },
        { id: 2, name: "Task 2", status: "active" },
        { id: 3, name: "Task 3", status: "completed" },
      ]);

      const result = await db.select().from(tasks);
      expect(result).toHaveLength(3);
      expect(result.map((r) => r.status)).toEqual([
        "pending",
        "active",
        "completed",
      ]);
    });
  });

  describe("edge cases", () => {
    it("should handle empty enum values array", () => {
      const emptyEnum = sqliteEnum([] as const, "empty");
      expect(emptyEnum).toBeDefined();
    });

    it("should throw for any value when enum is empty", async () => {
      const emptyEnum = sqliteEnum([] as const, "status");

      const emptyTable = sqliteTable("empty_test", {
        id: integer("id").primaryKey(),
        status: emptyEnum,
      });

      const sqlite = new Database(":memory:");
      const db = drizzle(sqlite);

      sqlite.exec(`
        CREATE TABLE empty_test (
          id INTEGER PRIMARY KEY,
          status TEXT
        )
      `);

      await expect(
        db
          .insert(emptyTable)
          // @ts-expect-error - intentionally passing invalid value
          .values({ id: 1, status: "anything" }),
      ).rejects.toThrow("Invalid enum value");
    });

    it("should handle single value enum", async () => {
      const singleEnum = sqliteEnum(["only"] as const, "single");

      const singleTable = sqliteTable("single_test", {
        id: integer("id").primaryKey(),
        single: singleEnum.notNull(),
      });

      const sqlite = new Database(":memory:");
      const db = drizzle(sqlite);

      sqlite.exec(`
        CREATE TABLE single_test (
          id INTEGER PRIMARY KEY,
          single TEXT NOT NULL
        )
      `);

      await db.insert(singleTable).values({ id: 1, single: "only" });
      const result = await db.select().from(singleTable);
      expect(result[0].single).toBe("only");
    });

    it("should NOT validate values when reading from database (design note)", async () => {
      // The sqliteEnum only validates on write (toDriver), not on read (fromDriver is missing)
      // This means invalid values already in the database are returned as-is
      const statusEnum = sqliteEnum(["pending", "active"] as const, "status");

      const testTable = sqliteTable("read_test", {
        id: integer("id").primaryKey(),
        status: statusEnum,
      });

      const sqlite = new Database(":memory:");
      const db = drizzle(sqlite);

      sqlite.exec(`
        CREATE TABLE read_test (
          id INTEGER PRIMARY KEY,
          status TEXT
        )
      `);

      // Insert invalid value directly via SQL (bypassing Drizzle validation)
      sqlite.exec(
        `INSERT INTO read_test (id, status) VALUES (1, 'invalid_status')`,
      );

      // Reading returns the invalid value as-is (no fromDriver validation)
      const result = await db.select().from(testTable);
      expect(result[0].status).toBe("invalid_status");
    });
  });
});
