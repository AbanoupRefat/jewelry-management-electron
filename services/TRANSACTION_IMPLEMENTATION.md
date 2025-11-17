# Transaction Service Implementation

## Overview
The TransactionService handles all transaction-related business logic including sales, purchases, profit calculations, and transaction queries for the Jewelry Management System.

## Implementation Date
Completed: Task 7 - Transaction Management

## Features Implemented

### 1. Sales Transactions (Task 7.1)
- **createSale()**: Records sale transactions with the following features:
  - Removes sold item from inventory automatically
  - Calculates profit: `actualSalePrice - (buyPrice + makingCost)`
  - Stores gold price at time of sale for historical accuracy
  - Updates money safe balance automatically via MoneySafeService
  - Uses database transactions for atomicity
  - Supports optional customer name
  - Generates descriptive transaction records

### 2. Purchase Transactions (Task 7.1)
- **createPurchase()**: Records purchase transactions with the following features:
  - Creates new inventory item automatically
  - Records total purchase amount (buy price + making cost)
  - Supports optional supplier name
  - Uses database transactions for atomicity
  - Links transaction to newly created inventory item

### 3. Transaction Queries (Task 7.2)
- **getAllTransactions()**: Retrieves all transactions with optional filters:
  - Filter by transaction type (sale, purchase, etc.)
  - Filter by date range (startDate, endDate)
  - Filter by customer name (partial match)
  - Includes inventory item details via LEFT JOIN
  - Returns category and model names
  - Ordered by creation date (newest first)

- **getTransactionById()**: Retrieves single transaction by ID
  - Includes full inventory item details
  - Returns null if not found

- **getTransactionsByDateRange()**: Convenience method for date range queries
  - Wraps getAllTransactions with date filters

### 4. Profit Analytics (Task 7.3)
- **calculateProfit()**: Comprehensive profit analytics with optional date range:
  - Total profit across all sales
  - Total revenue (sum of all sale amounts)
  - Total costs (sum of buy prices + making costs)
  - Items sold count
  - Average profit per item
  - Profit breakdown by category
  - Detailed breakdown per transaction including:
    - Transaction ID
    - Item description with weight
    - Buy price
    - Making cost
    - Sell price
    - Profit
    - Date
    - Customer name

- **getProfitByCategory()**: Category-specific profit calculation
  - Filters by category ID
  - Supports optional date range
  - Returns total profit for the category

### 5. IPC Integration (Task 7.4)
All transaction operations are exposed via Electron IPC:
- `transaction:createSale` - Create sale transaction
- `transaction:createPurchase` - Create purchase transaction
- `transaction:getAll` - Get all transactions with filters
- `transaction:getById` - Get transaction by ID
- `transaction:getByDateRange` - Get transactions by date range
- `transaction:calculateProfit` - Calculate profit analytics
- `transaction:getProfitByCategory` - Get profit by category

## Database Schema Usage

### Transactions Table
```sql
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,                    -- 'sale', 'purchase', etc.
  inventory_item_id INTEGER,             -- Link to inventory item
  amount REAL NOT NULL,                  -- Transaction amount
  gold_price_at_sale REAL,              -- Gold price at time of sale
  calculated_sell_price REAL,           -- Calculated sell price
  profit REAL,                          -- Calculated profit
  description TEXT,                     -- Auto-generated description
  customer_name TEXT,                   -- Customer or supplier name
  trader_name TEXT,                     -- For loan transactions
  parent_transaction_id INTEGER,        -- For linked transactions
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id),
  FOREIGN KEY (parent_transaction_id) REFERENCES transactions(id)
)
```

## Service Dependencies

### InventoryService
- Used to retrieve inventory item details
- Used to delete items when sold
- Used to create items when purchased

### MoneySafeService
- Used to record sale payments automatically
- Updates cash balance when sales occur

## Error Handling

### Validation Errors
- Invalid input data (missing or wrong type)
- Invalid inventory item ID
- Invalid category/model IDs for purchases
- Invalid date formats

### Business Logic Errors
- Item not found
- Category not found
- Model not found

### Database Errors
- Transaction failures
- Query errors
- Foreign key constraint violations

All errors use the AppError class with:
- Error code
- User-friendly message
- HTTP-style status code
- Optional details

## Atomic Operations

Both `createSale()` and `createPurchase()` use database transactions to ensure atomicity:
1. Create transaction record
2. Modify inventory (delete for sale, create for purchase)
3. Update money safe (for sales)
4. Commit or rollback on error

## Testing

Comprehensive unit tests cover:
- Sale transaction creation
- Purchase transaction creation
- Transaction queries with filters
- Profit calculations
- Error handling
- Edge cases (empty results, invalid IDs)

Test file: `services/__tests__/TransactionService.test.js`

## Usage Examples

### Creating a Sale
```javascript
const saleData = {
  inventoryItemId: 1,
  customerName: 'John Doe',
  goldPriceAtSale: 150,
  calculatedSellPrice: 1700,
  actualSalePrice: 1800
};
const transaction = transactionService.createSale(saleData);
```

### Creating a Purchase
```javascript
const purchaseData = {
  categoryId: 1,
  modelId: 2,
  weight: 5.5,
  buyPrice: 1000,
  makingCost: 200,
  description: 'Gold ring',
  supplierName: 'Gold Supplier Inc'
};
const transaction = transactionService.createPurchase(purchaseData);
```

### Calculating Profit
```javascript
const analytics = transactionService.calculateProfit(
  new Date('2024-01-01'),
  new Date('2024-12-31')
);
console.log(`Total Profit: ${analytics.totalProfit}`);
console.log(`Items Sold: ${analytics.itemsSold}`);
```

## Requirements Satisfied

### Requirement 4.1 - Sales Transactions
✅ Records sale transactions and removes items from inventory

### Requirement 4.2 - Purchase Transactions
✅ Records purchase transactions and adds items to inventory

### Requirement 4.3 - Profit Calculation
✅ Calculates and stores profit for each transaction

### Requirement 4.4 - Financial Balance Updates
✅ Updates money safe balance after sales

### Requirement 4.5 - Transaction Timestamps
✅ Records timestamps for all transactions

### Requirement 7.1 - Total Profit Calculation
✅ Calculates total profit from all sales

### Requirement 7.2 - Date Range Filtering
✅ Supports profit calculation for specific date ranges

### Requirement 7.3 - Category Breakdown
✅ Shows profit breakdown by category

### Requirement 7.5 - Detailed Analytics
✅ Provides detailed analytics with cost breakdown

### Requirement 7.6 - Items Sold Count
✅ Displays total number of items sold

### Requirement 7.7 - Average Profit
✅ Calculates and displays average profit per item

## Notes

- All monetary values are rounded to 2 decimal places
- Transactions are ordered by creation date (newest first)
- Sale transactions automatically trigger money safe updates
- Purchase transactions do NOT affect money safe (expense tracking is separate)
- The service uses LEFT JOINs to handle cases where inventory items may be deleted
- Date filtering uses ISO 8601 format for consistency
- The profit calculation excludes non-sale transactions (purchases, loans, etc.)
