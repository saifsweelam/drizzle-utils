import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { paginateQuery, paginateWithTotal, type PaginationOptions } from '../../src/queries/paginate';

describe('paginate', () => {
  const products = sqliteTable('products', {
    id: integer('id').primaryKey(),
    name: text('name').notNull(),
    price: integer('price').notNull(),
  });

  let db: ReturnType<typeof drizzle>;
  let sqlite: Database.Database;

  beforeAll(() => {
    sqlite = new Database(':memory:');
    db = drizzle(sqlite);
    
    sqlite.exec(`
      CREATE TABLE products (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        price INTEGER NOT NULL
      )
    `);
  });

  beforeEach(() => {
    sqlite.exec('DELETE FROM products');
    // Insert 10 products for pagination tests
    sqlite.exec(`
      INSERT INTO products (id, name, price) VALUES
        (1, 'Product A', 100),
        (2, 'Product B', 200),
        (3, 'Product C', 150),
        (4, 'Product D', 300),
        (5, 'Product E', 250),
        (6, 'Product F', 175),
        (7, 'Product G', 225),
        (8, 'Product H', 125),
        (9, 'Product I', 275),
        (10, 'Product J', 350)
    `);
  });

  // ==================== paginateQuery ====================
  describe('paginateQuery', () => {
    describe('page pagination', () => {
      it('should paginate first page with limit', async () => {
        const query = db.select().from(products).$dynamic();
        const options: PaginationOptions = { page: 1, limit: 3 };
        
        const result = await paginateQuery(query, options);
        
        expect(result).toHaveLength(3);
        expect(result[0].id).toBe(1);
        expect(result[2].id).toBe(3);
      });

      it('should paginate second page with limit', async () => {
        const query = db.select().from(products).$dynamic();
        const options: PaginationOptions = { page: 2, limit: 3 };
        
        const result = await paginateQuery(query, options);
        
        expect(result).toHaveLength(3);
        expect(result[0].id).toBe(4);
        expect(result[2].id).toBe(6);
      });

      it('should paginate third page with limit', async () => {
        const query = db.select().from(products).$dynamic();
        const options: PaginationOptions = { page: 3, limit: 3 };
        
        const result = await paginateQuery(query, options);
        
        expect(result).toHaveLength(3);
        expect(result[0].id).toBe(7);
        expect(result[2].id).toBe(9);
      });

      it('should paginate last partial page', async () => {
        const query = db.select().from(products).$dynamic();
        const options: PaginationOptions = { page: 4, limit: 3 };
        
        const result = await paginateQuery(query, options);
        
        expect(result).toHaveLength(1);
        expect(result[0].id).toBe(10);
      });

      it('should return empty for page beyond data', async () => {
        const query = db.select().from(products).$dynamic();
        const options: PaginationOptions = { page: 5, limit: 3 };
        
        const result = await paginateQuery(query, options);
        
        expect(result).toHaveLength(0);
      });

      it('should paginate with custom offset instead of page', async () => {
        const query = db.select().from(products).$dynamic();
        const options: PaginationOptions = { offset: 5, limit: 3 };
        
        const result = await paginateQuery(query, options);
        
        // Should start from 6th item
        expect(result).toHaveLength(3);
        expect(result[0].id).toBe(6);
        expect(result[1].id).toBe(7);
        expect(result[2].id).toBe(8);
      });

      it('should use offset over page when both provided', async () => {
        const query = db.select().from(products).$dynamic();
        const options: PaginationOptions = { page: 1, limit: 2, offset: 3 };
        
        const result = await paginateQuery(query, options);
        
        expect(result).toHaveLength(2);
        expect(result[0].id).toBe(4);
        expect(result[1].id).toBe(5);
      });
    });
  });

  // ==================== paginateWithTotal ====================
  describe('paginateWithTotal', () => {
    it('should return total count and paginated data', async () => {
        const query = db.select().from(products).$dynamic();
        const options: PaginationOptions = { page: 1, limit: 3 };
        
        const result = await paginateWithTotal(db, query, options);
        
        expect(result.total).toBe(10);
        expect(result.data).toHaveLength(3);
      });

      it('should return total even for empty page', async () => {
        const query = db.select().from(products).$dynamic();
        const options: PaginationOptions = { page: 10, limit: 3 };
        
        const result = await paginateWithTotal(db, query, options);
        
        expect(result.total).toBe(10);
        expect(result.data).toHaveLength(0);
      });

    it('should return correct total for partial page', async () => {
      const query = db.select().from(products).$dynamic();
      const options: PaginationOptions = { page: 4, limit: 3 };
      
      const result = await paginateWithTotal(db, query, options);
      
      expect(result.total).toBe(10);
      expect(result.data).toHaveLength(1);
    });

    it('should return filtered total count', async () => {
      // Filter products with price > 200
      const query = db.select().from(products).$dynamic();
      const filteredQuery = query.where(
        (await import('drizzle-orm')).gt(products.price, 200)
      );
      const options: PaginationOptions = { page: 1, limit: 2 };
      
      const result = await paginateWithTotal(db, filteredQuery as any, options);
      
      // Products with price > 200: 250, 300, 225, 275, 350 = 5 items
      expect(result.total).toBe(5);
      expect(result.data).toHaveLength(2);
    });
  });
});
