import type { AnyDatabase, AnySelect } from "../types";

export type PaginationOptions = {
  limit: number;
} & ({ page: number; offset?: number } | { offset: number; page?: number });

/**
 * Applies pagination to a Drizzle query using limit and offset.
 *
 * Supports two modes:
 * - Page-based: Provide `page` (1-indexed) and `limit` to auto-calculate offset
 * - Offset-based: Provide `offset` and `limit` directly
 *
 * @param query - The Drizzle select query to paginate
 * @param options - Pagination options with `limit` and either `page` or `offset`
 * @returns The query with pagination applied
 *
 * @example
 * ```ts
 * // Page-based pagination (page 2, 10 items per page)
 * const results = await paginateQuery(db.select().from(users), { page: 2, limit: 10 });
 *
 * // Offset-based pagination (skip 20, take 10)
 * const results = await paginateQuery(db.select().from(users), { offset: 20, limit: 10 });
 * ```
 */
export const paginateQuery = <Q extends AnySelect>(
  query: Q,
  options: PaginationOptions,
) => {
  const offset =
    options.offset === undefined
      ? // biome-ignore lint/style/noNonNullAssertion: <IGNORE>
        (options.page! - 1) * options.limit
      : options.offset;
  return query.offset(offset).limit(options.limit);
};

/**
 * Paginates a query and returns both the paginated data and total count.
 *
 * This is useful for building paginated UIs where you need to know
 * the total number of records to calculate total pages.
 *
 * @param db - The Drizzle database instance
 * @param query - The Drizzle select query to paginate
 * @param options - Pagination options with `limit` and either `page` or `offset`
 * @returns An object containing `total` (total record count) and `data` (paginated results)
 *
 * @example
 * ```ts
 * const { total, data } = await paginateWithTotal(db, db.select().from(users), {
 *   page: 1,
 *   limit: 10,
 * });
 *
 * console.log(`Showing ${data.length} of ${total} users`);
 * const totalPages = Math.ceil(total / 10);
 * ```
 */
export const paginateWithTotal = async <Q extends AnySelect>(
  db: AnyDatabase,
  query: Q,
  options: PaginationOptions,
) => {
  const total = await db.$count(query);
  const data = (await paginateQuery(query, options)) as Awaited<Q>;
  return { total, data };
};
