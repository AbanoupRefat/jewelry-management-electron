/**
 * Database Migration System
 * Handles schema updates and versioning
 */

const fs = require('fs');
const path = require('path');

class MigrationManager {
  constructor(db) {
    this.db = db;
    this.migrationsTable = 'schema_migrations';
  }

  /**
   * Initialize migrations table
   */
  initializeMigrationsTable() {
    const createMigrationsTable = `
      CREATE TABLE IF NOT EXISTS ${this.migrationsTable} (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        version INTEGER NOT NULL UNIQUE,
        name TEXT NOT NULL,
        applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `;
    
    this.db.exec(createMigrationsTable);
  }

  /**
   * Get current schema version
   */
  getCurrentVersion() {
    try {
      const result = this.db.prepare(
        `SELECT MAX(version) as version FROM ${this.migrationsTable}`
      ).get();
      
      return result.version || 0;
    } catch (error) {
      return 0;
    }
  }

  /**
   * Record migration
   */
  recordMigration(version, name) {
    const stmt = this.db.prepare(
      `INSERT INTO ${this.migrationsTable} (version, name) VALUES (?, ?)`
    );
    stmt.run(version, name);
  }

  /**
   * Check if migration has been applied
   */
  isMigrationApplied(version) {
    const result = this.db.prepare(
      `SELECT COUNT(*) as count FROM ${this.migrationsTable} WHERE version = ?`
    ).get(version);
    
    return result.count > 0;
  }

  /**
   * Run a single migration
   */
  runMigration(migration) {
    const { version, name, up } = migration;
    
    if (this.isMigrationApplied(version)) {
      console.log(`Migration ${version} (${name}) already applied, skipping...`);
      return;
    }

    console.log(`Applying migration ${version}: ${name}`);
    
    try {
      // Start transaction
      this.db.exec('BEGIN TRANSACTION');
      
      // Run migration
      up(this.db);
      
      // Record migration
      this.recordMigration(version, name);
      
      // Commit transaction
      this.db.exec('COMMIT');
      
      console.log(`Migration ${version} (${name}) applied successfully`);
    } catch (error) {
      // Rollback on error
      this.db.exec('ROLLBACK');
      throw new Error(`Migration ${version} (${name}) failed: ${error.message}`);
    }
  }

  /**
   * Run all pending migrations
   */
  runMigrations(migrations) {
    this.initializeMigrationsTable();
    
    const currentVersion = this.getCurrentVersion();
    console.log(`Current schema version: ${currentVersion}`);
    
    // Sort migrations by version
    const sortedMigrations = migrations.sort((a, b) => a.version - b.version);
    
    // Run pending migrations
    for (const migration of sortedMigrations) {
      if (migration.version > currentVersion) {
        this.runMigration(migration);
      }
    }
    
    console.log('All migrations completed');
  }

  /**
   * Get migration history
   */
  getMigrationHistory() {
    try {
      return this.db.prepare(
        `SELECT * FROM ${this.migrationsTable} ORDER BY version ASC`
      ).all();
    } catch (error) {
      return [];
    }
  }
}

module.exports = MigrationManager;
