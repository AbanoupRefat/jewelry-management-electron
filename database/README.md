# Database Infrastructure

This directory contains the SQLite database infrastructure for the Jewelry Management System.

## Structure

- **connection.js**: Database connection manager with singleton pattern
- **schema.js**: SQL schema definitions for all 12 tables and indexes
- **initializer.js**: Database initialization and setup functions
- **migrations.js**: Migration system for schema updates
- **migrations/index.js**: Migration definitions
- **index.js**: Main entry point for database operations

## Tables

The database includes the following tables:

1. **categories**: Jewelry categories (rings, necklaces, etc.)
2. **models**: Specific designs within categories
3. **inventory_items**: Individual jewelry pieces in stock
4. **gold_prices**: Historical gold price data
5. **transactions**: All financial transactions
6. **reservations**: Customer reservations with installment payments
7. **reservation_payments**: Payment records for reservations
8. **trader_loans**: Money lent to or borrowed from traders
9. **loan_repayments**: Repayment records for loans
10. **money_safe**: Cash register tracking
11. **memo_transactions**: Non-financial record-keeping entries
12. **invoices**: Generated invoices for sales

## Indexes

Performance indexes are created on:
- `inventory_items`: category_id, model_id, created_at
- `models`: category_id
- `transactions`: type, created_at, inventory_item_id
- `reservations`: status, transaction_id
- `trader_loans`: status, loan_type
- `money_safe`: type, created_at
- `gold_prices`: created_at

## Usage

The database is automatically initialized when the application starts:

```javascript
const { setupDatabase, getDatabase } = require('./database');

// Initialize on app start
await setupDatabase();

// Get database instance
const db = getDatabase();

// Use database
const categories = db.prepare('SELECT * FROM categories').all();
```

## Migration System

To add a new migration, edit `database/migrations/index.js`:

```javascript
{
  version: 2,
  name: 'add_barcode_column',
  up: (db) => {
    db.exec('ALTER TABLE inventory_items ADD COLUMN barcode TEXT');
    db.exec('CREATE INDEX idx_inventory_barcode ON inventory_items(barcode)');
  }
}
```

Migrations are automatically applied on application startup.

## Error Handling

The database system includes comprehensive error handling:
- Connection failures are logged and cause graceful app shutdown
- Foreign key constraints are enforced
- Transactions are used for multi-step operations
- Rollback on errors

## Testing

To test the database setup with Electron (which has prebuilt binaries):

```bash
npm start
```

Check the console for database initialization messages and the database file location.

## Database Location

The database file is stored in the user's application data directory:
- Windows: `%APPDATA%/jewelry-management-system/jewelry_management.db`
- macOS: `~/Library/Application Support/jewelry-management-system/jewelry_management.db`
- Linux: `~/.config/jewelry-management-system/jewelry_management.db`

## Notes

- **better-sqlite3** is used for synchronous, high-performance SQLite access
- Foreign keys are enabled for referential integrity
- WAL (Write-Ahead Logging) mode is enabled for better concurrency
- The database is automatically backed up before migrations
