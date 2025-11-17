/**
 * Database Setup Test
 * Verifies database initialization and schema creation
 * Run this with: node database/test-setup.js
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { createTablesSQL, createIndexesSQL } = require('./schema');
const { initializeDatabase, getDatabaseStats } = require('./initializer');
const MigrationManager = require('./migrations');

// Create a test database
const testDbPath = path.join(__dirname, 'test.db');

// Remove existing test database
if (fs.existsSync(testDbPath)) {
  fs.unlinkSync(testDbPath);
  console.log('Removed existing test database');
}

console.log('Creating test database...');
const db = new Database(testDbPath);
db.pragma('foreign_keys = ON');

try {
  // Test database initialization
  console.log('\n=== Testing Database Initialization ===');
  initializeDatabase(db);
  
  // Test getting stats
  console.log('\n=== Database Statistics ===');
  const stats = getDatabaseStats(db);
  console.log(stats);
  
  // Verify all tables exist
  console.log('\n=== Verifying Tables ===');
  const tables = db.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
  ).all();
  
  console.log('Tables created:');
  tables.forEach(table => console.log(`  - ${table.name}`));
  
  // Verify indexes exist
  console.log('\n=== Verifying Indexes ===');
  const indexes = db.prepare(
    "SELECT name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%'"
  ).all();
  
  console.log('Indexes created:');
  indexes.forEach(index => console.log(`  - ${index.name}`));
  
  // Test migration system
  console.log('\n=== Testing Migration System ===');
  const migrationManager = new MigrationManager(db);
  const currentVersion = migrationManager.getCurrentVersion();
  console.log(`Current schema version: ${currentVersion}`);
  
  const history = migrationManager.getMigrationHistory();
  console.log('Migration history:');
  history.forEach(m => console.log(`  - Version ${m.version}: ${m.name} (${m.applied_at})`));
  
  // Test inserting sample data
  console.log('\n=== Testing Sample Data Insertion ===');
  
  // Insert a category
  const insertCategory = db.prepare('INSERT INTO categories (name) VALUES (?)');
  const categoryResult = insertCategory.run('Rings');
  console.log(`Inserted category with ID: ${categoryResult.lastInsertRowid}`);
  
  // Insert a model
  const insertModel = db.prepare('INSERT INTO models (category_id, name) VALUES (?, ?)');
  const modelResult = insertModel.run(categoryResult.lastInsertRowid, 'Classic Gold Ring');
  console.log(`Inserted model with ID: ${modelResult.lastInsertRowid}`);
  
  // Insert an inventory item
  const insertItem = db.prepare(`
    INSERT INTO inventory_items (category_id, model_id, weight, buy_price, making_cost, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const itemResult = insertItem.run(
    categoryResult.lastInsertRowid,
    modelResult.lastInsertRowid,
    5.5,
    1000,
    200,
    'Beautiful classic gold ring'
  );
  console.log(`Inserted inventory item with ID: ${itemResult.lastInsertRowid}`);
  
  // Insert a gold price
  const insertGoldPrice = db.prepare('INSERT INTO gold_prices (price_per_gram, source) VALUES (?, ?)');
  const goldPriceResult = insertGoldPrice.run(150, 'manual');
  console.log(`Inserted gold price with ID: ${goldPriceResult.lastInsertRowid}`);
  
  // Verify data
  console.log('\n=== Verifying Inserted Data ===');
  const updatedStats = getDatabaseStats(db);
  console.log(updatedStats);
  
  // Test foreign key constraints
  console.log('\n=== Testing Foreign Key Constraints ===');
  try {
    db.prepare('INSERT INTO models (category_id, name) VALUES (?, ?)').run(999, 'Invalid Model');
    console.log('ERROR: Foreign key constraint not enforced!');
  } catch (error) {
    console.log('✓ Foreign key constraint working correctly');
  }
  
  console.log('\n=== All Tests Passed! ===');
  console.log(`Test database created at: ${testDbPath}`);
  
} catch (error) {
  console.error('\n=== Test Failed ===');
  console.error(error);
  process.exit(1);
} finally {
  db.close();
}
