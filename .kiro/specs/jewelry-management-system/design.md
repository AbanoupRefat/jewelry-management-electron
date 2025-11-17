# Design Document: Jewelry Management System

## Overview

The Jewelry Management System (JMS) is an Electron-based desktop application that provides comprehensive management of jewelry inventory, financial transactions, customer reservations, and business analytics. The system uses SQLite for local data persistence and operates in both online and offline modes.

### Technology Stack

- **Electron**: Desktop application framework (Chromium + Node.js)
- **Frontend**: HTML/CSS/JavaScript with a modern UI framework (React recommended for component-based architecture)
- **Backend**: Node.js (Electron Main Process)
- **Database**: SQLite3 via `better-sqlite3` (synchronous, faster, more reliable than async sqlite3)
- **IPC**: Electron's IPC (Inter-Process Communication) for main-renderer communication
- **PDF Generation**: `pdfkit` or `electron-pdf-window` for invoice printing
- **HTTP Client**: `axios` or `node-fetch` for gold price API calls

### Architecture Pattern

The application follows a **layered architecture** with clear separation of concerns:

1. **Presentation Layer** (Renderer Process): UI components and user interactions
2. **Application Layer** (Main Process): Business logic and orchestration
3. **Data Access Layer** (Main Process): Database operations and queries
4. **External Services Layer** (Main Process): API integrations (gold price)

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Renderer Process (UI)                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  Dashboard   │  │  Inventory   │  │  Transactions│      │
│  │  Component   │  │  Component   │  │  Component   │ ...  │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│                          │                                   │
│                          ▼                                   │
│                   IPC Communication                          │
└─────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                     Main Process (Backend)                   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              IPC Handlers (API Layer)                │   │
│  └──────────────────────────────────────────────────────┘   │
│                          │                                   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │            Business Logic Services                   │   │
│  │  • InventoryService  • TransactionService            │   │
│  │  • ReservationService • LoanService                  │   │
│  │  • MoneySafeService  • GoldPriceService              │   │
│  └──────────────────────────────────────────────────────┘   │
│                          │                                   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Data Access Layer (DAL)                 │   │
│  │  • Database Connection Manager                       │   │
│  │  • Repository Pattern (CRUD operations)              │   │
│  └──────────────────────────────────────────────────────┘   │
│                          │                                   │
│                          ▼                                   │
│                   SQLite Database                            │
└─────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                  External Services                           │
│              Gold Price API (with fallback)                  │
└─────────────────────────────────────────────────────────────┘
```

### Process Communication

**Electron IPC Pattern:**
- **Renderer → Main**: Uses `ipcRenderer.invoke()` for async requests
- **Main → Renderer**: Returns responses via Promise resolution
- **Main → Renderer (Push)**: Uses `webContents.send()` for real-time updates

**Example IPC Flow:**
```javascript
// Renderer Process
const items = await window.api.inventory.getAll();

// Preload Script (contextBridge)
contextBridge.exposeInMainWorld('api', {
  inventory: {
    getAll: () => ipcRenderer.invoke('inventory:getAll')
  }
});

// Main Process
ipcMain.handle('inventory:getAll', async () => {
  return inventoryService.getAllItems();
});
```

## Components and Interfaces

### 1. Database Schema

#### Tables

**categories**
```sql
CREATE TABLE categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

**models**
```sql
CREATE TABLE models (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id),
  UNIQUE(category_id, name)
);
```

**inventory_items**
```sql
CREATE TABLE inventory_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL,
  model_id INTEGER NOT NULL,
  weight REAL NOT NULL,
  buy_price REAL NOT NULL,
  making_cost REAL NOT NULL,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (model_id) REFERENCES models(id)
);
```

**gold_prices**
```sql
CREATE TABLE gold_prices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  price_per_gram REAL NOT NULL,
  source TEXT NOT NULL, -- 'api' or 'manual'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

**transactions**
```sql
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL, -- 'sale', 'purchase', 'reservation', 'loan_out', 'loan_in', 'loan_repayment'
  inventory_item_id INTEGER,
  amount REAL NOT NULL,
  gold_price_at_sale REAL, -- Gold price at time of sale
  calculated_sell_price REAL, -- Calculated sell price for the item
  profit REAL,
  description TEXT,
  customer_name TEXT,
  trader_name TEXT, -- For loans
  parent_transaction_id INTEGER, -- For linking installments to reservations
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id),
  FOREIGN KEY (parent_transaction_id) REFERENCES transactions(id)
);
```

**reservations**
```sql
CREATE TABLE reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_id INTEGER NOT NULL,
  customer_name TEXT NOT NULL,
  total_price REAL NOT NULL,
  amount_paid REAL NOT NULL,
  remaining_balance REAL NOT NULL,
  status TEXT DEFAULT 'active', -- 'active', 'completed'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME,
  FOREIGN KEY (transaction_id) REFERENCES transactions(id)
);
```

**reservation_payments**
```sql
CREATE TABLE reservation_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reservation_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reservation_id) REFERENCES reservations(id)
);
```

**trader_loans**
```sql
CREATE TABLE trader_loans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trader_name TEXT NOT NULL,
  loan_type TEXT NOT NULL, -- 'lent_out', 'borrowed'
  amount REAL NOT NULL,
  amount_repaid REAL DEFAULT 0,
  remaining_balance REAL NOT NULL,
  status TEXT DEFAULT 'active', -- 'active', 'completed'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME
);
```

**loan_repayments**
```sql
CREATE TABLE loan_repayments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  loan_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  repayment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (loan_id) REFERENCES trader_loans(id)
);
```

**money_safe**
```sql
CREATE TABLE money_safe (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL, -- 'initial', 'addition', 'deduction', 'sale', 'expense'
  amount REAL NOT NULL,
  description TEXT,
  transaction_id INTEGER, -- Link to transaction if applicable
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (transaction_id) REFERENCES transactions(id)
);
```

**memo_transactions**
```sql
CREATE TABLE memo_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  description TEXT NOT NULL,
  amount REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME
);
```

**invoices**
```sql
CREATE TABLE invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_id INTEGER NOT NULL,
  invoice_number TEXT NOT NULL UNIQUE,
  customer_name TEXT,
  items_json TEXT NOT NULL, -- JSON string of invoice items
  total_amount REAL NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (transaction_id) REFERENCES transactions(id)
);
```

### 2. Service Layer Interfaces

#### InventoryService
```typescript
interface InventoryService {
  // Create
  createItem(item: CreateInventoryItemDTO): Promise<InventoryItem>;
  
  // Read
  getAllItems(): Promise<InventoryItem[]>;
  getItemById(id: number): Promise<InventoryItem | null>;
  getItemsByCategory(categoryId: number): Promise<InventoryItem[]>;
  getItemsByModel(modelId: number): Promise<InventoryItem[]>;
  
  // Update
  updateItem(id: number, updates: UpdateInventoryItemDTO): Promise<InventoryItem>;
  
  // Delete
  deleteItem(id: number): Promise<void>;
  
  // Calculations
  calculateSellPrice(item: InventoryItem, goldPrice: number): number;
  getTotalInventoryValue(): Promise<number>;
}
```

#### TransactionService
```typescript
interface TransactionService {
  // Sales
  createSale(saleData: CreateSaleDTO): Promise<Transaction>;
  
  // Purchases
  createPurchase(purchaseData: CreatePurchaseDTO): Promise<Transaction>;
  
  // Query
  getAllTransactions(filters?: TransactionFilters): Promise<Transaction[]>;
  getTransactionById(id: number): Promise<Transaction | null>;
  getTransactionsByDateRange(startDate: Date, endDate: Date): Promise<Transaction[]>;
  
  // Analytics
  calculateProfit(startDate?: Date, endDate?: Date): Promise<ProfitAnalytics>;
  getProfitByCategory(categoryId: number, startDate?: Date, endDate?: Date): Promise<number>;
}
```

#### ReservationService
```typescript
interface ReservationService {
  // Create reservation (removes item from inventory immediately)
  createReservation(reservationData: CreateReservationDTO): Promise<Reservation>;
  
  // Payments
  addPayment(reservationId: number, amount: number): Promise<ReservationPayment>;
  
  // Query
  getActiveReservations(): Promise<Reservation[]>;
  getReservationById(id: number): Promise<Reservation | null>;
  getReservationPayments(reservationId: number): Promise<ReservationPayment[]>;
  
  // Complete
  completeReservation(reservationId: number): Promise<void>;
}
```

#### LoanService
```typescript
interface LoanService {
  // Create
  createLoan(loanData: CreateLoanDTO): Promise<TraderLoan>;
  
  // Repayments
  addRepayment(loanId: number, amount: number): Promise<LoanRepayment>;
  
  // Query
  getActiveLoans(): Promise<TraderLoan[]>;
  getLoanById(id: number): Promise<TraderLoan | null>;
  getLoansByTrader(traderName: string): Promise<TraderLoan[]>;
  getRepayments(loanId: number): Promise<LoanRepayment[]>;
  
  // Totals
  getTotalLentOut(): Promise<number>;
  getTotalBorrowed(): Promise<number>;
}
```

#### MoneySafeService
```typescript
interface MoneySafeService {
  // Initialize
  setInitialBalance(amount: number): Promise<void>;
  
  // Operations
  addCash(amount: number, description: string): Promise<MoneySafeEntry>;
  deductCash(amount: number, description: string): Promise<MoneySafeEntry>;
  recordExpense(amount: number, description: string): Promise<MoneySafeEntry>;
  
  // Automatic (called by other services)
  recordSalePayment(transactionId: number, amount: number): Promise<void>;
  
  // Query
  getCurrentBalance(): Promise<number>;
  getTransactionHistory(startDate?: Date, endDate?: Date): Promise<MoneySafeEntry[]>;
}
```

#### GoldPriceService
```typescript
interface GoldPriceService {
  // Fetch
  fetchCurrentPrice(): Promise<number>; // From API
  setManualPrice(price: number): Promise<void>;
  
  // Query
  getCurrentPrice(): Promise<GoldPrice>;
  getPriceHistory(limit?: number): Promise<GoldPrice[]>;
  
  // Utility
  isOnline(): Promise<boolean>;
}
```

#### CategoryService
```typescript
interface CategoryService {
  createCategory(name: string): Promise<Category>;
  getAllCategories(): Promise<Category[]>;
  getCategoryById(id: number): Promise<Category | null>;
  updateCategory(id: number, name: string): Promise<Category>;
  deleteCategory(id: number): Promise<void>; // Fails if has items
}
```

#### ModelService
```typescript
interface ModelService {
  createModel(categoryId: number, name: string): Promise<Model>;
  getModelsByCategory(categoryId: number): Promise<Model[]>;
  getModelById(id: number): Promise<Model | null>;
  updateModel(id: number, name: string): Promise<Model>;
  deleteModel(id: number): Promise<void>;
}
```

#### InvoiceService
```typescript
interface InvoiceService {
  generateInvoice(transactionId: number): Promise<Invoice>;
  getInvoiceById(id: number): Promise<Invoice | null>;
  printInvoice(invoiceId: number): Promise<void>;
  previewInvoice(invoiceId: number): Promise<string>; // Returns HTML
}
```

#### MemoService
```typescript
interface MemoService {
  createMemo(description: string, amount?: number): Promise<MemoTransaction>;
  getAllMemos(): Promise<MemoTransaction[]>;
  getMemoById(id: number): Promise<MemoTransaction | null>;
  updateMemo(id: number, updates: UpdateMemoDTO): Promise<MemoTransaction>;
  deleteMemo(id: number): Promise<void>;
}
```

### 3. Data Transfer Objects (DTOs)

```typescript
interface CreateInventoryItemDTO {
  categoryId: number;
  modelId: number;
  weight: number;
  buyPrice: number;
  makingCost: number;
  description?: string;
}

interface CreateSaleDTO {
  inventoryItemId: number;
  customerName?: string;
  goldPriceAtSale: number;
  calculatedSellPrice: number;
  actualSalePrice: number; // May differ from calculated
}

interface CreateReservationDTO {
  inventoryItemId: number;
  customerName: string;
  totalPrice: number;
  initialPayment: number;
}

interface CreateLoanDTO {
  traderName: string;
  loanType: 'lent_out' | 'borrowed';
  amount: number;
}

interface ProfitAnalytics {
  totalProfit: number;
  totalRevenue: number;
  totalCosts: number;
  itemsSold: number;
  averageProfitPerItem: number;
  profitByCategory: { categoryId: number; categoryName: string; profit: number }[];
  profitBreakdown: ProfitBreakdownItem[];
}

interface ProfitBreakdownItem {
  transactionId: number;
  itemDescription: string;
  buyPrice: number;
  makingCost: number;
  sellPrice: number;
  profit: number;
  date: Date;
}
```

## Data Models

### Core Entities

```typescript
interface InventoryItem {
  id: number;
  categoryId: number;
  modelId: number;
  weight: number;
  buyPrice: number;
  makingCost: number;
  description?: string;
  createdAt: Date;
  
  // Computed
  category?: Category;
  model?: Model;
}

interface Transaction {
  id: number;
  type: 'sale' | 'purchase' | 'reservation' | 'loan_out' | 'loan_in' | 'loan_repayment';
  inventoryItemId?: number;
  amount: number;
  goldPriceAtSale?: number;
  calculatedSellPrice?: number;
  profit?: number;
  description?: string;
  customerName?: string;
  traderName?: string;
  parentTransactionId?: number;
  createdAt: Date;
  
  // Computed
  inventoryItem?: InventoryItem;
}

interface Reservation {
  id: number;
  transactionId: number;
  customerName: string;
  totalPrice: number;
  amountPaid: number;
  remainingBalance: number;
  status: 'active' | 'completed';
  createdAt: Date;
  completedAt?: Date;
  
  // Computed
  transaction?: Transaction;
  payments?: ReservationPayment[];
}

interface TraderLoan {
  id: number;
  traderName: string;
  loanType: 'lent_out' | 'borrowed';
  amount: number;
  amountRepaid: number;
  remainingBalance: number;
  status: 'active' | 'completed';
  createdAt: Date;
  completedAt?: Date;
  
  // Computed
  repayments?: LoanRepayment[];
}

interface MoneySafeEntry {
  id: number;
  type: 'initial' | 'addition' | 'deduction' | 'sale' | 'expense';
  amount: number;
  description?: string;
  transactionId?: number;
  createdAt: Date;
}

interface GoldPrice {
  id: number;
  pricePerGram: number;
  source: 'api' | 'manual';
  createdAt: Date;
}
```

## Error Handling

### Error Categories

1. **Database Errors**: Connection failures, constraint violations, query errors
2. **Business Logic Errors**: Invalid operations (e.g., deleting category with items)
3. **External Service Errors**: API failures, network issues
4. **Validation Errors**: Invalid input data

### Error Handling Strategy

```typescript
class AppError extends Error {
  constructor(
    public code: string,
    public message: string,
    public statusCode: number = 500,
    public details?: any
  ) {
    super(message);
  }
}

// Usage in services
if (!item) {
  throw new AppError('ITEM_NOT_FOUND', 'Inventory item not found', 404);
}

// IPC Error Handling
ipcMain.handle('inventory:getItem', async (event, id) => {
  try {
    return await inventoryService.getItemById(id);
  } catch (error) {
    if (error instanceof AppError) {
      return { error: { code: error.code, message: error.message } };
    }
    return { error: { code: 'UNKNOWN_ERROR', message: 'An unexpected error occurred' } };
  }
});
```

### User-Facing Error Messages

- Database errors → "Unable to save data. Please try again."
- Network errors → "Unable to fetch gold price. You can enter it manually."
- Validation errors → Specific field-level messages
- Business logic errors → Clear explanation of why operation failed

## Testing Strategy

### Unit Testing

**Tools**: Jest

**Coverage**:
- Service layer business logic
- Data calculations (sell price, profit, balances)
- Validation functions
- Error handling

**Example**:
```javascript
describe('InventoryService', () => {
  test('calculateSellPrice returns correct value', () => {
    const item = { weight: 10, buyPrice: 1000, makingCost: 200 };
    const goldPrice = 150;
    const sellPrice = inventoryService.calculateSellPrice(item, goldPrice);
    expect(sellPrice).toBe(1700); // 10 * 150 + 200
  });
});
```

### Integration Testing

**Tools**: Jest + better-sqlite3 (in-memory database)

**Coverage**:
- Database operations (CRUD)
- Service interactions
- Transaction flows (e.g., reservation → payments → completion)

### End-to-End Testing

**Tools**: Spectron (Electron testing framework) or Playwright

**Coverage**:
- Complete user workflows
- UI interactions
- IPC communication
- Invoice generation and printing

### Manual Testing Checklist

- [ ] Offline mode (manual gold price entry)
- [ ] Online mode (API gold price fetch)
- [ ] Invoice printing on physical printer
- [ ] Database file creation and migration
- [ ] Large dataset performance (1000+ items)
- [ ] Window resizing and responsiveness

## Additional Design Considerations

### Gold Price Calculation Formula

The sell price calculation should be configurable but defaults to:
```
Sell Price = (Weight × Gold Price per Gram) + Making Cost + Profit Margin
```

The profit margin can be:
- Fixed amount
- Percentage of (weight × gold price)
- Custom formula per category

### Invoice Design

Invoices should include:
- Business logo and information
- Invoice number (auto-generated)
- Date and time
- Customer name
- Item details (category, model, weight)
- Gold price at time of sale
- Itemized costs (gold value, making cost)
- Total amount
- Payment status (full/partial for reservations)

### Dashboard Metrics

Real-time display:
- Current money safe balance
- Total inventory value
- Active reservations count and total outstanding
- Active loans (lent/borrowed) and totals
- Today's sales count and revenue
- Current gold price with last update time
- Quick profit summary (today, this week, this month)

### Performance Optimization

- **Database Indexing**: Add indexes on frequently queried columns (category_id, model_id, created_at)
- **Lazy Loading**: Load transaction details only when needed
- **Pagination**: For large lists (transactions, history)
- **Caching**: Cache current gold price, categories, models in memory
- **Batch Operations**: Use transactions for multi-step operations

### Security Considerations

- **SQL Injection**: Use parameterized queries (better-sqlite3 handles this)
- **Data Backup**: Implement automatic database backup feature
- **File Permissions**: Restrict database file access
- **Input Validation**: Validate all user inputs before database operations

### Offline-First Design

- All operations work without internet
- Gold price API is optional enhancement
- Local SQLite database ensures data availability
- Sync/backup features can be added later if needed

### Extensibility

Future enhancements can include:
- Multi-user support with authentication
- Cloud backup and sync
- Barcode/QR code scanning for items
- Photo attachments for inventory items
- SMS/Email notifications for reservation payments
- Advanced reporting and charts
- Export to Excel/PDF
- Multi-currency support
