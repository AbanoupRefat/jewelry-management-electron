/**
 * CategoryService Unit Tests
 */

const Database = require('better-sqlite3');
const CategoryService = require('../CategoryService');
const { createTablesSQL } = require('../../database/schema');

describe('CategoryService', () => {
  let db;
  let categoryService;

  beforeEach(() => {
    // Create in-memory database for testing
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    // Create tables
    db.exec(createTablesSQL.categories);
    db.exec(createTablesSQL.models);
    db.exec(createTablesSQL.inventory_items);

    categoryService = new CategoryService(db);
  });

  afterEach(() => {
    db.close();
  });

  describe('createCategory', () => {
    test('should create a new category with valid name', () => {
      const category = categoryService.createCategory('Rings');

      expect(category).toBeDefined();
      expect(category.id).toBe(1);
      expect(category.name).toBe('Rings');
      expect(category.created_at).toBeDefined();
    });

    test('should trim whitespace from category name', () => {
      const category = categoryService.createCategory('  Necklaces  ');

      expect(category.name).toBe('Necklaces');
    });

    test('should throw error for duplicate category name', () => {
      categoryService.createCategory('Rings');

      expect(() => {
        categoryService.createCategory('Rings');
      }).toThrow('Category with name "Rings" already exists');
    });

    test('should throw error for empty name', () => {
      expect(() => {
        categoryService.createCategory('');
      }).toThrow('Category name is required');
    });

    test('should throw error for null name', () => {
      expect(() => {
        categoryService.createCategory(null);
      }).toThrow('Category name is required');
    });

    test('should throw error for non-string name', () => {
      expect(() => {
        categoryService.createCategory(123);
      }).toThrow('Category name is required');
    });
  });

  describe('getAllCategories', () => {
    test('should return empty array when no categories exist', () => {
      const categories = categoryService.getAllCategories();

      expect(categories).toEqual([]);
    });

    test('should return all categories sorted by name', () => {
      categoryService.createCategory('Rings');
      categoryService.createCategory('Bracelets');
      categoryService.createCategory('Necklaces');

      const categories = categoryService.getAllCategories();

      expect(categories).toHaveLength(3);
      expect(categories[0].name).toBe('Bracelets');
      expect(categories[1].name).toBe('Necklaces');
      expect(categories[2].name).toBe('Rings');
    });
  });

  describe('getCategoryById', () => {
    test('should return category by ID', () => {
      const created = categoryService.createCategory('Rings');
      const category = categoryService.getCategoryById(created.id);

      expect(category).toBeDefined();
      expect(category.id).toBe(created.id);
      expect(category.name).toBe('Rings');
    });

    test('should return null for non-existent ID', () => {
      const category = categoryService.getCategoryById(999);

      expect(category).toBeNull();
    });

    test('should throw error for invalid ID', () => {
      expect(() => {
        categoryService.getCategoryById('invalid');
      }).toThrow('Category ID must be a valid number');
    });
  });

  describe('updateCategory', () => {
    test('should update category name', () => {
      const created = categoryService.createCategory('Rings');
      const updated = categoryService.updateCategory(created.id, 'Gold Rings');

      expect(updated.id).toBe(created.id);
      expect(updated.name).toBe('Gold Rings');
    });

    test('should trim whitespace from new name', () => {
      const created = categoryService.createCategory('Rings');
      const updated = categoryService.updateCategory(created.id, '  Gold Rings  ');

      expect(updated.name).toBe('Gold Rings');
    });

    test('should throw error for duplicate name', () => {
      const category1 = categoryService.createCategory('Rings');
      categoryService.createCategory('Necklaces');

      expect(() => {
        categoryService.updateCategory(category1.id, 'Necklaces');
      }).toThrow('Category with name "Necklaces" already exists');
    });

    test('should throw error for non-existent category', () => {
      expect(() => {
        categoryService.updateCategory(999, 'New Name');
      }).toThrow('Category with ID 999 not found');
    });

    test('should throw error for empty name', () => {
      const created = categoryService.createCategory('Rings');

      expect(() => {
        categoryService.updateCategory(created.id, '');
      }).toThrow('Category name is required');
    });
  });

  describe('deleteCategory', () => {
    test('should delete category without items', () => {
      const created = categoryService.createCategory('Rings');

      expect(() => {
        categoryService.deleteCategory(created.id);
      }).not.toThrow();

      const category = categoryService.getCategoryById(created.id);
      expect(category).toBeNull();
    });

    test('should throw error when category has inventory items', () => {
      const category = categoryService.createCategory('Rings');
      
      // Create a model
      db.prepare('INSERT INTO models (category_id, name) VALUES (?, ?)').run(category.id, 'Classic Ring');
      const model = db.prepare('SELECT * FROM models WHERE category_id = ?').get(category.id);
      
      // Create an inventory item
      db.prepare(`
        INSERT INTO inventory_items (category_id, model_id, weight, buy_price, making_cost)
        VALUES (?, ?, ?, ?, ?)
      `).run(category.id, model.id, 5.5, 1000, 200);

      expect(() => {
        categoryService.deleteCategory(category.id);
      }).toThrow('Cannot delete category "Rings" because it has 1 inventory item(s)');
    });

    test('should throw error when category has models', () => {
      const category = categoryService.createCategory('Rings');
      
      // Create a model
      db.prepare('INSERT INTO models (category_id, name) VALUES (?, ?)').run(category.id, 'Classic Ring');

      expect(() => {
        categoryService.deleteCategory(category.id);
      }).toThrow('Cannot delete category "Rings" because it has 1 model(s)');
    });

    test('should throw error for non-existent category', () => {
      expect(() => {
        categoryService.deleteCategory(999);
      }).toThrow('Category with ID 999 not found');
    });
  });
});
