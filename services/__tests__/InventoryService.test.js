/**
 * InventoryService Unit Tests
 */

const Database = require('better-sqlite3');
const InventoryService = require('../InventoryService');
const { createTablesSQL } = require('../../database/schema');

describe('InventoryService', () => {
  let db;
  let inventoryService;
  let categoryId;
  let modelId;

  beforeEach(() => {
    // Create in-memory database for testing
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    // Create tables
    db.exec(createTablesSQL.categories);
    db.exec(createTablesSQL.models);
    db.exec(createTablesSQL.inventory_items);
    db.exec(createTablesSQL.gold_prices);
    db.exec(createTablesSQL.transactions);

    inventoryService = new InventoryService(db);

    // Create test category and model
    const categoryResult = db.prepare('INSERT INTO categories (name) VALUES (?)').run('Rings');
    categoryId = categoryResult.lastInsertRowid;

    const modelResult = db.prepare('INSERT INTO models (category_id, name) VALUES (?, ?)').run(categoryId, 'Classic Ring');
    modelId = modelResult.lastInsertRowid;
  });

  afterEach(() => {
    db.close();
  });

  describe('createItem', () => {
    test('should create inventory item with valid data', () => {
      const item = inventoryService.createItem({
        categoryId,
        modelId,
        weight: 5.5,
        buyPrice: 1000,
        makingCost: 200,
        description: 'Gold ring'
      });

      expect(item).toBeDefined();
      expect(item.id).toBe(1);
      expect(item.weight).toBe(5.5);
      expect(item.buy_price).toBe(1000);
      expect(item.making_cost).toBe(200);
      expect(item.description).toBe('Gold ring');
    });

    test('should throw error for invalid category', () => {
      expect(() => {
        inventoryService.createItem({
          categoryId: 999,
          modelId,
          weight: 5.5,
          buyPrice: 1000,
          makingCost: 200
        });
      }).toThrow('Category with ID 999 not found');
    });

    test('should throw error for model category mismatch', () => {
      const category2Result = db.prepare('INSERT INTO categories (name) VALUES (?)').run('Necklaces');
      const category2Id = category2Result.lastInsertRowid;

      expect(() => {
        inventoryService.createItem({
          categoryId: category2Id,
          modelId,
          weight: 5.5,
          buyPrice: 1000,
          makingCost: 200
        });
      }).toThrow('Model does not belong to the specified category');
    });
  });

  describe('getAllItems', () => {
    test('should return all items', () => {
      inventoryService.createItem({
        categoryId,
        modelId,
        weight: 5.5,
        buyPrice: 1000,
        makingCost: 200
      });

      const items = inventoryService.getAllItems();
      expect(items).toHaveLength(1);
      expect(items[0].category_name).toBe('Rings');
      expect(items[0].model_name).toBe('Classic Ring');
    });

    test('should filter by category', () => {
      inventoryService.createItem({
        categoryId,
        modelId,
        weight: 5.5,
        buyPrice: 1000,
        makingCost: 200
      });

      const items = inventoryService.getAllItems({ categoryId });
      expect(items).toHaveLength(1);
    });
  });

  describe('calculateSellPrice', () => {
    test('should calculate sell price correctly', () => {
      const item = { weight: 10, makingCost: 200 };
      const goldPrice = 150;
      
      const sellPrice = inventoryService.calculateSellPrice(item, goldPrice);
      
      expect(sellPrice).toBe(1700); // (10 * 150) + 200
    });

    test('should include profit margin', () => {
      const item = { weight: 10, makingCost: 200 };
      const goldPrice = 150;
      const profitMargin = 100;
      
      const sellPrice = inventoryService.calculateSellPrice(item, goldPrice, profitMargin);
      
      expect(sellPrice).toBe(1800); // (10 * 150) + 200 + 100
    });
  });

  describe('getTotalInventoryValue', () => {
    test('should return 0 for empty inventory', () => {
      const value = inventoryService.getTotalInventoryValue();
      expect(value).toBe(0);
    });

    test('should calculate total inventory value', () => {
      inventoryService.createItem({
        categoryId,
        modelId,
        weight: 5.5,
        buyPrice: 1000,
        makingCost: 200
      });

      inventoryService.createItem({
        categoryId,
        modelId,
        weight: 3.0,
        buyPrice: 500,
        makingCost: 100
      });

      const value = inventoryService.getTotalInventoryValue();
      expect(value).toBe(1800); // (1000 + 200) + (500 + 100)
    });
  });
});
