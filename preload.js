const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('api', {
  // Category API
  category: {
    create: (name) => ipcRenderer.invoke('category:create', name),
    getAll: () => ipcRenderer.invoke('category:getAll'),
    getById: (id) => ipcRenderer.invoke('category:getById', id),
    update: (id, name) => ipcRenderer.invoke('category:update', id, name),
    delete: (id) => ipcRenderer.invoke('category:delete', id)
  },

  // Model API
  model: {
    create: (categoryId, name) => ipcRenderer.invoke('model:create', categoryId, name),
    getByCategory: (categoryId) => ipcRenderer.invoke('model:getByCategory', categoryId),
    getById: (id) => ipcRenderer.invoke('model:getById', id),
    update: (id, name) => ipcRenderer.invoke('model:update', id, name),
    delete: (id) => ipcRenderer.invoke('model:delete', id)
  },

  // Inventory API
  inventory: {
    create: (item) => ipcRenderer.invoke('inventory:create', item),
    getAll: (filters) => ipcRenderer.invoke('inventory:getAll', filters),
    getById: (id) => ipcRenderer.invoke('inventory:getById', id),
    getByCategory: (categoryId) => ipcRenderer.invoke('inventory:getByCategory', categoryId),
    getByModel: (modelId) => ipcRenderer.invoke('inventory:getByModel', modelId),
    update: (id, updates) => ipcRenderer.invoke('inventory:update', id, updates),
    delete: (id) => ipcRenderer.invoke('inventory:delete', id),
    calculateSellPrice: (item, goldPrice, profitMargin) => ipcRenderer.invoke('inventory:calculateSellPrice', item, goldPrice, profitMargin),
    getTotalValue: () => ipcRenderer.invoke('inventory:getTotalValue'),
    getValueByCategory: (categoryId) => ipcRenderer.invoke('inventory:getValueByCategory', categoryId),
    getValueByAllCategories: () => ipcRenderer.invoke('inventory:getValueByAllCategories')
  },

  // Gold Price API
  goldPrice: {
    fetchCurrent: () => ipcRenderer.invoke('goldPrice:fetchCurrent'),
    setManual: (price) => ipcRenderer.invoke('goldPrice:setManual', price),
    getCurrent: () => ipcRenderer.invoke('goldPrice:getCurrent'),
    getHistory: (limit) => ipcRenderer.invoke('goldPrice:getHistory', limit),
    isOnline: () => ipcRenderer.invoke('goldPrice:isOnline')
  },

  // Transaction API
  transaction: {
    createSale: (saleData) => ipcRenderer.invoke('transaction:createSale', saleData),
    createPurchase: (purchaseData) => ipcRenderer.invoke('transaction:createPurchase', purchaseData),
    getAll: (filters) => ipcRenderer.invoke('transaction:getAll', filters),
    getById: (id) => ipcRenderer.invoke('transaction:getById', id),
    getByDateRange: (startDate, endDate) => ipcRenderer.invoke('transaction:getByDateRange', startDate, endDate),
    calculateProfit: (startDate, endDate) => ipcRenderer.invoke('transaction:calculateProfit', startDate, endDate),
    getProfitByCategory: (categoryId, startDate, endDate) => ipcRenderer.invoke('transaction:getProfitByCategory', categoryId, startDate, endDate)
  },

  // Reservation API
  reservation: {
    create: (reservationData) => ipcRenderer.invoke('reservation:create', reservationData),
    addPayment: (reservationId, amount) => ipcRenderer.invoke('reservation:addPayment', reservationId, amount),
    getActive: () => ipcRenderer.invoke('reservation:getActive'),
    getById: (id) => ipcRenderer.invoke('reservation:getById', id),
    getAll: (filters) => ipcRenderer.invoke('reservation:getAll', filters),
    getPayments: (reservationId) => ipcRenderer.invoke('reservation:getPayments', reservationId),
    complete: (reservationId) => ipcRenderer.invoke('reservation:complete', reservationId)
  },

  // Loan API
  loan: {
    create: (loanData) => ipcRenderer.invoke('loan:create', loanData),
    addRepayment: (loanId, amount) => ipcRenderer.invoke('loan:addRepayment', loanId, amount),
    getActive: () => ipcRenderer.invoke('loan:getActive'),
    getById: (id) => ipcRenderer.invoke('loan:getById', id),
    getByTrader: (traderName) => ipcRenderer.invoke('loan:getByTrader', traderName),
    getRepayments: (loanId) => ipcRenderer.invoke('loan:getRepayments', loanId),
    getTotalLentOut: () => ipcRenderer.invoke('loan:getTotalLentOut'),
    getTotalBorrowed: () => ipcRenderer.invoke('loan:getTotalBorrowed')
  },

  // Money Safe API
  moneySafe: {
    setInitialBalance: (amount) => ipcRenderer.invoke('moneySafe:setInitialBalance', amount),
    addCash: (amount, description) => ipcRenderer.invoke('moneySafe:addCash', amount, description),
    deductCash: (amount, description) => ipcRenderer.invoke('moneySafe:deductCash', amount, description),
    recordExpense: (amount, description) => ipcRenderer.invoke('moneySafe:recordExpense', amount, description),
    getCurrentBalance: () => ipcRenderer.invoke('moneySafe:getCurrentBalance'),
    getTransactionHistory: (startDate, endDate) => ipcRenderer.invoke('moneySafe:getTransactionHistory', startDate, endDate)
  },

  // Memo API
  memo: {
    create: (description, amount) => ipcRenderer.invoke('memo:create', description, amount),
    getAll: () => ipcRenderer.invoke('memo:getAll'),
    getById: (id) => ipcRenderer.invoke('memo:getById', id),
    update: (id, updates) => ipcRenderer.invoke('memo:update', id, updates),
    delete: (id) => ipcRenderer.invoke('memo:delete', id)
  },

  // Invoice API
  invoice: {
    generate: (transactionId) => ipcRenderer.invoke('invoice:generate', transactionId),
    getById: (id) => ipcRenderer.invoke('invoice:getById', id),
    preview: (invoiceId) => ipcRenderer.invoke('invoice:preview', invoiceId),
    print: (invoiceId) => ipcRenderer.invoke('invoice:print', invoiceId)
  }
});

console.log('Preload script loaded - API exposed to renderer');
