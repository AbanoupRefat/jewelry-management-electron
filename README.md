# Jewelry Management System

A desktop application for managing jewelry inventory, financial transactions, customer reservations, and business analytics.

## Features

- **Inventory Management**: Track jewelry items with categories, models, and pricing
- **Financial Tracking**: Monitor sales, purchases, and profit analytics
- **Customer Reservations**: Manage installment payments and reservations
- **Trader Loans**: Track money lent out and borrowed from traders
- **Money Safe**: Manage cash flow and business expenses
- **Invoice Generation**: Print professional invoices for customer purchases
- **Offline-First**: Works completely offline with optional online gold price fetching

## Technology Stack

- **Electron**: Desktop application framework
- **React**: UI component library
- **SQLite**: Local database for data persistence
- **Node.js**: Backend runtime

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

### Development

Run the application in development mode:
```bash
npm run dev
```

Run the application normally:
```bash
npm start
```

### Building

Build the application for your platform:

```bash
# Build for current platform
npm run build

# Build for Windows
npm run build:win

# Build for macOS
npm run build:mac

# Build for Linux
npm run build:linux
```

## Project Structure

```
jewelry-management-system/
├── main.js              # Electron main process
├── preload.js           # Preload script for secure IPC
├── renderer/            # Renderer process (UI)
│   ├── index.html       # Main HTML entry point
│   └── styles.css       # Application styles
├── services/            # Business logic services (to be implemented)
├── database/            # Database setup and migrations (to be implemented)
└── package.json         # Project configuration
```

## License

ISC
