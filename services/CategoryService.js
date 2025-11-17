/**
 * CategoryService
 * Handles all category-related business logic and database operations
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

class CategoryService {
  constructor(db) {
    this.db = db;
  }

  /**
   * Create a new category with duplicate name validation
   * @param {string} name - Category name
   * @returns {Object} Created category
   */
  createCategory(name) {
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      throw new AppError('INVALID_INPUT', 'Category name is required and must be a non-empty string', 400);
    }

    const trimmedName = name.trim();

    // Check for duplicate name
    const existing = this.db.prepare('SELECT id FROM categories WHERE name = ?').get(trimmedName);
    if (existing) {
      throw new AppError('DUPLICATE_CATEGORY', `Category with name "${trimmedName}" already exists`, 409);
    }

    try {
      const stmt = this.db.prepare('INSERT INTO categories (name) VALUES (?)');
      const result = stmt.run(trimmedName);
      
      return this.getCategoryById(result.lastInsertRowid);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to create category', 500, error.message);
    }
  }

  /**
   * Get all categories
   * @returns {Array} Array of all categories
   */
  getAllCategories() {
    try {
      const stmt = this.db.prepare('SELECT * FROM categories ORDER BY name ASC');
      return stmt.all();
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve categories', 500, error.message);
    }
  }

  /**
   * Get category by ID
   * @param {number} id - Category ID
   * @returns {Object|null} Category object or null if not found
   */
  getCategoryById(id) {
    if (!id || typeof id !== 'number') {
      throw new AppError('INVALID_INPUT', 'Category ID must be a valid number', 400);
    }

    try {
      const stmt = this.db.prepare('SELECT * FROM categories WHERE id = ?');
      return stmt.get(id) || null;
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve category', 500, error.message);
    }
  }

  /**
   * Update category name
   * @param {number} id - Category ID
   * @param {string} name - New category name
   * @returns {Object} Updated category
   */
  updateCategory(id, name) {
    if (!id || typeof id !== 'number') {
      throw new AppError('INVALID_INPUT', 'Category ID must be a valid number', 400);
    }

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      throw new AppError('INVALID_INPUT', 'Category name is required and must be a non-empty string', 400);
    }

    const trimmedName = name.trim();

    // Check if category exists
    const category = this.getCategoryById(id);
    if (!category) {
      throw new AppError('CATEGORY_NOT_FOUND', `Category with ID ${id} not found`, 404);
    }

    // Check for duplicate name (excluding current category)
    const existing = this.db.prepare('SELECT id FROM categories WHERE name = ? AND id != ?').get(trimmedName, id);
    if (existing) {
      throw new AppError('DUPLICATE_CATEGORY', `Category with name "${trimmedName}" already exists`, 409);
    }

    try {
      const stmt = this.db.prepare('UPDATE categories SET name = ? WHERE id = ?');
      stmt.run(trimmedName, id);
      
      return this.getCategoryById(id);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to update category', 500, error.message);
    }
  }

  /**
   * Delete category with check for existing inventory items
   * @param {number} id - Category ID
   * @returns {void}
   */
  deleteCategory(id) {
    if (!id || typeof id !== 'number') {
      throw new AppError('INVALID_INPUT', 'Category ID must be a valid number', 400);
    }

    // Check if category exists
    const category = this.getCategoryById(id);
    if (!category) {
      throw new AppError('CATEGORY_NOT_FOUND', `Category with ID ${id} not found`, 404);
    }

    // Check for existing inventory items
    const itemCount = this.db.prepare('SELECT COUNT(*) as count FROM inventory_items WHERE category_id = ?').get(id);
    if (itemCount.count > 0) {
      throw new AppError(
        'CATEGORY_HAS_ITEMS',
        `Cannot delete category "${category.name}" because it has ${itemCount.count} inventory item(s)`,
        409
      );
    }

    // Check for existing models
    const modelCount = this.db.prepare('SELECT COUNT(*) as count FROM models WHERE category_id = ?').get(id);
    if (modelCount.count > 0) {
      throw new AppError(
        'CATEGORY_HAS_MODELS',
        `Cannot delete category "${category.name}" because it has ${modelCount.count} model(s)`,
        409
      );
    }

    try {
      const stmt = this.db.prepare('DELETE FROM categories WHERE id = ?');
      stmt.run(id);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to delete category', 500, error.message);
    }
  }
}

module.exports = CategoryService;
