/**
 * TransactionService
 * Handles all transaction-related business logic including sales, purchases,
 * profit calculations, and transaction queries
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

class TransactionService {
  constructor(db, inventoryService, moneySafeService) {
    this.db = db;
    this.inventoryService = inventoryService;
    this.moneySafeService = moneySafeService;
  }

  /**
   * Create a sale transaction
   * Records sale, removes item from inventory, calculates profit, updates money safe
   * @param {Object} saleData - Sale transaction data
   * @param {number} saleData.inventoryItemId - ID of the item being sold
   * @param {string} [saleData.customerName] - Optional customer name
   * @param {number} saleData.goldPriceAtSale - Gold price at time of sale
   * @param {number} saleData.calculatedSellPrice - Calculated sell price
   * @param {number} saleData.actualSalePrice - Actual sale price (may differ from calculated)
   * @returns {Object} Created transaction with details
   */
  createSale(saleData) {
    if (!saleData || typeof saleData !== 'object') {
      throw new AppError('INVALID_INPUT', 'Sale data must be an object', 400);
    }

    const { inventoryItemId, customerName, goldPriceAtSale, calculatedSellPrice, actualSalePrice } = saleData;

    // Validate required fields
    if (!inventoryItemId || typeof inventoryItemId !== 'number') {
      throw new AppError('INVALID_INPUT', 'Inventory item ID must be a valid number', 400);
    }

    if (typeof goldPriceAtSale !== 'number' || goldPriceAtSale <= 0) {
      throw new AppError('INVALID_INPUT', 'Gold price at sale must be a positive number', 400);
    }

    if (typeof calculatedSellPrice !== 'number' || calculatedSellPrice <= 0) {
      throw new AppError('INVALID_INPUT', 'Calculated sell price must be a positive number', 400);
    }

    if (typeof actualSalePrice !== 'number' || actualSalePrice <= 0) {
      throw new AppError('INVALID_INPUT', 'Actual sale price must be a positive number', 400);
    }

    // Get inventory item
    const item = this.inventoryService.getItemById(inventoryItemId);
    if (!item) {
      throw new AppError('ITEM_NOT_FOUND', `Inventory item with ID ${inventoryItemId} not found`, 404);
    }

    // Calculate profit: actual sale price - (buy price + making cost)
    const totalCost = item.buy_price + item.making_cost;
    const profit = actualSalePrice - totalCost;

    // Use database transaction for atomicity
    const transaction = this.db.transaction(() => {
      // Create transaction record
      const stmt = this.db.prepare(`
        INSERT INTO transactions (
          type, 
          inventory_item_id, 
          amount, 
          gold_price_at_sale, 
          calculated_sell_price, 
          profit, 
          customer_name,
          description
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      const description = `Sale of ${item.category_name} - ${item.model_name} (${item.weight}g)`;
      const result = stmt.run(
        'sale',
        inventoryItemId,
        actualSalePrice,
        goldPriceAtSale,
        calculatedSellPrice,
        profit,
        customerName || null,
        description
      );

      const transactionId = result.lastInsertRowid;

      // Remove item from inventory
      this.inventoryService.deleteItem(inventoryItemId);

      // Update money safe with sale payment
      this.moneySafeService.recordSalePayment(transactionId, actualSalePrice);

      // Return the created transaction
      return this.getTransactionById(transactionId);
    });

    return transaction();
  }

  /**
   * Create a purchase transaction
   * Records purchase and adds item to inventory
   * @param {Object} purchaseData - Purchase transaction data
   * @param {number} purchaseData.categoryId - Category ID
   * @param {number} purchaseData.modelId - Model ID
   * @param {number} purchaseData.weight - Item weight in grams
   * @param {number} purchaseData.buyPrice - Purchase price
   * @param {number} purchaseData.makingCost - Making cost
   * @param {string} [purchaseData.description] - Optional description
   * @param {string} [purchaseData.supplierName] - Optional supplier name
   * @returns {Object} Created transaction with inventory item details
   */
  createPurchase(purchaseData) {
    if (!purchaseData || typeof purchaseData !== 'object') {
      throw new AppError('INVALID_INPUT', 'Purchase data must be an object', 400);
    }

    const { categoryId, modelId, weight, buyPrice, makingCost, description, supplierName } = purchaseData;

    // Validate required fields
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

    const totalAmount = buyPrice + makingCost;

    // Use database transaction for atomicity
    const transaction = this.db.transaction(() => {
      // Create inventory item
      const item = this.inventoryService.createItem({
        categoryId,
        modelId,
        weight,
        buyPrice,
        makingCost,
        description
      });

      // Create transaction record
      const stmt = this.db.prepare(`
        INSERT INTO transactions (
          type, 
          inventory_item_id, 
          amount, 
          description,
          customer_name
        )
        VALUES (?, ?, ?, ?, ?)
      `);
      
      const transactionDescription = `Purchase of ${item.category_name} - ${item.model_name} (${weight}g)`;
      const result = stmt.run(
        'purchase',
        item.id,
        totalAmount,
        transactionDescription,
        supplierName || null
      );

      const transactionId = result.lastInsertRowid;

      // Return the created transaction with item details
      return this.getTransactionById(transactionId);
    });

    return transaction();
  }

  /**
   * Get all transactions with optional filters
   * @param {Object} [filters] - Optional filters
   * @param {string} [filters.type] - Filter by transaction type (sale, purchase, etc.)
   * @param {Date|string} [filters.startDate] - Start date for filtering
   * @param {Date|string} [filters.endDate] - End date for filtering
   * @param {string} [filters.customerName] - Filter by customer name
   * @returns {Array} Array of transactions
   */
  getAllTransactions(filters = {}) {
    try {
      let query = `
        SELECT 
          t.*,
          i.category_id,
          i.model_id,
          i.weight,
          i.buy_price,
          i.making_cost,
          i.description as item_description,
          c.name as category_name,
          m.name as model_name
        FROM transactions t
        LEFT JOIN inventory_items i ON t.inventory_item_id = i.id
        LEFT JOIN categories c ON i.category_id = c.id
        LEFT JOIN models m ON i.model_id = m.id
      `;
      const params = [];
      const conditions = [];

      if (filters.type) {
        if (typeof filters.type !== 'string') {
          throw new AppError('INVALID_INPUT', 'Type filter must be a string', 400);
        }
        conditions.push('t.type = ?');
        params.push(filters.type);
      }

      if (filters.startDate) {
        conditions.push('t.created_at >= ?');
        params.push(this._formatDate(filters.startDate));
      }

      if (filters.endDate) {
        conditions.push('t.created_at <= ?');
        params.push(this._formatDate(filters.endDate));
      }

      if (filters.customerName) {
        if (typeof filters.customerName !== 'string') {
          throw new AppError('INVALID_INPUT', 'Customer name filter must be a string', 400);
        }
        conditions.push('t.customer_name LIKE ?');
        params.push(`%${filters.customerName}%`);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      query += ' ORDER BY t.created_at DESC';

      const stmt = this.db.prepare(query);
      return stmt.all(...params);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve transactions', 500, error.message);
    }
  }

  /**
   * Get transaction by ID
   * @param {number} id - Transaction ID
   * @returns {Object|null} Transaction or null if not found
   */
  getTransactionById(id) {
    if (!id || typeof id !== 'number') {
      throw new AppError('INVALID_INPUT', 'Transaction ID must be a valid number', 400);
    }

    try {
      const stmt = this.db.prepare(`
        SELECT 
          t.*,
          i.category_id,
          i.model_id,
          i.weight,
          i.buy_price,
          i.making_cost,
          i.description as item_description,
          c.name as category_name,
          m.name as model_name
        FROM transactions t
        LEFT JOIN inventory_items i ON t.inventory_item_id = i.id
        LEFT JOIN categories c ON i.category_id = c.id
        LEFT JOIN models m ON i.model_id = m.id
        WHERE t.id = ?
      `);
      return stmt.get(id) || null;
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve transaction', 500, error.message);
    }
  }

  /**
   * Get transactions by date range
   * @param {Date|string} startDate - Start date
   * @param {Date|string} endDate - End date
   * @returns {Array} Array of transactions within the date range
   */
  getTransactionsByDateRange(startDate, endDate) {
    if (!startDate || !endDate) {
      throw new AppError('INVALID_INPUT', 'Both start date and end date are required', 400);
    }

    return this.getAllTransactions({ startDate, endDate });
  }

  /**
   * Calculate profit for a date range with detailed breakdown
   * @param {Date|string} [startDate] - Optional start date (defaults to all time)
   * @param {Date|string} [endDate] - Optional end date (defaults to now)
   * @returns {Object} Profit analytics with detailed breakdown
   */
  calculateProfit(startDate = null, endDate = null) {
    try {
      // Build query for sale transactions
      let query = `
        SELECT 
          t.id as transaction_id,
          t.amount as sell_price,
          t.profit,
          t.gold_price_at_sale,
          t.calculated_sell_price,
          t.customer_name,
          t.created_at,
          i.buy_price,
          i.making_cost,
          i.weight,
          i.description as item_description,
          c.name as category_name,
          c.id as category_id,
          m.name as model_name
        FROM transactions t
        LEFT JOIN inventory_items i ON t.inventory_item_id = i.id
        LEFT JOIN categories c ON i.category_id = c.id
        LEFT JOIN models m ON i.model_id = m.id
        WHERE t.type = 'sale'
      `;
      const params = [];

      if (startDate) {
        query += ' AND t.created_at >= ?';
        params.push(this._formatDate(startDate));
      }

      if (endDate) {
        query += ' AND t.created_at <= ?';
        params.push(this._formatDate(endDate));
      }

      query += ' ORDER BY t.created_at DESC';

      const stmt = this.db.prepare(query);
      const sales = stmt.all(...params);

      // Calculate totals
      let totalProfit = 0;
      let totalRevenue = 0;
      let totalCosts = 0;
      const profitByCategory = {};
      const profitBreakdown = [];

      for (const sale of sales) {
        const buyPrice = sale.buy_price || 0;
        const makingCost = sale.making_cost || 0;
        const sellPrice = sale.sell_price || 0;
        const profit = sale.profit || 0;
        const cost = buyPrice + makingCost;

        totalProfit += profit;
        totalRevenue += sellPrice;
        totalCosts += cost;

        // Track profit by category
        if (sale.category_id) {
          if (!profitByCategory[sale.category_id]) {
            profitByCategory[sale.category_id] = {
              categoryId: sale.category_id,
              categoryName: sale.category_name,
              profit: 0
            };
          }
          profitByCategory[sale.category_id].profit += profit;
        }

        // Add to breakdown
        profitBreakdown.push({
          transactionId: sale.transaction_id,
          itemDescription: `${sale.category_name || 'Unknown'} - ${sale.model_name || 'Unknown'} (${sale.weight || 0}g)`,
          buyPrice: buyPrice,
          makingCost: makingCost,
          sellPrice: sellPrice,
          profit: profit,
          date: sale.created_at,
          customerName: sale.customer_name
        });
      }

      const itemsSold = sales.length;
      const averageProfitPerItem = itemsSold > 0 ? totalProfit / itemsSold : 0;

      // Round values to 2 decimal places
      totalProfit = Math.round(totalProfit * 100) / 100;
      totalRevenue = Math.round(totalRevenue * 100) / 100;
      totalCosts = Math.round(totalCosts * 100) / 100;

      return {
        totalProfit,
        totalRevenue,
        totalCosts,
        itemsSold,
        averageProfitPerItem: Math.round(averageProfitPerItem * 100) / 100,
        profitByCategory: Object.values(profitByCategory).map(cat => ({
          ...cat,
          profit: Math.round(cat.profit * 100) / 100
        })),
        profitBreakdown
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError('DATABASE_ERROR', 'Failed to calculate profit', 500, error.message);
    }
  }

  /**
   * Get profit by category for a date range
   * @param {number} categoryId - Category ID
   * @param {Date|string} [startDate] - Optional start date
   * @param {Date|string} [endDate] - Optional end date
   * @returns {number} Total profit for the category
   */
  getProfitByCategory(categoryId, startDate = null, endDate = null) {
    if (!categoryId || typeof categoryId !== 'number') {
      throw new AppError('INVALID_INPUT', 'Category ID must be a valid number', 400);
    }

    try {
      let query = `
        SELECT COALESCE(SUM(t.profit), 0) as total_profit
        FROM transactions t
        LEFT JOIN inventory_items i ON t.inventory_item_id = i.id
        WHERE t.type = 'sale' AND i.category_id = ?
      `;
      const params = [categoryId];

      if (startDate) {
        query += ' AND t.created_at >= ?';
        params.push(this._formatDate(startDate));
      }

      if (endDate) {
        query += ' AND t.created_at <= ?';
        params.push(this._formatDate(endDate));
      }

      const stmt = this.db.prepare(query);
      const result = stmt.get(...params);
      
      return Math.round(result.total_profit * 100) / 100;
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to calculate profit by category', 500, error.message);
    }
  }

  /**
   * Format date for SQL query (internal helper)
   * @private
   * @param {Date|string} date - Date to format
   * @returns {string} Formatted date string
   */
  _formatDate(date) {
    if (date instanceof Date) {
      return date.toISOString();
    }
    if (typeof date === 'string') {
      return new Date(date).toISOString();
    }
    throw new AppError('INVALID_INPUT', 'Date must be a Date object or valid date string', 400);
  }
}

module.exports = TransactionService;
