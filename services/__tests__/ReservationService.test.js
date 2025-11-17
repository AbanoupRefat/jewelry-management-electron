/**
 * ReservationService Unit Tests
 */

const Database = require('better-sqlite3');
const { initializeDatabase } = require('../../database/initializer');
const ReservationService = require('../ReservationService');
const InventoryService = require('../InventoryService');
const MoneySafeService = require('../MoneySafeService');
const CategoryService = require('../CategoryService');
const ModelService = require('../ModelService');
const GoldPriceService = require('../GoldPriceService');

describe('ReservationService', () => {
  let db;
  let reservationService;
  let inventoryService;
  let moneySafeService;
  let categoryService;
  let modelService;
  let goldPriceService;

  beforeEach(() => {
    // Create in-memory database for testing
    db = new Database(':memory:');
    initializeDatabase(db);

    // Initialize services
    categoryService = new CategoryService(db);
    modelService = new ModelService(db);
    goldPriceService = new GoldPriceService(db);
    inventoryService = new InventoryService(db);
    moneySafeService = new MoneySafeService(db);
    reservationService = new ReservationService(db, inventoryService, moneySafeService);

    // Set up test data
    categoryService.createCategory('Rings');
    const category = categoryService.getAllCategories()[0];
    modelService.createModel(category.id, 'Gold Ring');
    goldPriceService.setManualPrice(100);
    moneySafeService.setInitialBalance(10000);
  });

  afterEach(() => {
    db.close();
  });

  describe('createReservation', () => {
    test('should create a reservation with initial payment', () => {
      // Create inventory item
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];
      const item = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200,
        description: 'Test ring'
      });

      // Create reservation
      const reservation = reservationService.createReservation({
        inventoryItemId: item.id,
        customerName: 'John Doe',
        totalPrice: 1500,
        initialPayment: 500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      expect(reservation).toBeDefined();
      expect(reservation.customer_name).toBe('John Doe');
      expect(reservation.total_price).toBe(1500);
      expect(reservation.amount_paid).toBe(500);
      expect(reservation.remaining_balance).toBe(1000);
      expect(reservation.status).toBe('active');
      expect(reservation.payments).toHaveLength(1);
      expect(reservation.payments[0].amount).toBe(500);

      // Verify item was removed from inventory
      const deletedItem = inventoryService.getItemById(item.id);
      expect(deletedItem).toBeNull();

      // Verify money safe was updated
      const balance = moneySafeService.getCurrentBalance();
      expect(balance).toBe(10500); // 10000 + 500
    });

    test('should create a reservation with zero initial payment', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];
      const item = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      const reservation = reservationService.createReservation({
        inventoryItemId: item.id,
        customerName: 'Jane Smith',
        totalPrice: 1500,
        initialPayment: 0,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      expect(reservation.amount_paid).toBe(0);
      expect(reservation.remaining_balance).toBe(1500);
      expect(reservation.payments).toHaveLength(0);

      // Money safe should not be updated for zero payment
      const balance = moneySafeService.getCurrentBalance();
      expect(balance).toBe(10000);
    });

    test('should throw error if inventory item not found', () => {
      expect(() => {
        reservationService.createReservation({
          inventoryItemId: 999,
          customerName: 'John Doe',
          totalPrice: 1500,
          initialPayment: 500,
          goldPriceAtSale: 100,
          calculatedSellPrice: 1200
        });
      }).toThrow('Inventory item with ID 999 not found');
    });

    test('should throw error if customer name is missing', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];
      const item = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      expect(() => {
        reservationService.createReservation({
          inventoryItemId: item.id,
          customerName: '',
          totalPrice: 1500,
          initialPayment: 500,
          goldPriceAtSale: 100,
          calculatedSellPrice: 1200
        });
      }).toThrow('Customer name is required');
    });

    test('should throw error if initial payment exceeds total price', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];
      const item = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      expect(() => {
        reservationService.createReservation({
          inventoryItemId: item.id,
          customerName: 'John Doe',
          totalPrice: 1500,
          initialPayment: 2000,
          goldPriceAtSale: 100,
          calculatedSellPrice: 1200
        });
      }).toThrow('Initial payment cannot exceed total price');
    });
  });

  describe('addPayment', () => {
    test('should add payment to reservation', () => {
      // Create reservation
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];
      const item = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      const reservation = reservationService.createReservation({
        inventoryItemId: item.id,
        customerName: 'John Doe',
        totalPrice: 1500,
        initialPayment: 500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      // Add payment
      const updated = reservationService.addPayment(reservation.id, 300);

      expect(updated.amount_paid).toBe(800);
      expect(updated.remaining_balance).toBe(700);
      expect(updated.status).toBe('active');
      expect(updated.payments).toHaveLength(2);

      // Verify money safe was updated
      const balance = moneySafeService.getCurrentBalance();
      expect(balance).toBe(10800); // 10000 + 500 + 300
    });

    test('should complete reservation when fully paid', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];
      const item = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      const reservation = reservationService.createReservation({
        inventoryItemId: item.id,
        customerName: 'John Doe',
        totalPrice: 1500,
        initialPayment: 500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      // Pay remaining balance
      const updated = reservationService.addPayment(reservation.id, 1000);

      expect(updated.amount_paid).toBe(1500);
      expect(updated.remaining_balance).toBe(0);
      expect(updated.status).toBe('completed');
      expect(updated.completed_at).toBeDefined();
    });

    test('should throw error if payment exceeds remaining balance', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];
      const item = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      const reservation = reservationService.createReservation({
        inventoryItemId: item.id,
        customerName: 'John Doe',
        totalPrice: 1500,
        initialPayment: 500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      expect(() => {
        reservationService.addPayment(reservation.id, 1500);
      }).toThrow('exceeds remaining balance');
    });

    test('should throw error if reservation not found', () => {
      expect(() => {
        reservationService.addPayment(999, 100);
      }).toThrow('Reservation with ID 999 not found');
    });

    test('should throw error if adding payment to completed reservation', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];
      const item = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      const reservation = reservationService.createReservation({
        inventoryItemId: item.id,
        customerName: 'John Doe',
        totalPrice: 1500,
        initialPayment: 1500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      expect(() => {
        reservationService.addPayment(reservation.id, 100);
      }).toThrow('Cannot add payment to a completed reservation');
    });
  });

  describe('getActiveReservations', () => {
    test('should return only active reservations', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];

      // Create active reservation
      const item1 = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      reservationService.createReservation({
        inventoryItemId: item1.id,
        customerName: 'John Doe',
        totalPrice: 1500,
        initialPayment: 500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      // Create completed reservation
      const item2 = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      reservationService.createReservation({
        inventoryItemId: item2.id,
        customerName: 'Jane Smith',
        totalPrice: 1500,
        initialPayment: 1500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      const activeReservations = reservationService.getActiveReservations();
      expect(activeReservations).toHaveLength(1);
      expect(activeReservations[0].customer_name).toBe('John Doe');
    });

    test('should return empty array when no active reservations', () => {
      const activeReservations = reservationService.getActiveReservations();
      expect(activeReservations).toHaveLength(0);
    });
  });

  describe('getReservationById', () => {
    test('should return reservation with payment history', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];
      const item = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      const reservation = reservationService.createReservation({
        inventoryItemId: item.id,
        customerName: 'John Doe',
        totalPrice: 1500,
        initialPayment: 500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      const retrieved = reservationService.getReservationById(reservation.id);
      expect(retrieved).toBeDefined();
      expect(retrieved.customer_name).toBe('John Doe');
      expect(retrieved.payments).toBeDefined();
      expect(retrieved.payments).toHaveLength(1);
    });

    test('should return null if reservation not found', () => {
      const reservation = reservationService.getReservationById(999);
      expect(reservation).toBeNull();
    });
  });

  describe('completeReservation', () => {
    test('should complete a fully paid reservation', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];
      const item = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      const reservation = reservationService.createReservation({
        inventoryItemId: item.id,
        customerName: 'John Doe',
        totalPrice: 1500,
        initialPayment: 1500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      const completed = reservationService.getReservationById(reservation.id);
      expect(completed.status).toBe('completed');
      expect(completed.completed_at).toBeDefined();
    });

    test('should throw error if reservation has outstanding balance', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];
      const item = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      const reservation = reservationService.createReservation({
        inventoryItemId: item.id,
        customerName: 'John Doe',
        totalPrice: 1500,
        initialPayment: 500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      expect(() => {
        reservationService.completeReservation(reservation.id);
      }).toThrow('Cannot complete reservation with outstanding balance');
    });

    test('should throw error if reservation not found', () => {
      expect(() => {
        reservationService.completeReservation(999);
      }).toThrow('Reservation with ID 999 not found');
    });
  });

  describe('getAllReservations', () => {
    test('should return all reservations', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];

      const item1 = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      const item2 = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      reservationService.createReservation({
        inventoryItemId: item1.id,
        customerName: 'John Doe',
        totalPrice: 1500,
        initialPayment: 500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      reservationService.createReservation({
        inventoryItemId: item2.id,
        customerName: 'Jane Smith',
        totalPrice: 1500,
        initialPayment: 1500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      const allReservations = reservationService.getAllReservations();
      expect(allReservations).toHaveLength(2);
    });

    test('should filter reservations by status', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];

      const item1 = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      const item2 = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      reservationService.createReservation({
        inventoryItemId: item1.id,
        customerName: 'John Doe',
        totalPrice: 1500,
        initialPayment: 500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      reservationService.createReservation({
        inventoryItemId: item2.id,
        customerName: 'Jane Smith',
        totalPrice: 1500,
        initialPayment: 1500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      const completedReservations = reservationService.getAllReservations({ status: 'completed' });
      expect(completedReservations).toHaveLength(1);
      expect(completedReservations[0].customer_name).toBe('Jane Smith');
    });
  });

  describe('getReservationPayments', () => {
    test('should return payment history for a reservation', () => {
      const category = categoryService.getAllCategories()[0];
      const model = modelService.getModelsByCategory(category.id)[0];
      const item = inventoryService.createItem({
        categoryId: category.id,
        modelId: model.id,
        weight: 10,
        buyPrice: 500,
        makingCost: 200
      });

      const reservation = reservationService.createReservation({
        inventoryItemId: item.id,
        customerName: 'John Doe',
        totalPrice: 1500,
        initialPayment: 500,
        goldPriceAtSale: 100,
        calculatedSellPrice: 1200
      });

      reservationService.addPayment(reservation.id, 300);
      reservationService.addPayment(reservation.id, 200);

      const payments = reservationService.getReservationPayments(reservation.id);
      expect(payments).toHaveLength(3);
      expect(payments[0].amount).toBe(500);
      expect(payments[1].amount).toBe(300);
      expect(payments[2].amount).toBe(200);
    });
  });
});
