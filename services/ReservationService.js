/**
 * ReservationService
 * Handles customer reservation management including creation, payments, and completion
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

class ReservationService {
  constructor(db, inventoryService, moneySafeService) {
    this.db = db;
    this.inventoryService = inventoryService;
    this.moneySafeService = moneySafeService;
  }

  /**
   * Create a new reservation
   * Removes item from inventory, creates reservation record, and records initial payment
   * @param {Object} reservationData - Reservation data
   * @param {number} reservationData.inventoryItemId - ID of the item being reserved
   * @param {string} reservationData.customerName - Customer name
   * @param {number} reservationData.totalPrice - Total price of the item
   * @param {number} reservationData.initialPayment - Initial payment amount
   * @param {number} reservationData.goldPriceAtSale - Gold price at time of reservation
   * @param {number} reservationData.calculatedSellPrice - Calculated sell price
   * @returns {Object} Created reservation with details
   */
  createReservation(reservationData) {
    if (!reservationData || typeof reservationData !== 'object') {
      throw new AppError('INVALID_INPUT', 'Reservation data must be an object', 400);
    }

    const { inventoryItemId, customerName, totalPrice, initialPayment, goldPriceAtSale, calculatedSellPrice } = reservationData;

    // Validate required fields
    if (!inventoryItemId || typeof inventoryItemId !== 'number') {
      throw new AppError('INVALID_INPUT', 'Inventory item ID must be a valid number', 400);
    }

    if (!customerName || typeof customerName !== 'string' || customerName.trim().length === 0) {
      throw new AppError('INVALID_INPUT', 'Customer name is required and must be a non-empty string', 400);
    }

    if (typeof totalPrice !== 'number' || totalPrice <= 0) {
      throw new AppError('INVALID_INPUT', 'Total price must be a positive number', 400);
    }

    if (typeof initialPayment !== 'number' || initialPayment < 0) {
      throw new AppError('INVALID_INPUT', 'Initial payment must be a non-negative number', 400);
    }

    if (initialPayment > totalPrice) {
      throw new AppError('INVALID_INPUT', 'Initial payment cannot exceed total price', 400);
    }

    if (typeof goldPriceAtSale !== 'number' || goldPriceAtSale <= 0) {
      throw new AppError('INVALID_INPUT', 'Gold price at sale must be a positive number', 400);
    }

    if (typeof calculatedSellPrice !== 'number' || calculatedSellPrice <= 0) {
      throw new AppError('INVALID_INPUT', 'Calculated sell price must be a positive number', 400);
    }

    // Get inventory item
    const item = this.inventoryService.getItemById(inventoryItemId);
    if (!item) {
      throw new AppError('ITEM_NOT_FOUND', `Inventory item with ID ${inventoryItemId} not found`, 404);
    }

    const remainingBalance = totalPrice - initialPayment;

    // Use database transaction for atomicity
    const transaction = this.db.transaction(() => {
      // Create transaction record for the reservation
      const transactionStmt = this.db.prepare(`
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

      const totalCost = item.buy_price + item.making_cost;
      const profit = totalPrice - totalCost;
      const description = `Reservation: ${item.category_name} - ${item.model_name} (${item.weight}g)`;

      const transactionResult = transactionStmt.run(
        'reservation',
        inventoryItemId,
        totalPrice,
        goldPriceAtSale,
        calculatedSellPrice,
        profit,
        customerName.trim(),
        description
      );

      const transactionId = transactionResult.lastInsertRowid;

      // Create reservation record
      const reservationStmt = this.db.prepare(`
        INSERT INTO reservations (
          transaction_id,
          customer_name,
          total_price,
          amount_paid,
          remaining_balance,
          status
        )
        VALUES (?, ?, ?, ?, ?, 'active')
      `);

      const reservationResult = reservationStmt.run(
        transactionId,
        customerName.trim(),
        totalPrice,
        initialPayment,
        remainingBalance
      );

      const reservationId = reservationResult.lastInsertRowid;

      // Record initial payment if greater than 0
      if (initialPayment > 0) {
        const paymentStmt = this.db.prepare(`
          INSERT INTO reservation_payments (reservation_id, amount)
          VALUES (?, ?)
        `);
        paymentStmt.run(reservationId, initialPayment);

        // Update money safe with initial payment
        this.moneySafeService.recordSalePayment(transactionId, initialPayment);
      }

      // Remove item from inventory
      this.inventoryService.deleteItem(inventoryItemId);

      // Return the created reservation
      return this.getReservationById(reservationId);
    });

    return transaction();
  }

  /**
   * Add an installment payment to a reservation
   * @param {number} reservationId - Reservation ID
   * @param {number} amount - Payment amount
   * @returns {Object} Updated reservation with payment details
   */
  addPayment(reservationId, amount) {
    if (!reservationId || typeof reservationId !== 'number') {
      throw new AppError('INVALID_INPUT', 'Reservation ID must be a valid number', 400);
    }

    if (typeof amount !== 'number' || amount <= 0) {
      throw new AppError('INVALID_INPUT', 'Payment amount must be a positive number', 400);
    }

    // Get reservation
    const reservation = this.getReservationById(reservationId);
    if (!reservation) {
      throw new AppError('RESERVATION_NOT_FOUND', `Reservation with ID ${reservationId} not found`, 404);
    }

    if (reservation.status !== 'active') {
      throw new AppError('RESERVATION_COMPLETED', 'Cannot add payment to a completed reservation', 400);
    }

    if (amount > reservation.remaining_balance) {
      throw new AppError('INVALID_INPUT', `Payment amount (${amount}) exceeds remaining balance (${reservation.remaining_balance})`, 400);
    }

    // Use database transaction for atomicity
    const transaction = this.db.transaction(() => {
      // Record payment
      const paymentStmt = this.db.prepare(`
        INSERT INTO reservation_payments (reservation_id, amount)
        VALUES (?, ?)
      `);
      const paymentResult = paymentStmt.run(reservationId, amount);

      // Update reservation amounts
      const newAmountPaid = reservation.amount_paid + amount;
      const newRemainingBalance = reservation.remaining_balance - amount;

      const updateStmt = this.db.prepare(`
        UPDATE reservations
        SET amount_paid = ?, remaining_balance = ?
        WHERE id = ?
      `);
      updateStmt.run(newAmountPaid, newRemainingBalance, reservationId);

      // Update money safe with payment
      this.moneySafeService.recordSalePayment(reservation.transaction_id, amount);

      // If fully paid, complete the reservation
      if (newRemainingBalance === 0) {
        this.completeReservation(reservationId);
      }

      // Return updated reservation
      return this.getReservationById(reservationId);
    });

    return transaction();
  }

  /**
   * Get all active reservations
   * @returns {Array} Array of active reservations
   */
  getActiveReservations() {
    try {
      const stmt = this.db.prepare(`
        SELECT
          r.*,
          t.inventory_item_id,
          t.description as transaction_description
        FROM reservations r
        JOIN transactions t ON r.transaction_id = t.id
        WHERE r.status = 'active'
        ORDER BY r.created_at DESC
      `);
      return stmt.all();
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve active reservations', 500, error.message);
    }
  }

  /**
   * Get reservation by ID with payment history
   * @param {number} id - Reservation ID
   * @returns {Object|null} Reservation with payment history or null if not found
   */
  getReservationById(id) {
    if (!id || typeof id !== 'number') {
      throw new AppError('INVALID_INPUT', 'Reservation ID must be a valid number', 400);
    }

    try {
      // Get reservation details
      const stmt = this.db.prepare(`
        SELECT
          r.*,
          t.inventory_item_id,
          t.description as transaction_description,
          t.gold_price_at_sale,
          t.calculated_sell_price,
          t.profit
        FROM reservations r
        JOIN transactions t ON r.transaction_id = t.id
        WHERE r.id = ?
      `);
      const reservation = stmt.get(id);

      if (!reservation) {
        return null;
      }

      // Get payment history
      const paymentsStmt = this.db.prepare(`
        SELECT id, amount, payment_date
        FROM reservation_payments
        WHERE reservation_id = ?
        ORDER BY payment_date ASC
      `);
      const payments = paymentsStmt.all(id);

      return {
        ...reservation,
        payments
      };
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve reservation', 500, error.message);
    }
  }

  /**
   * Complete a reservation (mark as completed when fully paid)
   * @param {number} reservationId - Reservation ID
   * @returns {void}
   */
  completeReservation(reservationId) {
    if (!reservationId || typeof reservationId !== 'number') {
      throw new AppError('INVALID_INPUT', 'Reservation ID must be a valid number', 400);
    }

    // Get reservation
    const reservation = this.getReservationById(reservationId);
    if (!reservation) {
      throw new AppError('RESERVATION_NOT_FOUND', `Reservation with ID ${reservationId} not found`, 404);
    }

    if (reservation.status === 'completed') {
      throw new AppError('RESERVATION_ALREADY_COMPLETED', 'Reservation is already completed', 400);
    }

    if (reservation.remaining_balance > 0) {
      throw new AppError('RESERVATION_NOT_FULLY_PAID', 'Cannot complete reservation with outstanding balance', 400);
    }

    try {
      const stmt = this.db.prepare(`
        UPDATE reservations
        SET status = 'completed', completed_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);
      stmt.run(reservationId);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to complete reservation', 500, error.message);
    }
  }

  /**
   * Get all reservations (active and completed) with optional filters
   * @param {Object} [filters] - Optional filters
   * @param {string} [filters.status] - Filter by status ('active' or 'completed')
   * @param {string} [filters.customerName] - Filter by customer name
   * @returns {Array} Array of reservations
   */
  getAllReservations(filters = {}) {
    try {
      let query = `
        SELECT
          r.*,
          t.inventory_item_id,
          t.description as transaction_description
        FROM reservations r
        JOIN transactions t ON r.transaction_id = t.id
      `;
      const params = [];
      const conditions = [];

      if (filters.status) {
        if (typeof filters.status !== 'string') {
          throw new AppError('INVALID_INPUT', 'Status filter must be a string', 400);
        }
        conditions.push('r.status = ?');
        params.push(filters.status);
      }

      if (filters.customerName) {
        if (typeof filters.customerName !== 'string') {
          throw new AppError('INVALID_INPUT', 'Customer name filter must be a string', 400);
        }
        conditions.push('r.customer_name LIKE ?');
        params.push(`%${filters.customerName}%`);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      query += ' ORDER BY r.created_at DESC';

      const stmt = this.db.prepare(query);
      return stmt.all(...params);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve reservations', 500, error.message);
    }
  }

  /**
   * Get payment history for a reservation
   * @param {number} reservationId - Reservation ID
   * @returns {Array} Array of payments
   */
  getReservationPayments(reservationId) {
    if (!reservationId || typeof reservationId !== 'number') {
      throw new AppError('INVALID_INPUT', 'Reservation ID must be a valid number', 400);
    }

    try {
      const stmt = this.db.prepare(`
        SELECT id, reservation_id, amount, payment_date
        FROM reservation_payments
        WHERE reservation_id = ?
        ORDER BY payment_date ASC
      `);
      return stmt.all(reservationId);
    } catch (error) {
      throw new AppError('DATABASE_ERROR', 'Failed to retrieve reservation payments', 500, error.message);
    }
  }
}

module.exports = ReservationService;
