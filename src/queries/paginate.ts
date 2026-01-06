import type { AnyDatabase, AnySelect } from "../types";

export type PaginationOptions = {
  limit: number;
} & ({ page: number; offset?: number } | { offset: number; page?: number });

export const paginateQuery = <Q extends AnySelect>(
  query: Q,
  options: PaginationOptions,
) => {
	const offset =
    options.offset === undefined
	// biome-ignore lint/style/noNonNullAssertion: <IGNORE>
      ? (options.page! - 1) * options.limit
      : options.offset;
  return query.offset(offset).limit(options.limit);
};

export const paginateWithTotal = async <Q extends AnySelect>(
  db: AnyDatabase,
  query: Q,
  options: PaginationOptions,
) => {
  const total = await db.$count(query);
  const data = (await paginateQuery(query, options)) as Awaited<Q>;
  return { total, data };
};
