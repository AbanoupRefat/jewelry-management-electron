/**
 * ModelService Unit Tests
 */

const Database = require('better-sqlite3');
const ModelService = require('../ModelService');
const { createTablesSQL } = require('../../database/schema');

describe('ModelService', () => {
  let db;
  let modelService;
  let categoryId;

  beforeEach(() => {
    // Create in-memory database for testing
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    // Create tables
    db.exec(createTablesSQL.categories);
    db.exec(createTablesSQL.models);
    db.exec(createTablesSQL.inventory_items);

    modelService = new ModelService(db);

    // Create a test category
    const result = db.prepare('INSERT INTO categories (name) VALUES (?)').run('Rings');
    categoryId = result.lastInsertRowid;
  });

  afterEach(() => {
    db.close();
  });

  describe('createModel', () => {
    test('should create a new model with valid data', () => {
      const model = modelService.createModel(categoryId, 'Classic Gold Ring');

      expect(model).toBeDefined();
      expect(model.id).toBe(1);
      expect(model.name).toBe('Classic Gold Ring');
      expect(model.category_id).toBe(categoryId);
      expect(model.category_name).toBe('Rings');
      expect(model.created_at).toBeDefined();
    });

    test('should trim whitespace from model name', () => {
      const model = modelService.createModel(categoryId, '  Classic Ring  ');

      expect(model.name).toBe('Classic Ring');
    });

    test('should throw error for duplicate model name in same category', () => {
      modelService.createModel(categoryId, 'Classic Ring');

      expect(() => {
        modelService.createModel(categoryId, 'Classic Ring');
      }).toThrow('Model with name "Classic Ring" already exists in this category');
    });

    test('should allow same model name in different categories', () => {
      const category2Id = db.prepare('INSERT INTO categories (name) VALUES (?)').run('Necklaces').lastInsertRowid;

      const model1 = modelService.createModel(categoryId, 'Classic Design');
      const model2 = modelService.createModel(category2Id, 'Classic Design');

      expect(model1.name).toBe('Classic Design');
      expect(model2.name).toBe('Classic Design');
      expect(model1.category_id).not.toBe(model2.category_id);
    });

    test('should throw error for non-existent category', () => {
      expect(() => {
        modelService.createModel(999, 'Classic Ring');
      }).toThrow('Category with ID 999 not found');
    });

    test('should throw error for empty name', () => {
      expect(() => {
        modelService.createModel(categoryId, '');
      }).toThrow('Model name is required');
    });

    test('should throw error for invalid category ID', () => {
      expect(() => {
        modelService.createModel('invalid', 'Classic Ring');
      }).toThrow('Category ID must be a valid number');
    });
  });

  describe('getModelsByCategory', () => {
    test('should return empty array when no models exist', () => {
      const models = modelService.getModelsByCategory(categoryId);

      expect(models).toEqual([]);
    });

    test('should return all models for a category sorted by name', () => {
      modelService.createModel(categoryId, 'Classic Ring');
      modelService.createModel(categoryId, 'Modern Ring');
      modelService.createModel(categoryId, 'Antique Ring');

      const models = modelService.getModelsByCategory(categoryId);

      expect(models).toHaveLength(3);
      expect(models[0].name).toBe('Antique Ring');
      expect(models[1].name).toBe('Classic Ring');
      expect(models[2].name).toBe('Modern Ring');
    });

    test('should only return models for specified category', () => {
      const category2Id = db.prepare('INSERT INTO categories (name) VALUES (?)').run('Necklaces').lastInsertRowid;

      modelService.createModel(categoryId, 'Ring Model');
      modelService.createModel(category2Id, 'Necklace Model');

      const models = modelService.getModelsByCategory(categoryId);

      expect(models).toHaveLength(1);
      expect(models[0].name).toBe('Ring Model');
    });

    test('should throw error for invalid category ID', () => {
      expect(() => {
        modelService.getModelsByCategory('invalid');
      }).toThrow('Category ID must be a valid number');
    });
  });

  describe('getModelById', () => {
    test('should return model by ID with category name', () => {
      const created = modelService.createModel(categoryId, 'Classic Ring');
      const model = modelService.getModelById(created.id);

      expect(model).toBeDefined();
      expect(model.id).toBe(created.id);
      expect(model.name).toBe('Classic Ring');
      expect(model.category_id).toBe(categoryId);
      expect(model.category_name).toBe('Rings');
    });

    test('should return null for non-existent ID', () => {
      const model = modelService.getModelById(999);

      expect(model).toBeNull();
    });

    test('should throw error for invalid ID', () => {
      expect(() => {
        modelService.getModelById('invalid');
      }).toThrow('Model ID must be a valid number');
    });
  });

  describe('updateModel', () => {
    test('should update model name', () => {
      const created = modelService.createModel(categoryId, 'Classic Ring');
      const updated = modelService.updateModel(created.id, 'Modern Classic Ring');

      expect(updated.id).toBe(created.id);
      expect(updated.name).toBe('Modern Classic Ring');
      expect(updated.category_id).toBe(categoryId);
    });

    test('should trim whitespace from new name', () => {
      const created = modelService.createModel(categoryId, 'Classic Ring');
      const updated = modelService.updateModel(created.id, '  Modern Ring  ');

      expect(updated.name).toBe('Modern Ring');
    });

    test('should throw error for duplicate name in same category', () => {
      const model1 = modelService.createModel(categoryId, 'Classic Ring');
      modelService.createModel(categoryId, 'Modern Ring');

      expect(() => {
        modelService.updateModel(model1.id, 'Modern Ring');
      }).toThrow('Model with name "Modern Ring" already exists in this category');
    });

    test('should allow updating to same name in different category', () => {
      const category2Id = db.prepare('INSERT INTO categories (name) VALUES (?)').run('Necklaces').lastInsertRowid;
      
      const model1 = modelService.createModel(categoryId, 'Classic Design');
      const model2 = modelService.createModel(category2Id, 'Modern Design');

      const updated = modelService.updateModel(model2.id, 'Classic Design');

      expect(updated.name).toBe('Classic Design');
    });

    test('should throw error for non-existent model', () => {
      expect(() => {
        modelService.updateModel(999, 'New Name');
      }).toThrow('Model with ID 999 not found');
    });

    test('should throw error for empty name', () => {
      const created = modelService.createModel(categoryId, 'Classic Ring');

      expect(() => {
        modelService.updateModel(created.id, '');
      }).toThrow('Model name is required');
    });
  });

  describe('deleteModel', () => {
    test('should delete model without items', () => {
      const created = modelService.createModel(categoryId, 'Classic Ring');

      expect(() => {
        modelService.deleteModel(created.id);
      }).not.toThrow();

      const model = modelService.getModelById(created.id);
      expect(model).toBeNull();
    });

    test('should throw error when model has inventory items', () => {
      const model = modelService.createModel(categoryId, 'Classic Ring');
      
      // Create an inventory item
      db.prepare(`
        INSERT INTO inventory_items (category_id, model_id, weight, buy_price, making_cost)
        VALUES (?, ?, ?, ?, ?)
      `).run(categoryId, model.id, 5.5, 1000, 200);

      expect(() => {
        modelService.deleteModel(model.id);
      }).toThrow('Cannot delete model "Classic Ring" because it has 1 inventory item(s)');
    });

    test('should throw error for non-existent model', () => {
      expect(() => {
        modelService.deleteModel(999);
      }).toThrow('Model with ID 999 not found');
    });
  });
});
