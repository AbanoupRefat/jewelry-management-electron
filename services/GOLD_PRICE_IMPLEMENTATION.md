# Gold Price Management Implementation

## Overview
Implemented complete gold price management functionality for the Jewelry Management System, including API integration, manual entry, and automatic price fetching on startup.

## Components Implemented

### 1. GoldPriceService (`services/GoldPriceService.js`)

A comprehensive service class that handles all gold price operations:

#### Core Methods:
- **`getCurrentPrice()`**: Retrieves the latest gold price from the database
- **`setManualPrice(price)`**: Stores a manually entered gold price with 'manual' source tag
- **`getPriceHistory(limit)`**: Retrieves historical gold prices with optional limit (default: 10)
- **`isOnline()`**: Checks internet connectivity by making a HEAD request to google.com
- **`fetchCurrentPrice()`**: Fetches current gold price from API (mock implementation) and stores it with 'api' source tag
- **`_fetchFromAPI()`**: Internal method for API integration (currently returns mock data)

#### Features:
- Input validation for all methods
- Proper error handling with AppError class
- Support for both online and offline modes
- Automatic source tagging ('api' vs 'manual')
- Database persistence of all price entries

### 2. IPC Handlers (`main.js`)

Registered IPC handlers for all gold price operations:
- `goldPrice:fetchCurrent` - Fetch price from API
- `goldPrice:setManual` - Set manual price entry
- `goldPrice:getCurrent` - Get current (latest) price
- `goldPrice:getHistory` - Get price history with optional limit
- `goldPrice:isOnline` - Check internet connectivity

### 3. Preload API (`preload.js`)

Exposed gold price API to renderer process through contextBridge:
```javascript
goldPrice: {
  fetchCurrent: () => ipcRenderer.invoke('goldPrice:fetchCurrent'),
  setManual: (price) => ipcRenderer.invoke('goldPrice:setManual', price),
  getCurrent: () => ipcRenderer.invoke('goldPrice:getCurrent'),
  getHistory: (limit) => ipcRenderer.invoke('goldPrice:getHistory', limit),
  isOnline: () => ipcRenderer.invoke('goldPrice:isOnline')
}
```

### 4. Automatic Startup Fetch

Implemented `fetchGoldPriceOnStartup()` function that:
- Checks internet connectivity on application startup
- Automatically fetches current gold price if online
- Falls back to last known price if offline
- Logs appropriate messages for user awareness
- Handles errors gracefully without blocking application startup

## Database Schema

Uses the existing `gold_prices` table:
```sql
CREATE TABLE gold_prices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  price_per_gram REAL NOT NULL,
  source TEXT NOT NULL, -- 'api' or 'manual'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## Requirements Satisfied

✅ **Requirement 3.1**: Automatic gold price fetch on startup when online
✅ **Requirement 3.2**: Manual gold price entry when offline
✅ **Requirement 3.3**: Display current gold price in UI (API ready)
✅ **Requirement 3.4**: Store gold price history with timestamps
✅ **Requirement 3.5**: Manual price update at any time

## API Integration Notes

The current implementation includes a mock API endpoint that generates simulated gold prices between 2000-2500 EGP per gram. 

### For Production:
Replace the `_fetchFromAPI()` method with actual API integration. Recommended APIs:
- **GoldAPI.io** - Requires API key, supports multiple currencies
- **Egyptian Gold Market APIs** - Local market data
- **Custom scraping solution** - For specific Egyptian sources

Example production implementation:
```javascript
async _fetchFromAPI() {
  const response = await fetch('https://api.goldapi.io/api/XAU/EGP', {
    headers: {
      'x-access-token': process.env.GOLD_API_KEY
    }
  });
  const data = await response.json();
  return data.price_gram_24k;
}
```

## Testing

Unit tests created in `services/__tests__/GoldPriceService.test.js` covering:
- Manual price setting with validation
- Current price retrieval
- Price history with limits
- Online connectivity check
- API price fetching

Note: Tests require better-sqlite3 native module to be properly built for the Node.js version.

## Usage Example

```javascript
// In renderer process
const api = window.api;

// Check if online
const online = await api.goldPrice.isOnline();

if (online) {
  // Fetch from API
  const result = await api.goldPrice.fetchCurrent();
  if (result.success) {
    console.log('Current price:', result.data.price_per_gram);
  }
} else {
  // Set manual price
  const result = await api.goldPrice.setManual(2450.50);
  if (result.success) {
    console.log('Manual price set:', result.data.price_per_gram);
  }
}

// Get current price
const current = await api.goldPrice.getCurrent();
if (current.success && current.data) {
  console.log('Latest price:', current.data.price_per_gram);
  console.log('Source:', current.data.source);
}

// Get price history
const history = await api.goldPrice.getHistory(5);
if (history.success) {
  history.data.forEach(price => {
    console.log(`${price.created_at}: ${price.price_per_gram} (${price.source})`);
  });
}
```

## Next Steps

1. Integrate with UI components to display current gold price
2. Add UI for manual price entry
3. Show price history in dashboard
4. Replace mock API with production gold price API
5. Add configuration for API keys
6. Implement price update notifications
