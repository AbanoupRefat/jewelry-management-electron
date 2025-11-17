/**
 * InventoryService
 * Handles all inventory-related business logic and database operations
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

class InventoryService {
  constructor(db) {
    this.db = db;
  }

  /**
   * Create a new inventory item with all attributes
   * @param {Object} item - Inventory item data
   * @param {number} item.categoryId - Category ID
   * @param {number} item.modelId - Model ID
   * @param {number} item.weight - Item weight in grams
   * @param {number} item.buyPrice - Purchase price
   * @param {number} item.makingCost - Making/crafting cost
   * @param {string} [item.description] - Optional description
   * @returns {Object} Created inventory item
   */
  createItem(item) {
    // Validate required fields
    if (!item || typeof item !== 'object') {
      throw new AppError('INVALID_INPUT', 'Item data must be an object', 400);
    }

    const { categoryId, modelId, weight, buyPrice, makingCost, description } = item;

    if (!categoryId || typeof categoryId !== 'number') {
      throw new AppError('INVALID_INPUT', 'Category ID must be a valid number', 400);
    }

    if (!modelId || typeof modelId !== 'number') {
      throw new AppError('INVALID_INPUT', 'Model ID must be a valid number', 400);
    }

    if (typeof weight !== 'number' || weight <= 0) {
      throw new AppError('INVALID_INPUT', 'Weight must be a positive number', 400);
    }

    if (typeof buyPrice !== 'number' || buyPrice < 0) {
      throw new AppError('INVALID_INPUT', 'Buy price must be a non-negative number', 400);
    }

    if (typeof makingCost !== 'number' || makingCost < 0) {
      throw new AppError('INVALID_INPUT', 'Making cost must be a non-negative number', 400);
    }

    // Verify category exists
    const category = this.db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
    if (!category) {
      throw new AppError('CATEGORY_NOT_FOUND', `Category with ID ${categoryId} not found`, 404);
    }

    // Verify model exists and belongs to the category
    const model = this.db.prepare('SELECT id, category_id FROM models WHERE id = ?').get(modelId);
    if (!model) {
      throw new AppError('MODEL_NOT_FOUND', `Model with ID ${modelId} not found`, 404);
    }

    if (model.category_id !== categoryId) {
      throw new AppError('MODEL_CATEGORY_MISMATCH', 'Model does not belong to the specified category', 400);
    }

    try {
      const stmt = this.db.prepare(`
        INSERT INTO inventory_items (category_id, model_id, weight, buy_price, making_cost, description)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      const result = stmt.run(categoryId, modelId, weight, buyPrice, makingCost, description || null);
      
      return this.getItemById(result.lastInsertRowid);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to create inventory item', 500, error.message);
    }
  }

  /**
   * Get all inventory items with optional category/model filters
   * @param {Object} [filters] - Optional filters
   * @param {number} [filters.categoryId] - Filter by category ID
   * @param {number} [filters.modelId] - Filter by model ID
   * @returns {Array} Array of inventory items
   */
  getAllItems(filters = {}) {
    try {
      let query = `
        SELECT 
          i.*,
          c.name as category_name,
          m.name as model_name
        FROM inventory_items i
        JOIN categories c ON i.category_id = c.id
        JOIN models m ON i.model_id = m.id
      `;
      const params = [];
      const conditions = [];

      if (filters.categoryId) {
        if (typeof filters.categoryId !== 'number') {
          throw new AppError('INVALID_INPUT', 'Category ID filter must be a number', 400);
        }
        conditions.push('i.category_id = ?');
        params.push(filters.categoryId);
      }

      if (filters.modelId) {
        if (typeof filters.modelId !== 'number') {
          throw new AppError('INVALID_INPUT', 'Model ID filter must be a number', 400);
        }
        conditions.push('i.model_id = ?');
        params.push(filters.modelId);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      query += ' ORDER BY i.created_at DESC';

      const stmt = this.db.prepare(query);
      return stmt.all(...params);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve inventory items', 500, error.message);
    }
  }

  /**
   * Get inventory item by ID
   * @param {number} id - Inventory item ID
   * @returns {Object|null} Inventory item or null if not found
   */
  getItemById(id) {
    if (!id || typeof id !== 'number') {
      throw new AppError('INVALID_INPUT', 'Item ID must be a valid number', 400);
    }

    try {
      const stmt = this.db.prepare(`
        SELECT 
          i.*,
          c.name as category_name,
          m.name as model_name
        FROM inventory_items i
        JOIN categories c ON i.category_id = c.id
        JOIN models m ON i.model_id = m.id
        WHERE i.id = ?
      `);
      return stmt.get(id) || null;
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve inventory item', 500, error.message);
    }
  }

  /**
   * Update inventory item details
   * @param {number} id - Inventory item ID
   * @param {Object} updates - Fields to update
   * @returns {Object} Updated inventory item
   */
  updateItem(id, updates) {
    if (!id || typeof id !== 'number') {
      throw new AppError('INVALID_INPUT', 'Item ID must be a valid number', 400);
    }

    if (!updates || typeof updates !== 'object') {
      throw new AppError('INVALID_INPUT', 'Updates must be an object', 400);
    }

    // Check if item exists
    const item = this.getItemById(id);
    if (!item) {
      throw new AppError('ITEM_NOT_FOUND', `Inventory item with ID ${id} not found`, 404);
    }

    const allowedFields = ['categoryId', 'modelId', 'weight', 'buyPrice', 'makingCost', 'description'];
    const updateFields = [];
    const params = [];

    // Build dynamic update query
    for (const [key, value] of Object.entries(updates)) {
      if (!allowedFields.includes(key)) {
        continue; // Skip unknown fields
      }

      // Map camelCase to snake_case
      const dbField = key.replace(/([A-Z])/g, '_$1').toLowerCase();

      // Validate field values
      if (key === 'categoryId' || key === 'modelId') {
        if (typeof value !== 'number') {
          throw new AppError('INVALID_INPUT', `${key} must be a number`, 400);
        }
      } else if (key === 'weight' || key === 'buyPrice' || key === 'makingCost') {
        if (typeof value !== 'number' || value < 0) {
          throw new AppError('INVALID_INPUT', `${key} must be a non-negative number`, 400);
        }
        if (key === 'weight' && value === 0) {
          throw new AppError('INVALID_INPUT', 'Weight must be greater than zero', 400);
        }
      }

      updateFields.push(`${dbField} = ?`);
      params.push(value);
    }

    if (updateFields.length === 0) {
      throw new AppError('INVALID_INPUT', 'No valid fields to update', 400);
    }

    // If updating categoryId or modelId, verify they exist and match
    if (updates.categoryId || updates.modelId) {
      const newCategoryId = updates.categoryId || item.category_id;
      const newModelId = updates.modelId || item.model_id;

      const category = this.db.prepare('SELECT id FROM categories WHERE id = ?').get(newCategoryId);
      if (!category) {
        throw new AppError('CATEGORY_NOT_FOUND', `Category with ID ${newCategoryId} not found`, 404);
      }

      const model = this.db.prepare('SELECT id, category_id FROM models WHERE id = ?').get(newModelId);
      if (!model) {
        throw new AppError('MODEL_NOT_FOUND', `Model with ID ${newModelId} not found`, 404);
      }

      if (model.category_id !== newCategoryId) {
        throw new AppError('MODEL_CATEGORY_MISMATCH', 'Model does not belong to the specified category', 400);
      }
    }

    try {
      params.push(id);
      const query = `UPDATE inventory_items SET ${updateFields.join(', ')} WHERE id = ?`;
      const stmt = this.db.prepare(query);
      stmt.run(...params);
      
      return this.getItemById(id);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to update inventory item', 500, error.message);
    }
  }

  /**
   * Delete inventory item
   * @param {number} id - Inventory item ID
   * @returns {void}
   */
  deleteItem(id) {
    if (!id || typeof id !== 'number') {
      throw new AppError('INVALID_INPUT', 'Item ID must be a valid number', 400);
    }

    // Check if item exists
    const item = this.getItemById(id);
    if (!item) {
      throw new AppError('ITEM_NOT_FOUND', `Inventory item with ID ${id} not found`, 404);
    }

    // Check if item is referenced in transactions
    const transactionCount = this.db.prepare(
      'SELECT COUNT(*) as count FROM transactions WHERE inventory_item_id = ?'
    ).get(id);
    
    if (transactionCount.count > 0) {
      throw new AppError(
        'ITEM_HAS_TRANSACTIONS',
        `Cannot delete inventory item because it has ${transactionCount.count} associated transaction(s)`,
        409
      );
    }

    try {
      const stmt = this.db.prepare('DELETE FROM inventory_items WHERE id = ?');
      stmt.run(id);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to delete inventory item', 500, error.message);
    }
  }

  /**
   * Calculate sell price for an inventory item
   * Formula: (weight × gold_price) + making_cost + profit_margin
   * @param {Object} item - Inventory item or item data
   * @param {number} item.weight - Item weight in grams
   * @param {number} item.makingCost - Making cost (can use making_cost or makingCost)
   * @param {number} goldPrice - Current gold price per gram
   * @param {number} [profitMargin=0] - Optional profit margin to add
   * @returns {number} Calculated sell price
   */
  calculateSellPrice(item, goldPrice, profitMargin = 0) {
    if (!item || typeof item !== 'object') {
      throw new AppError('INVALID_INPUT', 'Item must be an object', 400);
    }

    if (typeof goldPrice !== 'number' || goldPrice <= 0) {
      throw new AppError('INVALID_INPUT', 'Gold price must be a positive number', 400);
    }

    if (typeof profitMargin !== 'number' || profitMargin < 0) {
      throw new AppError('INVALID_INPUT', 'Profit margin must be a non-negative number', 400);
    }

    const weight = item.weight;
    const makingCost = item.makingCost || item.making_cost;

    if (typeof weight !== 'number' || weight <= 0) {
      throw new AppError('INVALID_INPUT', 'Item weight must be a positive number', 400);
    }

    if (typeof makingCost !== 'number' || makingCost < 0) {
      throw new AppError('INVALID_INPUT', 'Making cost must be a non-negative number', 400);
    }

    // Calculate: (weight × gold_price) + making_cost + profit_margin
    const goldValue = weight * goldPrice;
    const sellPrice = goldValue + makingCost + profitMargin;

    // Round to 2 decimal places
    return Math.round(sellPrice * 100) / 100;
  }

  /**
   * Calculate sell price using current gold price from database
   * @param {Object} item - Inventory item or item data
   * @param {number} [profitMargin=0] - Optional profit margin to add
   * @returns {number} Calculated sell price
   */
  calculateSellPriceWithCurrentGoldPrice(item, profitMargin = 0) {
    // Get current gold price from database
    const goldPriceRecord = this.db.prepare(`
      SELECT price_per_gram FROM gold_prices 
      ORDER BY created_at DESC 
      LIMIT 1
    `).get();

    if (!goldPriceRecord) {
      throw new AppError('NO_GOLD_PRICE', 'No gold price available. Please set a gold price first.', 404);
    }

    return this.calculateSellPrice(item, goldPriceRecord.price_per_gram, profitMargin);
  }

  /**
   * Get total inventory value (sum of buy_price + making_cost for all items)
   * @returns {number} Total inventory value
   */
  getTotalInventoryValue() {
    try {
      const stmt = this.db.prepare(`
        SELECT SUM(buy_price + making_cost) as total_value
        FROM inventory_items
      `);
      const result = stmt.get();
      
      // Return 0 if no items or null result
      return result.total_value || 0;
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to calculate total inventory value', 500, error.message);
    }
  }

  /**
   * Get inventory value by category
   * @param {number} categoryId - Category ID
   * @returns {Object} Category inventory value details
   */
  getInventoryValueByCategory(categoryId) {
    if (!categoryId || typeof categoryId !== 'number') {
      throw new AppError('INVALID_INPUT', 'Category ID must be a valid number', 400);
    }

    // Verify category exists
    const category = this.db.prepare('SELECT id, name FROM categories WHERE id = ?').get(categoryId);
    if (!category) {
      throw new AppError('CATEGORY_NOT_FOUND', `Category with ID ${categoryId} not found`, 404);
    }

    try {
      const stmt = this.db.prepare(`
        SELECT 
          COUNT(*) as item_count,
          SUM(buy_price + making_cost) as total_value,
          SUM(weight) as total_weight
        FROM inventory_items
        WHERE category_id = ?
      `);
      const result = stmt.get(categoryId);
      
      return {
        categoryId: categoryId,
        categoryName: category.name,
        itemCount: result.item_count || 0,
        totalValue: result.total_value || 0,
        totalWeight: result.total_weight || 0
      };
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to calculate category inventory value', 500, error.message);
    }
  }

  /**
   * Get inventory value breakdown by all categories
   * @returns {Array} Array of category value breakdowns
   */
  getInventoryValueByAllCategories() {
    try {
      const stmt = this.db.prepare(`
        SELECT 
          c.id as category_id,
          c.name as category_name,
          COUNT(i.id) as item_count,
          COALESCE(SUM(i.buy_price + i.making_cost), 0) as total_value,
          COALESCE(SUM(i.weight), 0) as total_weight
        FROM categories c
        LEFT JOIN inventory_items i ON c.id = i.category_id
        GROUP BY c.id, c.name
        ORDER BY c.name ASC
      `);
      
      return stmt.all();
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to calculate inventory value by categories', 500, error.message);
    }
  }
}

module.exports = InventoryService;
