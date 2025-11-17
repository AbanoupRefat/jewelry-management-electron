/**
 * GoldPriceService
 * Handles gold price management including API fetching and manual entry
 */

const https = require('https');
const http = require('http');

class AppError extends Error {
  constructor(code, message, statusCode = 500, details = null) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.name = 'AppError';
  }
}

class GoldPriceService {
  constructor(db) {
    this.db = db;
  }

  /**
   * Get the current (latest) gold price from database
   * @returns {Object|null} Latest gold price record or null if none exists
   */
  getCurrentPrice() {
    try {
      const stmt = this.db.prepare(`
        SELECT * FROM gold_prices 
        ORDER BY created_at DESC 
        LIMIT 1
      `);
      return stmt.get() || null;
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve current gold price', 500, error.message);
    }
  }

  /**
   * Set manual gold price entry
   * @param {number} price - Price per gram
   * @returns {Object} Created gold price record
   */
  setManualPrice(price) {
    if (!price || typeof price !== 'number' || price <= 0) {
      throw new AppError('INVALID_INPUT', 'Price must be a positive number', 400);
    }

    try {
      const stmt = this.db.prepare(`
        INSERT INTO gold_prices (price_per_gram, source) 
        VALUES (?, 'manual')
      `);
      const result = stmt.run(price);
      
      // Return the created record
      const getStmt = this.db.prepare('SELECT * FROM gold_prices WHERE id = ?');
      return getStmt.get(result.lastInsertRowid);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to set manual gold price', 500, error.message);
    }
  }

  /**
   * Get gold price history
   * @param {number} limit - Optional limit for number of records (default: 10)
   * @returns {Array} Array of gold price records
   */
  getPriceHistory(limit = 10) {
    if (limit && (typeof limit !== 'number' || limit <= 0)) {
      throw new AppError('INVALID_INPUT', 'Limit must be a positive number', 400);
    }

    try {
      const stmt = this.db.prepare(`
        SELECT * FROM gold_prices 
        ORDER BY created_at DESC 
        LIMIT ?
      `);
      return stmt.all(limit);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve price history', 500, error.message);
    }
  }

  /**
   * Check internet connectivity
   * @returns {Promise<boolean>} True if online, false otherwise
   */
  async isOnline() {
    return new Promise((resolve) => {
      // Try to make a simple request to a reliable endpoint
      const options = {
        method: 'HEAD',
        host: 'www.google.com',
        port: 80,
        timeout: 2000
      };

      const req = http.request(options, () => {
        resolve(true);
      });

      req.on('error', () => {
        resolve(false);
      });

      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });

      req.end();
    });
  }

  /**
   * Fetch current gold price from external API
   * @returns {Promise<Object>} Gold price record from API
   */
  async fetchCurrentPrice() {
    // Check if online first
    const online = await this.isOnline();
    if (!online) {
      throw new AppError('OFFLINE', 'No internet connection available', 503);
    }

    try {
      // For now, we'll use a mock API endpoint
      // In production, this would be replaced with a real Egyptian gold price API
      const price = await this._fetchFromAPI();
      
      // Store the fetched price in database
      const stmt = this.db.prepare(`
        INSERT INTO gold_prices (price_per_gram, source) 
        VALUES (?, 'api')
      `);
      const result = stmt.run(price);
      
      // Return the created record
      const getStmt = this.db.prepare('SELECT * FROM gold_prices WHERE id = ?');
      return getStmt.get(result.lastInsertRowid);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError('API_ERROR', 'Failed to fetch gold price from API', 500, error.message);
    }
  }

  /**
   * Internal method to fetch price from API
   * @private
   * @returns {Promise<number>} Gold price per gram
   */
  async _fetchFromAPI() {
    // Mock implementation - returns a simulated price
    // In production, replace this with actual API call
    // Example APIs to consider:
    // - https://www.goldapi.io/ (requires API key)
    // - Egyptian gold market APIs
    // - Custom scraping solution
    
    return new Promise((resolve, reject) => {
      // Simulate API call delay
      setTimeout(() => {
        // Generate a mock price between 2000-2500 EGP per gram
        const mockPrice = 2000 + Math.random() * 500;
        resolve(Math.round(mockPrice * 100) / 100); // Round to 2 decimal places
      }, 500);
    });
  }
}

module.exports = GoldPriceService;
