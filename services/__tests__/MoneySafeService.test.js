/**
 * MoneySafeService Unit Tests
 */

const Database = require('better-sqlite3');
const MoneySafeService = require('../MoneySafeService');
const { createTablesSQL } = require('../../database/schema');

describe('MoneySafeService', () => {
  let db;
  let moneySafeService;

  beforeEach(() => {
    // Create in-memory database for testing
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    // Create tables
    db.exec(createTablesSQL.money_safe);
    db.exec(createTablesSQL.transactions);

    moneySafeService = new MoneySafeService(db);
  });

  afterEach(() => {
    db.close();
  });

  describe('setInitialBalance', () => {
    test('should set initial balance with valid amount', () => {
      const entry = moneySafeService.setInitialBalance(10000);

      expect(entry).toBeDefined();
      expect(entry.id).toBe(1);
      expect(entry.type).toBe('initial');
      expect(entry.amount).toBe(10000);
      expect(entry.description).toBe('Initial balance');
      expect(entry.created_at).toBeDefined();
    });

    test('should accept zero as initial balance', () => {
      const entry = moneySafeService.setInitialBalance(0);

      expect(entry.amount).toBe(0);
    });

    test('should throw error if initial balance already exists', () => {
      moneySafeService.setInitialBalance(10000);

      expect(() => {
        moneySafeService.setInitialBalance(5000);
      }).toThrow('Initial balance has already been set');
    });

    test('should throw error for negative amount', () => {
      expect(() => {
        moneySafeService.setInitialBalance(-1000);
      }).toThrow('Initial balance must be a non-negative number');
    });

    test('should throw error for non-number amount', () => {
      expect(() => {
        moneySafeService.setInitialBalance('10000');
      }).toThrow('Initial balance must be a non-negative number');
    });
  });

  describe('addCash', () => {
    test('should add cash with valid amount and description', () => {
      const entry = moneySafeService.addCash(5000, 'Cash deposit from sales');

      expect(entry).toBeDefined();
      expect(entry.type).toBe('addition');
      expect(entry.amount).toBe(5000);
      expect(entry.description).toBe('Cash deposit from sales');
    });

    test('should trim whitespace from description', () => {
      const entry = moneySafeService.addCash(5000, '  Cash deposit  ');

      expect(entry.description).toBe('Cash deposit');
    });

    test('should throw error for zero amount', () => {
      expect(() => {
        moneySafeService.addCash(0, 'Test');
      }).toThrow('Amount must be a positive number');
    });

    test('should throw error for negative amount', () => {
      expect(() => {
        moneySafeService.addCash(-1000, 'Test');
      }).toThrow('Amount must be a positive number');
    });

    test('should throw error for empty description', () => {
      expect(() => {
        moneySafeService.addCash(5000, '');
      }).toThrow('Description is required');
    });

    test('should throw error for null description', () => {
      expect(() => {
        moneySafeService.addCash(5000, null);
      }).toThrow('Description is required');
    });
  });

  describe('deductCash', () => {
    test('should deduct cash with valid amount and description', () => {
      const entry = moneySafeService.deductCash(2000, 'Cash withdrawal');

      expect(entry).toBeDefined();
      expect(entry.type).toBe('deduction');
      expect(entry.amount).toBe(-2000);
      expect(entry.description).toBe('Cash withdrawal');
    });

    test('should store amount as negative', () => {
      const entry = moneySafeService.deductCash(1500, 'Withdrawal');

      expect(entry.amount).toBe(-1500);
    });

    test('should throw error for zero amount', () => {
      expect(() => {
        moneySafeService.deductCash(0, 'Test');
      }).toThrow('Amount must be a positive number');
    });

    test('should throw error for negative amount', () => {
      expect(() => {
        moneySafeService.deductCash(-1000, 'Test');
      }).toThrow('Amount must be a positive number');
    });

    test('should throw error for empty description', () => {
      expect(() => {
        moneySafeService.deductCash(2000, '');
      }).toThrow('Description is required');
    });
  });

  describe('recordExpense', () => {
    test('should record expense with valid amount and description', () => {
      const entry = moneySafeService.recordExpense(500, 'Electricity bill');

      expect(entry).toBeDefined();
      expect(entry.type).toBe('expense');
      expect(entry.amount).toBe(-500);
      expect(entry.description).toBe('Electricity bill');
    });

    test('should store expense as negative amount', () => {
      const entry = moneySafeService.recordExpense(1200, 'Rent payment');

      expect(entry.amount).toBe(-1200);
    });

    test('should throw error for zero amount', () => {
      expect(() => {
        moneySafeService.recordExpense(0, 'Test');
      }).toThrow('Expense amount must be a positive number');
    });

    test('should throw error for negative amount', () => {
      expect(() => {
        moneySafeService.recordExpense(-500, 'Test');
      }).toThrow('Expense amount must be a positive number');
    });

    test('should throw error for empty description', () => {
      expect(() => {
        moneySafeService.recordExpense(500, '');
      }).toThrow('Expense description is required');
    });
  });

  describe('recordSalePayment', () => {
    beforeEach(() => {
      // Create a transaction for testing
      db.exec(`
        INSERT INTO transactions (id, type, amount, created_at)
        VALUES (1, 'sale', 5000, datetime('now'))
      `);
    });

    test('should record sale payment with valid transaction ID', () => {
      const entry = moneySafeService.recordSalePayment(1, 5000);

      expect(entry).toBeDefined();
      expect(entry.type).toBe('sale');
      expect(entry.amount).toBe(5000);
      expect(entry.transaction_id).toBe(1);
      expect(entry.description).toContain('Transaction #1');
    });

    test('should throw error for non-existent transaction', () => {
      expect(() => {
        moneySafeService.recordSalePayment(999, 5000);
      }).toThrow('Transaction with ID 999 not found');
    });

    test('should throw error for invalid transaction ID', () => {
      expect(() => {
        moneySafeService.recordSalePayment('invalid', 5000);
      }).toThrow('Transaction ID must be a valid number');
    });

    test('should throw error for zero amount', () => {
      expect(() => {
        moneySafeService.recordSalePayment(1, 0);
      }).toThrow('Payment amount must be a positive number');
    });

    test('should throw error for negative amount', () => {
      expect(() => {
        moneySafeService.recordSalePayment(1, -5000);
      }).toThrow('Payment amount must be a positive number');
    });
  });

  describe('getCurrentBalance', () => {
    test('should return zero when no entries exist', () => {
      const balance = moneySafeService.getCurrentBalance();

      expect(balance).toBe(0);
    });

    test('should calculate balance from initial balance only', () => {
      moneySafeService.setInitialBalance(10000);

      const balance = moneySafeService.getCurrentBalance();
      expect(balance).toBe(10000);
    });

    test('should calculate balance with additions', () => {
      moneySafeService.setInitialBalance(10000);
      moneySafeService.addCash(5000, 'Deposit 1');
      moneySafeService.addCash(3000, 'Deposit 2');

      const balance = moneySafeService.getCurrentBalance();
      expect(balance).toBe(18000);
    });

    test('should calculate balance with deductions', () => {
      moneySafeService.setInitialBalance(10000);
      moneySafeService.deductCash(2000, 'Withdrawal 1');
      moneySafeService.deductCash(1500, 'Withdrawal 2');

      const balance = moneySafeService.getCurrentBalance();
      expect(balance).toBe(6500);
    });

    test('should calculate balance with expenses', () => {
      moneySafeService.setInitialBalance(10000);
      moneySafeService.recordExpense(500, 'Electricity');
      moneySafeService.recordExpense(1200, 'Rent');

      const balance = moneySafeService.getCurrentBalance();
      expect(balance).toBe(8300);
    });

    test('should calculate balance with mixed operations', () => {
      moneySafeService.setInitialBalance(10000);
      moneySafeService.addCash(5000, 'Deposit');
      moneySafeService.deductCash(2000, 'Withdrawal');
      moneySafeService.recordExpense(500, 'Expense');
      moneySafeService.addCash(3000, 'Another deposit');

      const balance = moneySafeService.getCurrentBalance();
      expect(balance).toBe(15500); // 10000 + 5000 - 2000 - 500 + 3000
    });

    test('should round balance to 2 decimal places', () => {
      moneySafeService.setInitialBalance(10000.555);
      moneySafeService.addCash(5000.444, 'Deposit');

      const balance = moneySafeService.getCurrentBalance();
      expect(balance).toBe(15001); // Rounded
    });
  });

  describe('getTransactionHistory', () => {
    test('should return empty array when no entries exist', () => {
      const history = moneySafeService.getTransactionHistory();

      expect(history).toEqual([]);
    });

    test('should return all entries in descending order by date', () => {
      moneySafeService.setInitialBalance(10000);
      moneySafeService.addCash(5000, 'Deposit');
      moneySafeService.recordExpense(500, 'Expense');

      const history = moneySafeService.getTransactionHistory();

      expect(history).toHaveLength(3);
      expect(history[0].type).toBe('expense'); // Most recent
      expect(history[1].type).toBe('addition');
      expect(history[2].type).toBe('initial'); // Oldest
    });

    test('should filter by start date', () => {
      moneySafeService.setInitialBalance(10000);
      
      // Wait a bit to ensure different timestamps
      const startDate = new Date();
      
      moneySafeService.addCash(5000, 'Deposit');
      moneySafeService.recordExpense(500, 'Expense');

      const history = moneySafeService.getTransactionHistory({ startDate });

      expect(history.length).toBeGreaterThanOrEqual(2);
      expect(history.some(entry => entry.type === 'initial')).toBe(false);
    });

    test('should filter by end date', () => {
      const endDate = new Date();
      
      moneySafeService.setInitialBalance(10000);
      moneySafeService.addCash(5000, 'Deposit');

      const history = moneySafeService.getTransactionHistory({ endDate });

      expect(history.length).toBeGreaterThanOrEqual(2);
    });

    test('should filter by date range', () => {
      const startDate = new Date();
      
      moneySafeService.setInitialBalance(10000);
      moneySafeService.addCash(5000, 'Deposit');
      
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + 1);

      const history = moneySafeService.getTransactionHistory({ startDate, endDate });

      expect(history.length).toBeGreaterThanOrEqual(2);
    });
  });
});
