import { and, type SQL } from "drizzle-orm";
import type { AnySelect } from "../types";

export type StackedWhereQuery<Q extends AnySelect> = Omit<Q, 'run'>;

export const stackedWhereQuery = <Q extends AnySelect>(q: Q) => {
    const conditions: SQL[] = [];

    const newQuery: StackedWhereQuery<Q> = Object.assign(
        Object.create(Object.getPrototypeOf(q), Object.getOwnPropertyDescriptors(q)),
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
        }
    );

    return newQuery;
};
