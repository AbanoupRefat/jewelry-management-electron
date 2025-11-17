/**
 * Database Schema Creation Scripts
 * Defines all tables and indexes for the Jewelry Management System
 */

const createTablesSQL = {
  categories: `
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `,

  models: `
    CREATE TABLE IF NOT EXISTS models (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id),
      UNIQUE(category_id, name)
    )
  `,

  inventory_items: `
    CREATE TABLE IF NOT EXISTS inventory_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      model_id INTEGER NOT NULL,
      weight REAL NOT NULL,
      buy_price REAL NOT NULL,
      making_cost REAL NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id),
      FOREIGN KEY (model_id) REFERENCES models(id)
    )
  `,

  gold_prices: `
    CREATE TABLE IF NOT EXISTS gold_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      price_per_gram REAL NOT NULL,
      source TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `,

  transactions: `
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      inventory_item_id INTEGER,
      amount REAL NOT NULL,
      gold_price_at_sale REAL,
      calculated_sell_price REAL,
      profit REAL,
      description TEXT,
      customer_name TEXT,
      trader_name TEXT,
      parent_transaction_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id),
      FOREIGN KEY (parent_transaction_id) REFERENCES transactions(id)
    )
  `,

  reservations: `
    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id INTEGER NOT NULL,
      customer_name TEXT NOT NULL,
      total_price REAL NOT NULL,
      amount_paid REAL NOT NULL,
      remaining_balance REAL NOT NULL,
      status TEXT DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME,
      FOREIGN KEY (transaction_id) REFERENCES transactions(id)
    )
  `,

  reservation_payments: `
    CREATE TABLE IF NOT EXISTS reservation_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reservation_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (reservation_id) REFERENCES reservations(id)
    )
  `,

  trader_loans: `
    CREATE TABLE IF NOT EXISTS trader_loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trader_name TEXT NOT NULL,
      loan_type TEXT NOT NULL,
      amount REAL NOT NULL,
      amount_repaid REAL DEFAULT 0,
      remaining_balance REAL NOT NULL,
      status TEXT DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME
    )
  `,

  loan_repayments: `
    CREATE TABLE IF NOT EXISTS loan_repayments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      loan_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      repayment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (loan_id) REFERENCES trader_loans(id)
    )
  `,

  money_safe: `
    CREATE TABLE IF NOT EXISTS money_safe (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      description TEXT,
      transaction_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (transaction_id) REFERENCES transactions(id)
    )
  `,

  memo_transactions: `
    CREATE TABLE IF NOT EXISTS memo_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      description TEXT NOT NULL,
      amount REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME
    )
  `,

  invoices: `
    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id INTEGER NOT NULL,
      invoice_number TEXT NOT NULL UNIQUE,
      customer_name TEXT,
      items_json TEXT NOT NULL,
      total_amount REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (transaction_id) REFERENCES transactions(id)
    )
  `
};

const createIndexesSQL = [
  // Inventory items indexes
  'CREATE INDEX IF NOT EXISTS idx_inventory_category ON inventory_items(category_id)',
  'CREATE INDEX IF NOT EXISTS idx_inventory_model ON inventory_items(model_id)',
  'CREATE INDEX IF NOT EXISTS idx_inventory_created ON inventory_items(created_at)',
  
  // Models index
  'CREATE INDEX IF NOT EXISTS idx_models_category ON models(category_id)',
  
  // Transactions indexes
  'CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type)',
  'CREATE INDEX IF NOT EXISTS idx_transactions_created ON transactions(created_at)',
  'CREATE INDEX IF NOT EXISTS idx_transactions_item ON transactions(inventory_item_id)',
  
  // Reservations indexes
  'CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status)',
  'CREATE INDEX IF NOT EXISTS idx_reservations_transaction ON reservations(transaction_id)',
  
  // Trader loans indexes
  'CREATE INDEX IF NOT EXISTS idx_loans_status ON trader_loans(status)',
  'CREATE INDEX IF NOT EXISTS idx_loans_type ON trader_loans(loan_type)',
  
  // Money safe indexes
  'CREATE INDEX IF NOT EXISTS idx_money_safe_type ON money_safe(type)',
  'CREATE INDEX IF NOT EXISTS idx_money_safe_created ON money_safe(created_at)',
  
  // Gold prices index
  'CREATE INDEX IF NOT EXISTS idx_gold_prices_created ON gold_prices(created_at)'
];

module.exports = {
  createTablesSQL,
  createIndexesSQL
};
