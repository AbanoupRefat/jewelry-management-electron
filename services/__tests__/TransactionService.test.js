/**
 * TransactionService Unit Tests
 */

const Database = require('better-sqlite3');
const TransactionService = require('../TransactionService');
const InventoryService = require('../InventoryService');
const MoneySafeService = require('../MoneySafeService');
const { createTablesSQL } = require('../../database/schema');

describe('TransactionService', () => {
  let db;
  let transactionService;
  let inventoryService;
  let moneySafeService;
  let categoryId;
  let modelId;
  let inventoryItemId;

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
    db.exec(createTablesSQL.money_safe);

    inventoryService = new InventoryService(db);
    moneySafeService = new MoneySafeService(db);
    transactionService = new TransactionService(db, inventoryService, moneySafeService);

    // Create test category and model
    const categoryResult = db.prepare('INSERT INTO categories (name) VALUES (?)').run('Rings');
    categoryId = categoryResult.lastInsertRowid;

    const modelResult = db.prepare('INSERT INTO models (category_id, name) VALUES (?, ?)').run(categoryId, 'Classic Ring');
    modelId = modelResult.lastInsertRowid;

    // Create test inventory item
    const item = inventoryService.createItem({
      categoryId,
      modelId,
      weight: 10,
      buyPrice: 1000,
      makingCost: 200,
      description: 'Test ring'
    });
    inventoryItemId = item.id;

    // Set initial money safe balance
    moneySafeService.setInitialBalance(5000);
  });

  afterEach(() => {
    db.close();
  });

  describe('createSale', () => {
    test('should create sale transaction and remove item from inventory', () => {
      const saleData = {
        inventoryItemId,
        customerName: 'John Doe',
        goldPriceAtSale: 150,
        calculatedSellPrice: 1700,
        actualSalePrice: 1800
      };

      const transaction = transactionService.createSale(saleData);

      expect(transaction).toBeDefined();
      expect(transaction.type).toBe('sale');
      expect(transaction.amount).toBe(1800);
      expect(transaction.profit).toBe(600); // 1800 - (1000 + 200)
      expect(transaction.customer_name).toBe('John Doe');

      // Verify item is removed from inventory
      const item = inventoryService.getItemById(inventoryItemId);
      expect(item).toBeNull();

      // Verify money safe is updated
      const balance = moneySafeService.getCurrentBalance();
      expect(balance).toBe(6800); // 5000 + 1800
    });

    test('should throw error for invalid inventory item', () => {
      const saleData = {
        inventoryItemId: 999,
        goldPriceAtSale: 150,
        calculatedSellPrice: 1700,
        actualSalePrice: 1800
      };

      expect(() => {
        transactionService.createSale(saleData);
      }).toThrow('Inventory item with ID 999 not found');
    });

    test('should throw error for missing required fields', () => {
      expect(() => {
        transactionService.createSale({});
      }).toThrow();
    });
  });

  describe('createPurchase', () => {
    test('should create purchase transaction and add item to inventory', () => {
      const purchaseData = {
        categoryId,
        modelId,
        weight: 5,
        buyPrice: 500,
        makingCost: 100,
        description: 'New ring',
        supplierName: 'Gold Supplier Inc'
      };

      const transaction = transactionService.createPurchase(purchaseData);

      expect(transaction).toBeDefined();
      expect(transaction.type).toBe('purchase');
      expect(transaction.amount).toBe(600); // 500 + 100
      expect(transaction.customer_name).toBe('Gold Supplier Inc');

      // Verify item is added to inventory
      const items = inventoryService.getAllItems();
      expect(items.length).toBe(2); // Original item + new purchase
    });

    test('should throw error for invalid category', () => {
      const purchaseData = {
        categoryId: 999,
        modelId,
        weight: 5,
        buyPrice: 500,
        makingCost: 100
      };

      expect(() => {
        transactionService.createPurchase(purchaseData);
      }).toThrow('Category with ID 999 not found');
    });
  });

  describe('getAllTransactions', () => {
    test('should return all transactions', () => {
      // Create a sale
      transactionService.createSale({
        inventoryItemId,
        goldPriceAtSale: 150,
        calculatedSellPrice: 1700,
        actualSalePrice: 1800
      });

      // Create a purchase
      transactionService.createPurchase({
        categoryId,
        modelId,
        weight: 5,
        buyPrice: 500,
        makingCost: 100
      });

      const transactions = transactionService.getAllTransactions();
      expect(transactions).toHaveLength(2);
    });

    test('should filter by type', () => {
      transactionService.createSale({
        inventoryItemId,
        goldPriceAtSale: 150,
        calculatedSellPrice: 1700,
        actualSalePrice: 1800
      });

      const transactions = transactionService.getAllTransactions({ type: 'sale' });
      expect(transactions).toHaveLength(1);
      expect(transactions[0].type).toBe('sale');
    });
  });

  describe('getTransactionById', () => {
    test('should return transaction by ID', () => {
      const created = transactionService.createSale({
        inventoryItemId,
        goldPriceAtSale: 150,
        calculatedSellPrice: 1700,
        actualSalePrice: 1800
      });

      const transaction = transactionService.getTransactionById(created.id);
      expect(transaction).toBeDefined();
      expect(transaction.id).toBe(created.id);
    });

    test('should return null for non-existent transaction', () => {
      const transaction = transactionService.getTransactionById(999);
      expect(transaction).toBeNull();
    });
  });

  describe('calculateProfit', () => {
    test('should calculate profit for all sales', () => {
      // Create first sale
      transactionService.createSale({
        inventoryItemId,
        goldPriceAtSale: 150,
        calculatedSellPrice: 1700,
        actualSalePrice: 1800
      });

      // Create another item and sell it
      const item2 = inventoryService.createItem({
        categoryId,
        modelId,
        weight: 5,
        buyPrice: 500,
        makingCost: 100
      });

      transactionService.createSale({
        inventoryItemId: item2.id,
        goldPriceAtSale: 150,
        calculatedSellPrice: 850,
        actualSalePrice: 900
      });

      const analytics = transactionService.calculateProfit();

      expect(analytics.itemsSold).toBe(2);
      expect(analytics.totalRevenue).toBe(2700); // 1800 + 900
      expect(analytics.totalCosts).toBe(1800); // (1000 + 200) + (500 + 100)
      expect(analytics.totalProfit).toBe(900); // 600 + 300
      expect(analytics.averageProfitPerItem).toBe(450); // 900 / 2
      expect(analytics.profitBreakdown).toHaveLength(2);
    });

    test('should return zero values for no sales', () => {
      const analytics = transactionService.calculateProfit();

      expect(analytics.itemsSold).toBe(0);
      expect(analytics.totalRevenue).toBe(0);
      expect(analytics.totalCosts).toBe(0);
      expect(analytics.totalProfit).toBe(0);
      expect(analytics.averageProfitPerItem).toBe(0);
    });
  });

  describe('getProfitByCategory', () => {
    test('should calculate profit for specific category', () => {
      transactionService.createSale({
        inventoryItemId,
        goldPriceAtSale: 150,
        calculatedSellPrice: 1700,
        actualSalePrice: 1800
      });

      const profit = transactionService.getProfitByCategory(categoryId);
      expect(profit).toBe(600); // 1800 - (1000 + 200)
    });

    test('should return 0 for category with no sales', () => {
      const category2Result = db.prepare('INSERT INTO categories (name) VALUES (?)').run('Necklaces');
      const category2Id = category2Result.lastInsertRowid;

      const profit = transactionService.getProfitByCategory(category2Id);
      expect(profit).toBe(0);
    });
  });
});
