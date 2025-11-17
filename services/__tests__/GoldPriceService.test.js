/**
 * GoldPriceService Unit Tests
 */

const Database = require('better-sqlite3');
const GoldPriceService = require('../GoldPriceService');
const { createTablesSQL } = require('../../database/schema');

describe('GoldPriceService', () => {
  let db;
  let goldPriceService;

  beforeEach(() => {
    // Create in-memory database for testing
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    // Create gold_prices table
    db.exec(createTablesSQL.gold_prices);

    goldPriceService = new GoldPriceService(db);
  });

  afterEach(() => {
    db.close();
  });

  describe('setManualPrice', () => {
    test('should set manual gold price', () => {
      const price = goldPriceService.setManualPrice(2500.50);

      expect(price).toBeDefined();
      expect(price.id).toBe(1);
      expect(price.price_per_gram).toBe(2500.50);
      expect(price.source).toBe('manual');
      expect(price.created_at).toBeDefined();
    });

    test('should throw error for invalid price', () => {
      expect(() => {
        goldPriceService.setManualPrice(-100);
      }).toThrow('Price must be a positive number');
    });

    test('should throw error for zero price', () => {
      expect(() => {
        goldPriceService.setManualPrice(0);
      }).toThrow('Price must be a positive number');
    });

    test('should throw error for non-number price', () => {
      expect(() => {
        goldPriceService.setManualPrice('invalid');
      }).toThrow('Price must be a positive number');
    });
  });

  describe('getCurrentPrice', () => {
    test('should return null when no prices exist', () => {
      const price = goldPriceService.getCurrentPrice();

      expect(price).toBeNull();
    });

    test('should return latest gold price', () => {
      goldPriceService.setManualPrice(2400);
      goldPriceService.setManualPrice(2500);
      goldPriceService.setManualPrice(2600);

      const current = goldPriceService.getCurrentPrice();

      expect(current).toBeDefined();
      expect(current.price_per_gram).toBe(2600);
    });
  });

  describe('getPriceHistory', () => {
    test('should return empty array when no prices exist', () => {
      const history = goldPriceService.getPriceHistory();

      expect(history).toEqual([]);
    });

    test('should return price history with default limit', () => {
      // Add 15 prices
      for (let i = 1; i <= 15; i++) {
        goldPriceService.setManualPrice(2000 + i * 10);
      }

      const history = goldPriceService.getPriceHistory();

      expect(history).toHaveLength(10); // Default limit is 10
      expect(history[0].price_per_gram).toBe(2150); // Latest price
    });

    test('should return price history with custom limit', () => {
      goldPriceService.setManualPrice(2400);
      goldPriceService.setManualPrice(2500);
      goldPriceService.setManualPrice(2600);

      const history = goldPriceService.getPriceHistory(2);

      expect(history).toHaveLength(2);
      expect(history[0].price_per_gram).toBe(2600);
      expect(history[1].price_per_gram).toBe(2500);
    });

    test('should throw error for invalid limit', () => {
      expect(() => {
        goldPriceService.getPriceHistory(-5);
      }).toThrow('Limit must be a positive number');
    });
  });

  describe('isOnline', () => {
    test('should check internet connectivity', async () => {
      const online = await goldPriceService.isOnline();

      expect(typeof online).toBe('boolean');
    });
  });

  describe('fetchCurrentPrice', () => {
    test('should fetch and store price from API', async () => {
      const priceRecord = await goldPriceService.fetchCurrentPrice();

      expect(priceRecord).toBeDefined();
      expect(priceRecord.price_per_gram).toBeGreaterThan(0);
      expect(priceRecord.source).toBe('api');
    });
  });
});
