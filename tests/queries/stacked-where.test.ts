import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { eq, gt, desc, asc } from 'drizzle-orm';
import { stackedWhereQuery } from '../../src/queries/stacked-where';

describe('stackedWhereQuery', () => {
  const users = sqliteTable('users', {
    id: integer('id').primaryKey(),
    name: text('name').notNull(),
    age: integer('age').notNull(),
    city: text('city').notNull(),
  });

  let db: ReturnType<typeof drizzle>;
  let sqlite: Database.Database;

  beforeAll(() => {
    sqlite = new Database(':memory:');
    db = drizzle(sqlite);
    
    sqlite.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        age INTEGER NOT NULL,
        city TEXT NOT NULL
      )
    `);
  });

  beforeEach(() => {
    sqlite.exec('DELETE FROM users');
    sqlite.exec(`
      INSERT INTO users (id, name, age, city) VALUES
        (1, 'Alice', 25, 'New York'),
        (2, 'Bob', 30, 'Los Angeles'),
        (3, 'Charlie', 25, 'New York'),
        (4, 'Diana', 35, 'Chicago'),
        (5, 'Eve', 30, 'New York')
    `);
  });

  // ==================== Multiple Where Clauses ====================
  describe('multiple where clauses', () => {
    it('should work with a single where condition', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      const result = await wrapped.where(eq(users.city, 'New York'));
      expect(result).toHaveLength(3);
    });

    it('should stack multiple where conditions with AND', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      const result = await wrapped
        .where(eq(users.city, 'New York'))
        .where(eq(users.age, 25));
      
      expect(result).toHaveLength(2);
      expect(result.every(u => u.city === 'New York' && u.age === 25)).toBe(true);
    });

    it('should stack three conditions', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      const result = await wrapped
        .where(eq(users.city, 'New York'))
        .where(eq(users.age, 25))
        .where(eq(users.name, 'Alice'));
      
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Alice');
    });

    it('should work with gt condition', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      const result = await wrapped
        .where(gt(users.age, 25))
        .where(eq(users.city, 'New York'));
      
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Eve');
    });

    it('should return empty array when no matches', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      const result = await wrapped
        .where(eq(users.city, 'NonExistent'));
      
      expect(result).toHaveLength(0);
    });

    it('should work without any where conditions', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      const result = await wrapped;
      expect(result).toHaveLength(5);
    });

    it('should accumulate conditions across multiple calls before execution', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      // Add conditions separately
      wrapped.where(eq(users.city, 'New York'));
      wrapped.where(eq(users.age, 25));
      
      const result = await wrapped;
      expect(result).toHaveLength(2);
    });

    it('should accumulate conditions after execution', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      wrapped.where(eq(users.city, 'New York'));
      const result1 = await wrapped;
      expect(result1).toHaveLength(3);
      
      // Adding another condition after execution
      wrapped.where(eq(users.age, 25));
      const result2 = await wrapped;
      
      // Expected: 2 users (New York AND age 25)
      expect(result2).toHaveLength(2);
    });
  });

  // ==================== Original Query Methods (Prototype Chain) ====================
  describe('original query methods (prototype chain issue with spread)', () => {
    it('should have limit method available', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      expect(typeof wrapped.limit).toBe('function');
    });

    it('should have orderBy method available', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      expect(typeof wrapped.orderBy).toBe('function');
    });

    it('should have offset method available', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      expect(typeof wrapped.offset).toBe('function');
    });

    it('should have groupBy method available', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      expect(typeof wrapped.groupBy).toBe('function');
    });

    it('BUG: limit() should work correctly after wrapping', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      // This tests if prototype methods work
      // With { ...q } spread, prototype methods might not be properly inherited
      try {
        const result = await wrapped.limit(2);
        expect(result).toHaveLength(2);
      } catch (e: any) {
        // If it fails, this is a bug
        expect.fail(`limit() method failed: ${e.message}`);
      }
    });

    it('BUG: orderBy() should work correctly after wrapping', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      try {
        const result = await wrapped.orderBy(desc(users.age));
        expect(result[0].name).toBe('Diana'); // Diana has age 35
      } catch (e: any) {
        expect.fail(`orderBy() method failed: ${e.message}`);
      }
    });

    it('BUG: combining where with limit should work', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      try {
        const result = await wrapped
          .where(eq(users.city, 'New York'))
          .limit(2);
        expect(result).toHaveLength(2);
        expect(result.every(u => u.city === 'New York')).toBe(true);
      } catch (e: any) {
        expect.fail(`Combining where with limit failed: ${e.message}`);
      }
    });

    it('BUG: combining where with orderBy should work', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      try {
        const result = await wrapped
          .where(eq(users.city, 'New York'))
          .orderBy(asc(users.name));
        expect(result[0].name).toBe('Alice');
        expect(result[1].name).toBe('Charlie');
        expect(result[2].name).toBe('Eve');
      } catch (e: any) {
        expect.fail(`Combining where with orderBy failed: ${e.message}`);
      }
    });

    it('BUG: chaining where -> orderBy -> limit should work', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      try {
        const result = await wrapped
          .where(eq(users.city, 'New York'))
          .orderBy(desc(users.age))
          .limit(1);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Eve'); // Eve is 30, oldest in New York
      } catch (e: any) {
        expect.fail(`Chaining where -> orderBy -> limit failed: ${e.message}`);
      }
    });
  });

  // ==================== Query Execution Count ====================
  describe('query execution optimization', () => {
    it('should only execute query once per await', async () => {
      const query = db.select().from(users).$dynamic();
      
      // Spy on the original where method to count calls
      const originalWhere = query.where.bind(query);
      let whereCallCount = 0;
      query.where = ((...args: Parameters<typeof originalWhere>) => {
        whereCallCount++;
        return originalWhere(...args);
      }) as typeof query.where;
      
      const wrapped = stackedWhereQuery(query);
      wrapped.where(eq(users.city, 'New York'));
      
      await wrapped;
      
      // where should be called exactly once when executing
      expect(whereCallCount).toBe(1);
    });

    it('should execute query again on second await (not cached)', async () => {
      const query = db.select().from(users).$dynamic();
      
      const originalWhere = query.where.bind(query);
      let whereCallCount = 0;
      query.where = ((...args: Parameters<typeof originalWhere>) => {
        whereCallCount++;
        return originalWhere(...args);
      }) as typeof query.where;
      
      const wrapped = stackedWhereQuery(query);
      wrapped.where(eq(users.city, 'New York'));
      
      await wrapped;
      await wrapped;
      
      // where should be called twice (once per await)
      expect(whereCallCount).toBe(2);
    });

    it('multiple where calls should result in single query execution', async () => {
      const query = db.select().from(users).$dynamic();
      
      const originalWhere = query.where.bind(query);
      let whereCallCount = 0;
      query.where = ((...args: Parameters<typeof originalWhere>) => {
        whereCallCount++;
        return originalWhere(...args);
      }) as typeof query.where;
      
      const wrapped = stackedWhereQuery(query);
      
      // Multiple where calls before execution
      wrapped.where(eq(users.city, 'New York'));
      wrapped.where(eq(users.age, 25));
      wrapped.where(gt(users.id, 0));
      
      await wrapped;
      
      // Despite 3 where() calls on wrapped, only 1 actual query.where() call
      // because all conditions are combined with and()
      expect(whereCallCount).toBe(1);
    });
  });

  // ==================== Promise Interface ====================
  describe('promise interface', () => {
    it('should be thenable (work with await)', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      wrapped.where(eq(users.city, 'Chicago'));
      
      const result = await wrapped;
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Diana');
    });

    it('should support .then() directly', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      wrapped.where(eq(users.city, 'Los Angeles'));
      
      const result = await wrapped.then(data => data);
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Bob');
    });

    it('should handle .catch() method', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      wrapped.where(eq(users.city, 'New York'));
      
      const result = await wrapped.catch(() => []);
      expect(result).toHaveLength(3);
    });

    it('should handle .finally() method', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      let finallyCalled = false;
      wrapped.where(eq(users.city, 'New York'));
      
      const result = await wrapped.finally(() => {
        finallyCalled = true;
      });
      
      expect(result).toHaveLength(3);
      expect(finallyCalled).toBe(true);
    });
  });

  // ==================== Instance Isolation ====================
  describe('instance isolation', () => {
    it('should not share conditions between instances', async () => {
      const query1 = db.select().from(users).$dynamic();
      const wrapped1 = stackedWhereQuery(query1);
      
      const query2 = db.select().from(users).$dynamic();
      const wrapped2 = stackedWhereQuery(query2);
      
      wrapped1.where(eq(users.city, 'New York'));
      wrapped2.where(eq(users.city, 'Chicago'));
      
      const result1 = await wrapped1;
      const result2 = await wrapped2;
      
      expect(result1).toHaveLength(3);
      expect(result2).toHaveLength(1);
    });

    it('should handle reusing the same wrapped query multiple times', async () => {
      const query = db.select().from(users).$dynamic();
      const wrapped = stackedWhereQuery(query);
      
      wrapped.where(eq(users.city, 'New York'));
      
      const result1 = await wrapped;
      expect(result1).toHaveLength(3);
      
      const result2 = await wrapped;
      expect(result2).toHaveLength(3);
    });
  });
});
