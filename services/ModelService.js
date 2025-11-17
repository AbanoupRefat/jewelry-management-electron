/**
 * ModelService
 * Handles all model-related business logic and database operations
 */

class AppError extends Error {
  constructor(code, message, statusCode = 500, details = null) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.name = 'AppError';
  }
}

class ModelService {
  constructor(db) {
    this.db = db;
  }

  /**
   * Create a new model with category association
   * @param {number} categoryId - Category ID
   * @param {string} name - Model name
   * @returns {Object} Created model
   */
  createModel(categoryId, name) {
    if (!categoryId || typeof categoryId !== 'number') {
      throw new AppError('INVALID_INPUT', 'Category ID must be a valid number', 400);
    }

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      throw new AppError('INVALID_INPUT', 'Model name is required and must be a non-empty string', 400);
    }

    const trimmedName = name.trim();

    // Check if category exists
    const category = this.db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
    if (!category) {
      throw new AppError('CATEGORY_NOT_FOUND', `Category with ID ${categoryId} not found`, 404);
    }

    // Check for duplicate model name within the same category
    const existing = this.db.prepare(
      'SELECT id FROM models WHERE category_id = ? AND name = ?'
    ).get(categoryId, trimmedName);
    
    if (existing) {
      throw new AppError(
        'DUPLICATE_MODEL',
        `Model with name "${trimmedName}" already exists in this category`,
        409
      );
    }

    try {
      const stmt = this.db.prepare('INSERT INTO models (category_id, name) VALUES (?, ?)');
      const result = stmt.run(categoryId, trimmedName);
      
      return this.getModelById(result.lastInsertRowid);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to create model', 500, error.message);
    }
  }

  /**
   * Get all models for a specific category
   * @param {number} categoryId - Category ID
   * @returns {Array} Array of models in the category
   */
  getModelsByCategory(categoryId) {
    if (!categoryId || typeof categoryId !== 'number') {
      throw new AppError('INVALID_INPUT', 'Category ID must be a valid number', 400);
    }

    try {
      const stmt = this.db.prepare(`
        SELECT m.*, c.name as category_name 
        FROM models m
        JOIN categories c ON m.category_id = c.id
        WHERE m.category_id = ?
        ORDER BY m.name ASC
      `);
      return stmt.all(categoryId);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve models', 500, error.message);
    }
  }

  /**
   * Get model by ID
   * @param {number} id - Model ID
   * @returns {Object|null} Model object or null if not found
   */
  getModelById(id) {
    if (!id || typeof id !== 'number') {
      throw new AppError('INVALID_INPUT', 'Model ID must be a valid number', 400);
    }

    try {
      const stmt = this.db.prepare(`
        SELECT m.*, c.name as category_name 
        FROM models m
        JOIN categories c ON m.category_id = c.id
        WHERE m.id = ?
      `);
      return stmt.get(id) || null;
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve model', 500, error.message);
    }
  }

  /**
   * Update model name
   * @param {number} id - Model ID
   * @param {string} name - New model name
   * @returns {Object} Updated model
   */
  updateModel(id, name) {
    if (!id || typeof id !== 'number') {
      throw new AppError('INVALID_INPUT', 'Model ID must be a valid number', 400);
    }

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      throw new AppError('INVALID_INPUT', 'Model name is required and must be a non-empty string', 400);
    }

    const trimmedName = name.trim();

    // Check if model exists
    const model = this.getModelById(id);
    if (!model) {
      throw new AppError('MODEL_NOT_FOUND', `Model with ID ${id} not found`, 404);
    }

    // Check for duplicate name within the same category (excluding current model)
    const existing = this.db.prepare(
      'SELECT id FROM models WHERE category_id = ? AND name = ? AND id != ?'
    ).get(model.category_id, trimmedName, id);
    
    if (existing) {
      throw new AppError(
        'DUPLICATE_MODEL',
        `Model with name "${trimmedName}" already exists in this category`,
        409
      );
    }

    try {
      const stmt = this.db.prepare('UPDATE models SET name = ? WHERE id = ?');
      stmt.run(trimmedName, id);
      
      return this.getModelById(id);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to update model', 500, error.message);
    }
  }

  /**
   * Delete model
   * @param {number} id - Model ID
   * @returns {void}
   */
  deleteModel(id) {
    if (!id || typeof id !== 'number') {
      throw new AppError('INVALID_INPUT', 'Model ID must be a valid number', 400);
    }

    // Check if model exists
    const model = this.getModelById(id);
    if (!model) {
      throw new AppError('MODEL_NOT_FOUND', `Model with ID ${id} not found`, 404);
    }

    // Check for existing inventory items
    const itemCount = this.db.prepare('SELECT COUNT(*) as count FROM inventory_items WHERE model_id = ?').get(id);
    if (itemCount.count > 0) {
      throw new AppError(
        'MODEL_HAS_ITEMS',
        `Cannot delete model "${model.name}" because it has ${itemCount.count} inventory item(s)`,
        409
      );
    }

    try {
      const stmt = this.db.prepare('DELETE FROM models WHERE id = ?');
      stmt.run(id);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to delete model', 500, error.message);
    }
  }
}

module.exports = ModelService;
