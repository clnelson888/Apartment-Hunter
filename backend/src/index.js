require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const apartmentsRouter = require('./routes/apartments');
const scraperRouter = require('./routes/scraper');
const commuteRouter = require('./routes/commute');
const settingsRouter = require('./routes/settings');
const searchRouter = require('./routes/search');
const complexesRouter = require('./routes/complexes');
const geocodeRouter = require('./routes/geocode');
const commonLocationsRouter = require('./routes/common-locations');

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Uploads directory ────────────────────────────────────────────────────────

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ─── Multer (shared instance used by apartments route) ────────────────────────

const upload = multer({
  dest: UPLOADS_DIR,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
});
app.locals.upload = upload;

// ─── Middleware ───────────────────────────────────────────────────────────────

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:4173',
    'http://localhost:3000',
  ],
  credentials: true,
}));
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));

// Serve uploaded images as static files
app.use('/uploads', express.static(UPLOADS_DIR));

// ─── Routes ───────────────────────────────────────────────────────────────────

app.use('/api/apartments', apartmentsRouter);
app.use('/api/scrape', scraperRouter);
app.use('/api/commute', commuteRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/search', searchRouter);
app.use('/api/complexes', complexesRouter);
app.use('/api/geocode', geocodeRouter);
app.use('/api/common-locations', commonLocationsRouter);

app.get('/api/health', (_, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// ─── Error handler ────────────────────────────────────────────────────────────

app.use((err, req, res, _next) => {
  console.error('[ERROR]', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n🏠 Apartment Hunter API running on http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/api/health\n`);
});
