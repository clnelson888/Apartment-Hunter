PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS apartments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  -- Identity
  nickname TEXT NOT NULL DEFAULT '',
  address TEXT DEFAULT '',
  unit_number TEXT DEFAULT '',
  floor INTEGER,
  source_url TEXT DEFAULT '',
  status TEXT DEFAULT 'considering', -- considering | visited | applied | rejected

  -- Size
  bedrooms REAL,
  bathrooms REAL,
  sqft INTEGER,

  -- Availability
  available_date TEXT,
  lease_term_months INTEGER,

  -- Financial (one-time)
  application_fee REAL DEFAULT 0,
  deposit REAL DEFAULT 0,
  deposit_refundable INTEGER DEFAULT 1,

  -- Financial (monthly base)
  base_rent REAL NOT NULL DEFAULT 0,

  -- Monthly extra fees
  -- NULL = fee not applicable (landlord covers it or doesn't exist)
  -- 0    = included in base rent
  -- > 0  = actual monthly charge
  fee_parking REAL DEFAULT 0,
  fee_trash REAL DEFAULT 0,
  fee_pet REAL DEFAULT 0,
  fee_internet REAL DEFAULT 0,
  fee_electricity REAL DEFAULT 0,
  fee_gas REAL DEFAULT 0,
  fee_water REAL DEFAULT 0,
  fee_sewer REAL DEFAULT 0,
  fee_renter_insurance REAL DEFAULT 0,
  fee_storage REAL DEFAULT 0,
  fee_amenity REAL DEFAULT 0,
  fee_laundry REAL DEFAULT 0,
  fee_other REAL DEFAULT 0,
  fee_other_description TEXT DEFAULT '',

  -- Parking details
  parking_type TEXT DEFAULT '',   -- street | surface | covered | garage | assigned
  parking_spots INTEGER DEFAULT 0,

  -- Pet policy
  pet_friendly INTEGER DEFAULT 0,
  pet_deposit REAL DEFAULT 0,
  pet_restrictions TEXT DEFAULT '',

  -- Amenities
  has_gym INTEGER DEFAULT 0,
  has_pool INTEGER DEFAULT 0,
  has_in_unit_laundry INTEGER DEFAULT 0,
  has_laundry_in_building INTEGER DEFAULT 0,
  has_dishwasher INTEGER DEFAULT 0,
  has_ac INTEGER DEFAULT 0,
  has_heat INTEGER DEFAULT 0,
  has_balcony INTEGER DEFAULT 0,
  has_yard INTEGER DEFAULT 0,
  has_storage INTEGER DEFAULT 0,
  has_ev_charging INTEGER DEFAULT 0,
  has_concierge INTEGER DEFAULT 0,
  furnished INTEGER DEFAULT 0,
  smoking_allowed INTEGER DEFAULT 0,

  -- Commute
  commute_work_address TEXT DEFAULT '',
  commute_departure_time TEXT DEFAULT '08:00',
  commute_drive_minutes INTEGER,
  commute_transit_minutes INTEGER,
  commute_walk_minutes INTEGER,
  commute_bike_minutes INTEGER,
  commute_source TEXT DEFAULT '',        -- 'google' | 'osrm'
  commute_last_calculated TEXT,

  -- Evaluation
  personal_rating INTEGER,              -- 1–10
  pros TEXT DEFAULT '',
  cons TEXT DEFAULT '',
  notes TEXT DEFAULT '',

  -- Media
  images TEXT DEFAULT '[]',             -- JSON array of image URLs

  -- Location (geocoded from address)
  latitude  REAL,
  longitude REAL,

  -- Timestamps
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS floor_plans (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  apartment_id   INTEGER NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
  name           TEXT NOT NULL DEFAULT '',
  bedrooms       REAL,
  bathrooms      REAL,
  sqft           INTEGER,
  base_rent      REAL NOT NULL DEFAULT 0,
  available_date TEXT,
  notes          TEXT DEFAULT '',
  sort_order     INTEGER DEFAULT 0,
  created_at     TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_floor_plans_apartment_id
  ON floor_plans(apartment_id);

CREATE TABLE IF NOT EXISTS complexes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL DEFAULT '',
  address     TEXT DEFAULT '',
  website     TEXT DEFAULT '',
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS common_locations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL DEFAULT '',
  address    TEXT NOT NULL DEFAULT '',
  category   TEXT DEFAULT '',   -- 'grocery' | 'gym' | 'work' | 'shopping' | 'other'
  latitude   REAL,
  longitude  REAL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS common_location_commutes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  apartment_id  INTEGER NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
  location_id   INTEGER NOT NULL REFERENCES common_locations(id) ON DELETE CASCADE,
  drive_minutes INTEGER,
  walk_minutes  INTEGER,
  bike_minutes  INTEGER,
  source        TEXT DEFAULT '',
  calculated_at TEXT DEFAULT (datetime('now')),
  UNIQUE(apartment_id, location_id)
);

CREATE INDEX IF NOT EXISTS idx_loc_commutes_apt ON common_location_commutes(apartment_id);
CREATE INDEX IF NOT EXISTS idx_loc_commutes_loc ON common_location_commutes(location_id);

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('google_maps_api_key',   ''),
  ('rentcast_api_key',      ''),
  ('default_work_address',  ''),
  ('default_departure_time','08:00'),
  ('weight_total_cost',     '40'),
  ('weight_commute',        '30'),
  ('weight_sqft_per_dollar','10'),
  ('weight_amenities',      '10'),
  ('weight_personal_rating','10');
