/**
 * Database Connection Manager
 * Implements singleton pattern for SQLite database connection
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

class DatabaseManager {
  constructor() {
    if (DatabaseManager.instance) {
      return DatabaseManager.instance;
    }
    
    this.db = null;
    this.dbPath = null;
    DatabaseManager.instance = this;
  }

  /**
   * Initialize database connection
   * Creates database file on first run
   */
  initialize() {
    try {
      // Get user data directory
      const userDataPath = app.getPath('userData');
      
      // Ensure directory exists
      if (!fs.existsSync(userDataPath)) {
        fs.mkdirSync(userDataPath, { recursive: true });
      }

      // Set database path
      this.dbPath = path.join(userDataPath, 'jewelry_management.db');
      
      // Create database connection
      this.db = new Database(this.dbPath, {
        verbose: process.env.NODE_ENV === 'development' ? console.log : null
      });

      // Enable foreign keys
      this.db.pragma('foreign_keys = ON');
      
      // Set journal mode for better performance
      this.db.pragma('journal_mode = WAL');

      console.log(`Database initialized at: ${this.dbPath}`);
      
      return this.db;
    } catch (error) {
      console.error('Database initialization failed:', error);
      throw new Error(`Failed to initialize database: ${error.message}`);
    }
  }

  /**
   * Get database instance
   */
  getDatabase() {
    if (!this.db) {
      throw new Error('Database not initialized. Call initialize() first.');
    }
    return this.db;
  }

  /**
   * Close database connection
   */
  close() {
    if (this.db) {
      try {
        this.db.close();
        console.log('Database connection closed');
      } catch (error) {
        console.error('Error closing database:', error);
      }
    }
  }

  /**
   * Get database path
   */
  getDatabasePath() {
    return this.dbPath;
  }
}

// Export singleton instance
module.exports = new DatabaseManager();
