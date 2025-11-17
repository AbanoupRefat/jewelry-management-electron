const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { setupDatabase, closeDatabase, getDatabasePath, getDatabase } = require('./database');
const CategoryService = require('./services/CategoryService');
const ModelService = require('./services/ModelService');
const GoldPriceService = require('./services/GoldPriceService');
const InventoryService = require('./services/InventoryService');
const MoneySafeService = require('./services/MoneySafeService');
const TransactionService = require('./services/TransactionService');
const ReservationService = require('./services/ReservationService');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    },
    show: false,
    autoHideMenuBar: true,
    frame: true,
    titleBarStyle: 'default'
  });

  // Hide the menu bar completely
  mainWindow.setMenuBarVisibility(false);
  
  mainWindow.loadFile('renderer/index.html');

  // Show window when ready to prevent visual flash
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Open DevTools in development mode
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Application lifecycle management
app.whenReady().then(async () => {
  try {
    // Initialize database
    console.log('Setting up database...');
    await setupDatabase();
    console.log('Database setup complete');
    console.log('Database location:', getDatabasePath());
    
    // Register IPC handlers
    registerIpcHandlers();
    
    createWindow();
  } catch (error) {
    console.error('Failed to start application:', error);
    app.quit();
  }

  app.on('activate', () => {
    // On macOS, re-create window when dock icon is clicked and no windows are open
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed (except on macOS)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Clean up database connection before quitting
app.on('before-quit', () => {
  console.log('Closing database connection...');
  closeDatabase();
});

// Initialize services
let categoryService;
let modelService;
let goldPriceService;
let inventoryService;
let moneySafeService;
let transactionService;
let reservationService;

/**
 * Register all IPC handlers
 */
function registerIpcHandlers() {
  const db = getDatabase();
  categoryService = new CategoryService(db);
  modelService = new ModelService(db);
  goldPriceService = new GoldPriceService(db);
  inventoryService = new InventoryService(db);
  moneySafeService = new MoneySafeService(db);
  transactionService = new TransactionService(db, inventoryService, moneySafeService);
  reservationService = new ReservationService(db, inventoryService, moneySafeService);
  
  // Attempt to fetch gold price on startup if online
  fetchGoldPriceOnStartup();

  // Category IPC Handlers
  ipcMain.handle('category:create', async (event, name) => {
    try {
      return { success: true, data: categoryService.createCategory(name) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('category:getAll', async () => {
    try {
      return { success: true, data: categoryService.getAllCategories() };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('category:getById', async (event, id) => {
    try {
      return { success: true, data: categoryService.getCategoryById(id) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('category:update', async (event, id, name) => {
    try {
      return { success: true, data: categoryService.updateCategory(id, name) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('category:delete', async (event, id) => {
    try {
      categoryService.deleteCategory(id);
      return { success: true };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  // Model IPC Handlers
  ipcMain.handle('model:create', async (event, categoryId, name) => {
    try {
      return { success: true, data: modelService.createModel(categoryId, name) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('model:getByCategory', async (event, categoryId) => {
    try {
      return { success: true, data: modelService.getModelsByCategory(categoryId) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('model:getById', async (event, id) => {
    try {
      return { success: true, data: modelService.getModelById(id) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('model:update', async (event, id, name) => {
    try {
      return { success: true, data: modelService.updateModel(id, name) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('model:delete', async (event, id) => {
    try {
      modelService.deleteModel(id);
      return { success: true };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  // Gold Price IPC Handlers
  ipcMain.handle('goldPrice:fetchCurrent', async () => {
    try {
      return { success: true, data: await goldPriceService.fetchCurrentPrice() };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('goldPrice:setManual', async (event, price) => {
    try {
      return { success: true, data: goldPriceService.setManualPrice(price) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('goldPrice:getCurrent', async () => {
    try {
      return { success: true, data: goldPriceService.getCurrentPrice() };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('goldPrice:getHistory', async (event, limit) => {
    try {
      return { success: true, data: goldPriceService.getPriceHistory(limit) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('goldPrice:isOnline', async () => {
    try {
      return { success: true, data: await goldPriceService.isOnline() };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  // Inventory IPC Handlers
  ipcMain.handle('inventory:create', async (event, item) => {
    try {
      return { success: true, data: inventoryService.createItem(item) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('inventory:getAll', async (event, filters) => {
    try {
      return { success: true, data: inventoryService.getAllItems(filters) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('inventory:getById', async (event, id) => {
    try {
      return { success: true, data: inventoryService.getItemById(id) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('inventory:getByCategory', async (event, categoryId) => {
    try {
      return { success: true, data: inventoryService.getAllItems({ categoryId }) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('inventory:getByModel', async (event, modelId) => {
    try {
      return { success: true, data: inventoryService.getAllItems({ modelId }) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('inventory:update', async (event, id, updates) => {
    try {
      return { success: true, data: inventoryService.updateItem(id, updates) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('inventory:delete', async (event, id) => {
    try {
      inventoryService.deleteItem(id);
      return { success: true };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('inventory:calculateSellPrice', async (event, item, goldPrice, profitMargin) => {
    try {
      return { success: true, data: inventoryService.calculateSellPrice(item, goldPrice, profitMargin) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('inventory:getTotalValue', async () => {
    try {
      return { success: true, data: inventoryService.getTotalInventoryValue() };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('inventory:getValueByCategory', async (event, categoryId) => {
    try {
      return { success: true, data: inventoryService.getInventoryValueByCategory(categoryId) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('inventory:getValueByAllCategories', async () => {
    try {
      return { success: true, data: inventoryService.getInventoryValueByAllCategories() };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  // Money Safe IPC Handlers
  ipcMain.handle('moneySafe:setInitialBalance', async (event, amount) => {
    try {
      return { success: true, data: moneySafeService.setInitialBalance(amount) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('moneySafe:addCash', async (event, amount, description) => {
    try {
      return { success: true, data: moneySafeService.addCash(amount, description) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('moneySafe:deductCash', async (event, amount, description) => {
    try {
      return { success: true, data: moneySafeService.deductCash(amount, description) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('moneySafe:recordExpense', async (event, amount, description) => {
    try {
      return { success: true, data: moneySafeService.recordExpense(amount, description) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('moneySafe:getCurrentBalance', async () => {
    try {
      return { success: true, data: moneySafeService.getCurrentBalance() };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('moneySafe:getTransactionHistory', async (event, startDate, endDate) => {
    try {
      const options = {};
      if (startDate) options.startDate = startDate;
      if (endDate) options.endDate = endDate;
      return { success: true, data: moneySafeService.getTransactionHistory(options) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  // Transaction IPC Handlers
  ipcMain.handle('transaction:createSale', async (event, saleData) => {
    try {
      return { success: true, data: transactionService.createSale(saleData) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('transaction:createPurchase', async (event, purchaseData) => {
    try {
      return { success: true, data: transactionService.createPurchase(purchaseData) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('transaction:getAll', async (event, filters) => {
    try {
      return { success: true, data: transactionService.getAllTransactions(filters) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('transaction:getById', async (event, id) => {
    try {
      return { success: true, data: transactionService.getTransactionById(id) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('transaction:getByDateRange', async (event, startDate, endDate) => {
    try {
      return { success: true, data: transactionService.getTransactionsByDateRange(startDate, endDate) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('transaction:calculateProfit', async (event, startDate, endDate) => {
    try {
      return { success: true, data: transactionService.calculateProfit(startDate, endDate) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('transaction:getProfitByCategory', async (event, categoryId, startDate, endDate) => {
    try {
      return { success: true, data: transactionService.getProfitByCategory(categoryId, startDate, endDate) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  // Reservation IPC Handlers
  ipcMain.handle('reservation:create', async (event, reservationData) => {
    try {
      return { success: true, data: reservationService.createReservation(reservationData) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('reservation:addPayment', async (event, reservationId, amount) => {
    try {
      return { success: true, data: reservationService.addPayment(reservationId, amount) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('reservation:getActive', async () => {
    try {
      return { success: true, data: reservationService.getActiveReservations() };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('reservation:getById', async (event, id) => {
    try {
      return { success: true, data: reservationService.getReservationById(id) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('reservation:getPayments', async (event, reservationId) => {
    try {
      return { success: true, data: reservationService.getReservationPayments(reservationId) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('reservation:complete', async (event, reservationId) => {
    try {
      reservationService.completeReservation(reservationId);
      return { success: true };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  ipcMain.handle('reservation:getAll', async (event, filters) => {
    try {
      return { success: true, data: reservationService.getAllReservations(filters) };
    } catch (error) {
      return { success: false, error: { code: error.code || 'UNKNOWN_ERROR', message: error.message } };
    }
  });

  console.log('IPC handlers registered');
}

/**
 * Fetch gold price on application startup
 */
async function fetchGoldPriceOnStartup() {
  try {
    console.log('Checking for internet connection...');
    const online = await goldPriceService.isOnline();
    
    if (online) {
      console.log('Online - attempting to fetch current gold price...');
      const priceRecord = await goldPriceService.fetchCurrentPrice();
      console.log(`Gold price fetched successfully: ${priceRecord.price_per_gram} EGP/gram`);
    } else {
      console.log('Offline - gold price will need to be entered manually');
      const currentPrice = goldPriceService.getCurrentPrice();
      if (currentPrice) {
        console.log(`Using last known gold price: ${currentPrice.price_per_gram} EGP/gram (${currentPrice.source})`);
      } else {
        console.log('No gold price available - user will need to enter manually');
      }
    }
  } catch (error) {
    console.error('Failed to fetch gold price on startup:', error.message);
    console.log('User can enter gold price manually');
  }
}

console.log('Jewelry Management System - Main process started');
