/**
 * Database Initializer
 * Sets up database schema and runs migrations
 */

const { createTablesSQL, createIndexesSQL } = require('./schema');
const MigrationManager = require('./migrations');

/**
 * Initialize database schema
 * Creates all tables and indexes on first run
 */
function initializeDatabase(db) {
  try {
    console.log('Initializing database schema...');
    
    // Start transaction for schema creation
    db.exec('BEGIN TRANSACTION');
    
    // Create all tables
    const tableNames = Object.keys(createTablesSQL);
    for (const tableName of tableNames) {
      console.log(`Creating table: ${tableName}`);
      db.exec(createTablesSQL[tableName]);
    }
    
    // Create all indexes
    console.log('Creating indexes...');
    for (const indexSQL of createIndexesSQL) {
      db.exec(indexSQL);
    }
    
    // Commit transaction
    db.exec('COMMIT');
    
    console.log('Database schema initialized successfully');
    
    // Initialize migration system
    const migrationManager = new MigrationManager(db);
    migrationManager.initializeMigrationsTable();
    
    // Record initial schema as version 1
    const currentVersion = migrationManager.getCurrentVersion();
    if (currentVersion === 0) {
      migrationManager.recordMigration(1, 'initial_schema');
      console.log('Initial schema version recorded');
    }
    
    return true;
  } catch (error) {
    // Rollback on error
    try {
      db.exec('ROLLBACK');
    } catch (rollbackError) {
      console.error('Rollback failed:', rollbackError);
    }
    
    console.error('Database initialization failed:', error);
    throw new Error(`Failed to initialize database schema: ${error.message}`);
  }
}

/**
 * Run database migrations
 */
function runMigrations(db, migrations = []) {
  try {
    const migrationManager = new MigrationManager(db);
    migrationManager.runMigrations(migrations);
    return true;
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  }
}

/**
 * Get database statistics
 */
function getDatabaseStats(db) {
  try {
    const stats = {};
    
    // Get table counts
    const tables = [
      'categories',
      'models',
      'inventory_items',
      'gold_prices',
      'transactions',
      'reservations',
      'trader_loans',
      'money_safe',
      'memo_transactions',
      'invoices'
    ];
    
    for (const table of tables) {
      const result = db.prepare(`SELECT COUNT(*) as count FROM ${table}`).get();
      stats[table] = result.count;
    }
    
    return stats;
  } catch (error) {
    console.error('Failed to get database stats:', error);
    return null;
  }
}

module.exports = {
  initializeDatabase,
  runMigrations,
  getDatabaseStats
};
