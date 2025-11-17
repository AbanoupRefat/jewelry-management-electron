/**
 * Database Module
 * Main entry point for database operations
 */

const dbManager = require('./connection');
const { initializeDatabase, runMigrations, getDatabaseStats } = require('./initializer');
const migrations = require('./migrations/index');

/**
 * Setup and initialize database
 * Call this when the application starts
 */
async function setupDatabase() {
  try {
    // Initialize connection
    const db = dbManager.initialize();
    
    // Create schema
    initializeDatabase(db);
    
    // Run any pending migrations
    runMigrations(db, migrations);
    
    // Log database stats
    const stats = getDatabaseStats(db);
    if (stats) {
      console.log('Database statistics:', stats);
    }
    
    return db;
  } catch (error) {
    console.error('Database setup failed:', error);
    throw error;
  }
}

/**
 * Get database instance
 */
function getDatabase() {
  return dbManager.getDatabase();
}

/**
 * Close database connection
 */
function closeDatabase() {
  dbManager.close();
}

/**
 * Get database path
 */
function getDatabasePath() {
  return dbManager.getDatabasePath();
}

module.exports = {
  setupDatabase,
  getDatabase,
  closeDatabase,
  getDatabasePath,
  getDatabaseStats
};
