# 🏠 Apartment Hunter

A full-stack web app for tracking, comparing, and scoring apartments — runs entirely on your local machine.

## Features

- **URL Scraping** — Paste a listing URL (Apartments.com, Zillow, Craigslist, Realtor.com, etc.) and auto-fill details
- **Manual Entry** — Full-featured form to add apartments by hand
- **Fee Tracker** — Track every monthly cost: rent, parking, trash, pet fees, internet, electricity, gas, water, sewer, renter's insurance, storage, laundry, and more
- **Commute Calculator** — Enter apartment address + work address + departure time → get drive, transit, walk, and bike times
  - Uses **Google Maps API** with live traffic (if you provide a key)
  - Falls back to free **OpenStreetMap / OSRM** (no key needed)
- **Evaluation Matrix** — Weighted scoring system (1–10 scale) with configurable criteria
  - Total monthly cost, commute time, sqft per dollar, amenities, personal rating
- **Side-by-Side Comparison** — Compare 2–4 apartments with green highlighting for best values per row
- **Dashboard** — Overview stats, top picks, score rankings
- **Responsive** — Works on desktop and mobile

## Quick Start

### Prerequisites
- Node.js v18 or newer

### Installation

```bash
# Clone and enter the project
cd Apartment-Hunter

# Install all dependencies (root + backend + frontend)
npm run install:all

# Start both servers
npm run dev
```

Open **http://localhost:5173** in your browser.

> The backend API runs on **port 3001**. The frontend runs on **port 5173**.

## Optional: Google Maps API Key

For accurate commute estimates with live traffic data:

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Enable the **Distance Matrix API**
3. Create an API key
4. Open the app → **Settings** → paste your key

Without a key, the free OSRM routing engine is used automatically (driving time only, no live traffic).

## Data Storage

All data is stored locally in `backend/data/apartments.db` (SQLite). Nothing is sent to any external server.

## Project Structure

```
Apartment-Hunter/
├── backend/          # Node.js + Express API (port 3001)
│   ├── src/
│   │   ├── db/       # SQLite schema and connection
│   │   ├── routes/   # apartments, scraper, commute, settings
│   │   └── services/ # scraping logic, commute calculation
│   └── .env.example  # copy to .env and add your Google Maps key
└── frontend/         # React + Vite + Tailwind CSS (port 5173)
    └── src/
        ├── pages/    # Dashboard, List, AddEdit, Detail, Compare, Settings
        ├── components/
        └── utils/    # scoring calculations, formatters
```

## Scoring Algorithm

Each apartment is scored 1–10 by normalizing each criterion across all apartments:

| Criterion | Direction | Default Weight |
|---|---|---|
| Total monthly cost | Lower = better | 40% |
| Commute time | Shorter = better | 30% |
| Sqft per dollar | Higher = better | 10% |
| Amenities count | More = better | 10% |
| Personal rating | Your score | 10% |

Weights are fully configurable in **Settings**. Change them and the apartment list re-ranks instantly.
