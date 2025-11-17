/**
 * MoneySafeService
 * Handles all money safe (cash register) operations including balance tracking,
 * cash additions/deductions, expenses, and transaction history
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

class MoneySafeService {
  constructor(db) {
    this.db = db;
  }

  /**
   * Set initial balance for the money safe (one-time operation)
   * @param {number} amount - Initial balance amount
   * @returns {Object} Created money safe entry
   */
  setInitialBalance(amount) {
    if (typeof amount !== 'number' || amount < 0) {
      throw new AppError('INVALID_INPUT', 'Initial balance must be a non-negative number', 400);
    }

    // Check if initial balance already exists
    const existing = this.db.prepare(
      "SELECT id FROM money_safe WHERE type = 'initial'"
    ).get();

    if (existing) {
      throw new AppError(
        'INITIAL_BALANCE_EXISTS',
        'Initial balance has already been set. Use addCash or deductCash to modify the balance.',
        409
      );
    }

    try {
      const stmt = this.db.prepare(`
        INSERT INTO money_safe (type, amount, description)
        VALUES ('initial', ?, 'Initial balance')
      `);
      const result = stmt.run(amount);
      
      return this._getEntryById(result.lastInsertRowid);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to set initial balance', 500, error.message);
    }
  }

  /**
   * Add cash to the money safe with description
   * @param {number} amount - Amount to add
   * @param {string} description - Description of the addition
   * @returns {Object} Created money safe entry
   */
  addCash(amount, description) {
    if (typeof amount !== 'number' || amount <= 0) {
      throw new AppError('INVALID_INPUT', 'Amount must be a positive number', 400);
    }

    if (!description || typeof description !== 'string' || description.trim().length === 0) {
      throw new AppError('INVALID_INPUT', 'Description is required and must be a non-empty string', 400);
    }

    try {
      const stmt = this.db.prepare(`
        INSERT INTO money_safe (type, amount, description)
        VALUES ('addition', ?, ?)
      `);
      const result = stmt.run(amount, description.trim());
      
      return this._getEntryById(result.lastInsertRowid);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to add cash', 500, error.message);
    }
  }

  /**
   * Deduct cash from the money safe with description
   * @param {number} amount - Amount to deduct
   * @param {string} description - Description of the deduction
   * @returns {Object} Created money safe entry
   */
  deductCash(amount, description) {
    if (typeof amount !== 'number' || amount <= 0) {
      throw new AppError('INVALID_INPUT', 'Amount must be a positive number', 400);
    }

    if (!description || typeof description !== 'string' || description.trim().length === 0) {
      throw new AppError('INVALID_INPUT', 'Description is required and must be a non-empty string', 400);
    }

    try {
      const stmt = this.db.prepare(`
        INSERT INTO money_safe (type, amount, description)
        VALUES ('deduction', ?, ?)
      `);
      // Store as negative amount for deductions
      const result = stmt.run(-Math.abs(amount), description.trim());
      
      return this._getEntryById(result.lastInsertRowid);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to deduct cash', 500, error.message);
    }
  }

  /**
   * Record a business expense (deducts from money safe)
   * @param {number} amount - Expense amount
   * @param {string} description - Description of the expense
   * @returns {Object} Created money safe entry
   */
  recordExpense(amount, description) {
    if (typeof amount !== 'number' || amount <= 0) {
      throw new AppError('INVALID_INPUT', 'Expense amount must be a positive number', 400);
    }

    if (!description || typeof description !== 'string' || description.trim().length === 0) {
      throw new AppError('INVALID_INPUT', 'Expense description is required and must be a non-empty string', 400);
    }

    try {
      const stmt = this.db.prepare(`
        INSERT INTO money_safe (type, amount, description)
        VALUES ('expense', ?, ?)
      `);
      // Store as negative amount for expenses
      const result = stmt.run(-Math.abs(amount), description.trim());
      
      return this._getEntryById(result.lastInsertRowid);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to record expense', 500, error.message);
    }
  }

  /**
   * Record a sale payment (called automatically by TransactionService)
   * @param {number} transactionId - Associated transaction ID
   * @param {number} amount - Payment amount
   * @returns {Object} Created money safe entry
   */
  recordSalePayment(transactionId, amount) {
    if (!transactionId || typeof transactionId !== 'number') {
      throw new AppError('INVALID_INPUT', 'Transaction ID must be a valid number', 400);
    }

    if (typeof amount !== 'number' || amount <= 0) {
      throw new AppError('INVALID_INPUT', 'Payment amount must be a positive number', 400);
    }

    // Verify transaction exists
    const transaction = this.db.prepare('SELECT id FROM transactions WHERE id = ?').get(transactionId);
    if (!transaction) {
      throw new AppError('TRANSACTION_NOT_FOUND', `Transaction with ID ${transactionId} not found`, 404);
    }

    try {
      const stmt = this.db.prepare(`
        INSERT INTO money_safe (type, amount, description, transaction_id)
        VALUES ('sale', ?, ?, ?)
      `);
      const result = stmt.run(amount, `Sale payment (Transaction #${transactionId})`, transactionId);
      
      return this._getEntryById(result.lastInsertRowid);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to record sale payment', 500, error.message);
    }
  }

  /**
   * Get current money safe balance (sum of all entries)
   * @returns {number} Current balance
   */
  getCurrentBalance() {
    try {
      const stmt = this.db.prepare(`
        SELECT COALESCE(SUM(amount), 0) as balance
        FROM money_safe
      `);
      const result = stmt.get();
      
      // Round to 2 decimal places
      return Math.round(result.balance * 100) / 100;
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to calculate current balance', 500, error.message);
    }
  }

  /**
   * Get transaction history with optional date range filter
   * @param {Object} [options] - Optional filters
   * @param {Date|string} [options.startDate] - Start date for filtering
   * @param {Date|string} [options.endDate] - End date for filtering
   * @returns {Array} Array of money safe entries
   */
  getTransactionHistory(options = {}) {
    try {
      let query = `
        SELECT 
          id,
          type,
          amount,
          description,
          transaction_id,
          created_at
        FROM money_safe
      `;
      const params = [];
      const conditions = [];

      if (options.startDate) {
        conditions.push('created_at >= ?');
        params.push(this._formatDate(options.startDate));
      }

      if (options.endDate) {
        conditions.push('created_at <= ?');
        params.push(this._formatDate(options.endDate));
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      query += ' ORDER BY created_at DESC';

      const stmt = this.db.prepare(query);
      return stmt.all(...params);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve transaction history', 500, error.message);
    }
  }

  /**
   * Get money safe entry by ID (internal helper)
   * @private
   * @param {number} id - Entry ID
   * @returns {Object|null} Money safe entry or null
   */
  _getEntryById(id) {
    try {
      const stmt = this.db.prepare(`
        SELECT 
          id,
          type,
          amount,
          description,
          transaction_id,
          created_at
        FROM money_safe
        WHERE id = ?
      `);
      return stmt.get(id) || null;
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve money safe entry', 500, error.message);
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

module.exports = MoneySafeService;
