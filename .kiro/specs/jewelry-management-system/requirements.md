# Requirements Document

## Introduction

This document specifies the requirements for a desktop jewelry management system built with Electron and SQLite. The system manages inventory, financial transactions, customer reservations, trader loans, and profit tracking for a jewelry business. It supports both online and offline operation modes, with automatic gold price fetching when online and manual entry when offline.

## Glossary

- **JMS (Jewelry Management System)**: The Electron-based desktop application for managing jewelry business operations
- **Inventory Item**: A piece of jewelry with associated category, model, buy price, making cost, weight, and other attributes used to calculate sell price
- **Category**: A classification group for jewelry items (e.g., rings, necklaces, bracelets)
- **Model**: A specific design or style within a category
- **Gold Price**: The current market price of gold in Egyptian pounds per gram
- **Transaction**: Any financial or inventory operation including sales, purchases, loans, payments, or reservations
- **Trader Loan**: Money borrowed from or lent to another trader, to be repaid later
- **Customer Reservation**: A sale where the customer takes the item immediately and pays the remaining balance through installments
- **Memo Transaction**: A record-keeping entry that does not affect inventory or financial balances
- **Invoice**: A printed document detailing a customer purchase transaction
- **User**: The jewelry business owner or authorized staff member operating the system
- **Money Safe**: A cash register tracking system that records all cash inflows and outflows including initial balance and expenses
- **Expense**: A cash outflow from the Money Safe for business costs like electricity, rent, or other operational expenses

## Requirements

### Requirement 1: Inventory Management

**User Story:** As a jewelry business owner, I want to manage my inventory items with detailed pricing information, so that I can track what I have in stock and its value.

#### Acceptance Criteria

1. THE JMS SHALL allow the User to create a new Inventory Item with category, model, buy price, making cost, weight, and other attributes
2. THE JMS SHALL calculate the sell price for an Inventory Item based on the current Gold Price and item attributes
3. THE JMS SHALL allow the User to update an existing Inventory Item's details including costs and attributes
4. THE JMS SHALL allow the User to delete an Inventory Item from the inventory
5. THE JMS SHALL display a list of all Inventory Items with their category, model, calculated sell price, and other details
6. THE JMS SHALL allow the User to filter Inventory Items by Category or Model

### Requirement 2: Category and Model Management

**User Story:** As a jewelry business owner, I want to organize my inventory by categories and models, so that I can easily find and manage similar items.

#### Acceptance Criteria

1. THE JMS SHALL allow the User to create a new Category with a unique name
2. THE JMS SHALL allow the User to create a new Model within a specific Category
3. THE JMS SHALL allow the User to view all Models associated with a specific Category
4. THE JMS SHALL prevent deletion of a Category that contains Inventory Items
5. THE JMS SHALL allow the User to rename existing Categories and Models

### Requirement 3: Gold Price Management

**User Story:** As a jewelry business owner, I want to automatically fetch the current gold price in Egypt or manually enter it when offline, so that I can price my items accurately.

#### Acceptance Criteria

1. WHEN the JMS starts and internet connection is available, THE JMS SHALL fetch the current Gold Price from an external API
2. IF the internet connection is unavailable, THEN THE JMS SHALL allow the User to manually enter the Gold Price
3. THE JMS SHALL display the current Gold Price prominently in the user interface
4. THE JMS SHALL store the Gold Price history with timestamps in the database
5. THE JMS SHALL allow the User to manually update the Gold Price at any time regardless of internet connectivity

### Requirement 4: Sales and Purchase Transactions

**User Story:** As a jewelry business owner, I want to record sales and purchase transactions, so that I can track inventory movement and financial changes.

#### Acceptance Criteria

1. WHEN a User completes a sale Transaction, THE JMS SHALL remove the sold Inventory Item from inventory and record the sale price
2. WHEN a User records a purchase Transaction, THE JMS SHALL add the new Inventory Item to inventory with buy price and making cost
3. THE JMS SHALL calculate and store the profit or loss for each Transaction
4. THE JMS SHALL update the financial balance after each Transaction
5. THE JMS SHALL record the timestamp for each Transaction

### Requirement 5: Customer Reservations and Installment Payments

**User Story:** As a jewelry business owner, I want to manage customer reservations with installment payments, so that customers can take items immediately and pay the balance over time.

#### Acceptance Criteria

1. THE JMS SHALL allow the User to create a Customer Reservation for an Inventory Item with an initial payment amount
2. WHEN a Customer Reservation is created, THE JMS SHALL remove the Inventory Item from inventory immediately
3. WHEN a Customer Reservation is created, THE JMS SHALL record it as a sale with outstanding balance
4. THE JMS SHALL allow the User to record subsequent installment payments for a Customer Reservation
5. THE JMS SHALL display the remaining balance for each active Customer Reservation
6. WHEN a Customer Reservation is fully paid, THE JMS SHALL mark the Transaction as completed

### Requirement 6: Trader Loan Management

**User Story:** As a jewelry business owner, I want to track money I lend to or borrow from other traders, so that I can manage these financial obligations.

#### Acceptance Criteria

1. THE JMS SHALL allow the User to record a Trader Loan as either money lent out or money borrowed
2. WHEN a Trader Loan is recorded, THE JMS SHALL update the financial balance accordingly
3. THE JMS SHALL allow the User to record partial or full repayment of a Trader Loan
4. THE JMS SHALL display all outstanding Trader Loans with amounts and trader names
5. WHEN a Trader Loan is fully repaid, THE JMS SHALL mark it as completed and update the financial balance

### Requirement 7: Profit Tracking and Reporting

**User Story:** As a jewelry business owner, I want to view detailed profit reports with analytics, so that I can understand how my profits and losses were generated.

#### Acceptance Criteria

1. THE JMS SHALL calculate total profit as the sum of all completed sale Transactions minus costs
2. THE JMS SHALL display profit information for a specified date range
3. THE JMS SHALL show profit breakdown by Category with individual transaction details
4. THE JMS SHALL display a visual dashboard showing profit trends over time
5. THE JMS SHALL show detailed analytics explaining each profit and loss component including item costs, making costs, and sale prices
6. THE JMS SHALL display the total number of items sold within a date range
7. THE JMS SHALL calculate and display the average profit per item sold

### Requirement 8: Invoice Generation and Printing

**User Story:** As a jewelry business owner, I want to print invoices for customer purchases, so that I can provide professional documentation.

#### Acceptance Criteria

1. WHEN a sale Transaction is completed, THE JMS SHALL generate an Invoice with transaction details
2. THE JMS SHALL include in the Invoice the item details, prices, customer information, and transaction date
3. THE JMS SHALL allow the User to preview the Invoice before printing
4. THE JMS SHALL provide a print function that sends the Invoice to the system printer
5. THE JMS SHALL store a copy of each Invoice in the database for future reference

### Requirement 9: Memo Transactions

**User Story:** As a jewelry business owner, I want to record memo transactions that don't affect inventory or finances, so that I can keep notes about business activities.

#### Acceptance Criteria

1. THE JMS SHALL allow the User to create a Memo Transaction with description and amount
2. WHEN a Memo Transaction is created, THE JMS SHALL NOT modify the Inventory Item count
3. WHEN a Memo Transaction is created, THE JMS SHALL NOT modify the financial balance
4. THE JMS SHALL display all Memo Transactions in a separate list
5. THE JMS SHALL allow the User to edit or delete Memo Transactions

### Requirement 10: Money Safe and Cash Management

**User Story:** As a jewelry business owner, I want to manage my cash through a money safe system, so that I can track all cash inflows and outflows including expenses.

#### Acceptance Criteria

1. THE JMS SHALL allow the User to set an initial balance for the Money Safe
2. THE JMS SHALL allow the User to add cash to the Money Safe with a description
3. THE JMS SHALL allow the User to deduct cash from the Money Safe for Expenses with amount and description
4. WHEN a sale Transaction is completed, THE JMS SHALL add the payment amount to the Money Safe
5. WHEN an Expense is recorded, THE JMS SHALL deduct the amount from the Money Safe balance
6. THE JMS SHALL display the current Money Safe balance on the main dashboard
7. THE JMS SHALL display a transaction history for the Money Safe showing all additions and deductions with descriptions
8. THE JMS SHALL calculate the Money Safe balance as initial balance plus all additions minus all deductions

### Requirement 11: Financial Balance Tracking

**User Story:** As a jewelry business owner, I want to see my current financial position, so that I know the overall health of my business.

#### Acceptance Criteria

1. THE JMS SHALL display the current Money Safe balance on the main dashboard
2. THE JMS SHALL display separate balances for money in outstanding Trader Loans
3. THE JMS SHALL display the total value of current Inventory Items based on buy price plus making cost
4. THE JMS SHALL display outstanding balances from Customer Reservations
5. THE JMS SHALL provide a financial summary showing total assets including cash, inventory value, and receivables

### Requirement 12: Data Persistence and Database Management

**User Story:** As a jewelry business owner, I want all my data stored securely in a local database, so that my information is preserved and accessible offline.

#### Acceptance Criteria

1. THE JMS SHALL store all Inventory Items, Transactions, Categories, Models, Money Safe records, Expenses, and financial data in a SQLite database
2. THE JMS SHALL create the database file automatically on first application launch
3. WHEN the User closes the JMS, THE JMS SHALL persist all data to the database
4. WHEN the User opens the JMS, THE JMS SHALL load all data from the database
5. THE JMS SHALL handle database errors gracefully and notify the User of any data access issues

### Requirement 13: User Interface and Navigation

**User Story:** As a jewelry business owner transitioning from WinForms, I want an intuitive desktop interface, so that I can easily navigate and use the system.

#### Acceptance Criteria

1. THE JMS SHALL provide a main window with navigation menu to access all major features
2. THE JMS SHALL display a dashboard with key metrics including inventory count, Money Safe balance, profit analytics, and current Gold Price
3. THE JMS SHALL provide separate pages or views for inventory, transactions, reservations, loans, profits, and memos
4. THE JMS SHALL use form-based input similar to desktop applications for data entry
5. THE JMS SHALL provide confirmation dialogs for destructive operations like deletions
