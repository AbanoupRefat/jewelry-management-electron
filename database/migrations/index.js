/**
 * Migration Definitions
 * Add new migrations here as the schema evolves
 * 
 * Each migration should have:
 * - version: Unique integer version number (increment from previous)
 * - name: Descriptive name for the migration
 * - up: Function that applies the migration (receives db instance)
 * 
 * Example migration:
 * {
 *   version: 2,
 *   name: 'add_item_barcode_column',
 *   up: (db) => {
 *     db.exec('ALTER TABLE inventory_items ADD COLUMN barcode TEXT');
 *     db.exec('CREATE INDEX idx_inventory_barcode ON inventory_items(barcode)');
 *   }
 * }
 */

const migrations = [
  // Version 1 is the initial schema (created by initializer.js)
  // Add future migrations here starting from version 2
  
  // Example migration (commented out):
  // {
  //   version: 2,
  //   name: 'add_example_feature',
  //   up: (db) => {
  //     db.exec('ALTER TABLE some_table ADD COLUMN new_column TEXT');
  //   }
  // }
];

module.exports = migrations;
