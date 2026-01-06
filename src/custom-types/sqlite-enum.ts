import { customType } from "drizzle-orm/sqlite-core";

/**
 * Creates a SQLite enum-like column type with runtime validation.
 *
 * Since SQLite doesn't have native enum support, this uses a TEXT column
 * with runtime validation to ensure only allowed values are stored.
 *
 * @param values - The array of allowed enum values (use `as const` for literal types)
 * @param name - Optional column name
 * @returns A custom Drizzle column type that validates values against the allowed list
 *
 * @example
 * ```ts
 * const users = sqliteTable('users', {
 *   id: integer('id').primaryKey(),
 *   status: sqliteEnum(['active', 'inactive', 'pending'] as const, 'status').notNull(),
 * });
 * ```
 */
export const sqliteEnum = <T extends readonly string[]>(
  values: T,
  name?: string,
) => {
  const custom = customType<{
    data: string;
    driverData: string;
  }>({
    dataType() {
      return "text";
    },
    toDriver(value) {
      if (!values.includes(value as T[number])) {
        throw new Error(
          `Invalid enum value: ${value}. Allowed values are: ${values.join(", ")}`,
        );
      }
      return value;
    },
  });
  return name ? custom(name).$type<T[number]>() : custom().$type<T[number]>();
};
