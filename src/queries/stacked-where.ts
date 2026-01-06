import { and, type SQL } from "drizzle-orm";
import type { AnySelect } from "../types";

export type StackedWhereQuery<Q extends AnySelect> = Omit<Q, "run">;

/**
 * Wraps a Drizzle query to allow stacking multiple `.where()` conditions.
 *
 * By default, Drizzle's `.where()` replaces any previous condition.
 * This utility allows chaining multiple `.where()` calls that are
 * combined with `AND` when the query is executed.
 *
 * @param q - The Drizzle select query to wrap
 * @returns A wrapped query with a stackable `.where()` method that can be called multiple times
 *
 * @example
 * ```ts
 * const query = stackedWhereQuery(db.select().from(users));
 *
 * // Stack multiple conditions
 * query.where(eq(users.status, 'active'));
 * query.where(gt(users.age, 18));
 *
 * // Execute - conditions are combined: status = 'active' AND age > 18
 * const results = await query; // or query.execute();
 *
 * // Or get the SQL for debugging
 * const sql = query.toSQL();
 * ```
 *
 * @example
 * ```ts
 * const users = await stackedWhereQuery(db.select().from(users))
 *  .where(eq(users.status, 'active'))
 *  .where(gt(users.age, 18));
 */
export const stackedWhereQuery = <Q extends AnySelect>(q: Q) => {
  const conditions: SQL[] = [];

  const newQuery: StackedWhereQuery<Q> = Object.assign(
    Object.create(
      Object.getPrototypeOf(q),
      Object.getOwnPropertyDescriptors(q),
    ),
    {
      where: (condition: SQL) => {
        conditions.push(condition);
        return newQuery;
      },
      toSQL: () => {
        return q.where(and(...conditions)).toSQL();
      },
      execute: () => {
        return q.where(and(...conditions));
      },
    },
  );

  return newQuery;
};
