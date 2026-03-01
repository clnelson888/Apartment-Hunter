const axios = require('axios');
const cheerio = require('cheerio');

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

// ─── Browser singleton ────────────────────────────────────────────────────────

let _browser = null;

async function getBrowser() {
  if (_browser && _browser.isConnected()) return _browser;
  const { chromium } = require('playwright');
  _browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });
  return _browser;
}

async function fetchWithPlaywright(url) {
  const browser = await getBrowser();
  const context = await browser.newContext({
    userAgent: USER_AGENT,
    extraHTTPHeaders: {
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    },
    viewport: { width: 1366, height: 768 },
  });
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    // Brief pause for any JS-driven content to settle
    await page.waitForTimeout(1800);
    return await page.content();
  } finally {
    await context.close();
  }
}

async function fetchWithAxios(url) {
  const resp = await axios.get(url, {
    headers: {
      'User-Agent': USER_AGENT,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.5',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
      'Upgrade-Insecure-Requests': '1',
    },
    timeout: 15000,
    maxRedirects: 5,
  });
  return resp.data;
}

async function fetchHtml(url) {
  try {
    return await fetchWithPlaywright(url);
  } catch (pwErr) {
    // Playwright not installed or browser binary missing — fall back to axios
    const isMissing =
      pwErr.code === 'MODULE_NOT_FOUND' ||
      (pwErr.message && pwErr.message.includes('Executable'));
    if (isMissing) {
      console.warn('[scraper] Playwright unavailable, falling back to axios. Run: npm run setup:browsers');
      return fetchWithAxios(url);
    }
    throw pwErr;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parsePrice(text) {
  if (!text) return null;
  const m = String(text).replace(/,/g, '').match(/\$?([\d]+(?:\.\d{2})?)/);
  return m ? parseFloat(m[1]) : null;
}

function parseBeds(text) {
  if (!text) return null;
  const m = String(text).match(/(\d+(?:\.\d)?)\s*(?:bed(?:room)?s?|bd|BR)/i);
  if (m) return parseFloat(m[1]);
  if (/studio/i.test(text)) return 0;
  return null;
}

function parseBaths(text) {
  if (!text) return null;
  const m = String(text).match(/(\d+(?:\.\d)?)\s*(?:bath(?:room)?s?|ba)/i);
  return m ? parseFloat(m[1]) : null;
}

function parseSqft(text) {
  if (!text) return null;
  const m = String(text).replace(/,/g, '').match(/([\d]+)\s*(?:sq\.?\s*ft\.?|sqft|square\s*feet)/i);
  return m ? parseInt(m[1], 10) : null;
}

function cleanText(text) {
  return text ? String(text).replace(/\s+/g, ' ').trim() : '';
}

// ─── JSON-LD Extraction ───────────────────────────────────────────────────────

function extractJsonLd($) {
  const result = {};
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const raw = $(el).html();
      const data = JSON.parse(raw);
      const items = Array.isArray(data) ? data : [data];
      items.forEach((item) => {
        const type = item['@type'] || '';
        if (/Apartment|RealEstateListing|Place|Residence/i.test(type)) {
          if (item.name) result.nickname = cleanText(item.name);
          if (item.address) {
            const addr = item.address;
            result.address = cleanText(
              typeof addr === 'string'
                ? addr
                : [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode]
                    .filter(Boolean)
                    .join(', ')
            );
          }
          if (item.floorSize?.value) result.sqft = parseInt(item.floorSize.value, 10);
          if (item.numberOfRooms) result.bedrooms = parseFloat(item.numberOfRooms);
          if (item.numberOfBathroomsTotal) result.bathrooms = parseFloat(item.numberOfBathroomsTotal);
          if (item.offers?.price) result.base_rent = parseFloat(item.offers.price);
          if (item.price) result.base_rent = parsePrice(item.price);
          if (item.leaseLength) result.lease_term_months = parseLeaseMonths(item.leaseLength);
          if (item.petsAllowed !== undefined) result.pet_friendly = item.petsAllowed ? 1 : 0;
        }
      });
    } catch (_) {}
  });
  return result;
}

function parseLeaseMonths(val) {
  if (!val) return null;
  const m = String(val).match(/(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

// ─── OpenGraph Extraction ─────────────────────────────────────────────────────

function extractOpenGraph($) {
  const result = {};
  const get = (prop) => $(`meta[property="${prop}"]`).attr('content') || $(`meta[name="${prop}"]`).attr('content');

  const title = get('og:title') || get('twitter:title');
  if (title) result.nickname = cleanText(title);

  const desc = get('og:description') || get('twitter:description');
  if (desc) {
    const price = parsePrice(desc);
    if (price) result.base_rent = price;
    const beds = parseBeds(desc);
    if (beds !== null) result.bedrooms = beds;
    const baths = parseBaths(desc);
    if (baths !== null) result.bathrooms = baths;
    const sqft = parseSqft(desc);
    if (sqft) result.sqft = sqft;
  }

  return result;
}

// ─── Site-Specific Selectors ──────────────────────────────────────────────────

function extractApartmentsDotCom($) {
  const result = {};
  try {
    result.nickname = cleanText($('.propertyName').first().text()) || null;
    result.address = cleanText($('.propertyAddress').first().text()) || null;

    const priceText = $('.rentRollUp .rentLabel').first().text()
      || $('.pricingColumn .monthlyRent').first().text()
      || $('[data-testid="price-range"]').first().text();
    result.base_rent = parsePrice(priceText);

    const detailText = $('.pricingColumn .detailsTextWrapper').first().text()
      || $('.unitContainer').first().text();
    result.bedrooms = parseBeds(detailText);
    result.bathrooms = parseBaths(detailText);
    result.sqft = parseSqft(detailText);

    // Try embedded JSON
    $('script').each((_, el) => {
      const content = $(el).html() || '';
      if (content.includes('"rentRange"') || content.includes('"unitRent"')) {
        try {
          const m = content.match(/\{[^{}]*"rentRange"[^{}]*\}/);
          if (m) {
            const d = JSON.parse(m[0]);
            if (d.min) result.base_rent = result.base_rent || parseFloat(d.min);
          }
        } catch (_) {}
      }
    });
  } catch (_) {}
  return result;
}

function extractZillow($) {
  const result = {};
  try {
    // Zillow embeds __NEXT_DATA__ for SSR
    $('script#__NEXT_DATA__').each((_, el) => {
      try {
        const data = JSON.parse($(el).html());
        const props = data?.props?.pageProps;
        if (props) {
          const listing = props.listingData || props.listing || props.initialData?.listing;
          if (listing) {
            result.base_rent = listing.price || listing.zestimate || null;
            result.bedrooms = listing.bedrooms ?? null;
            result.bathrooms = listing.bathrooms ?? null;
            result.sqft = listing.livingArea ?? null;
            result.address = listing.address
              ? [listing.address.streetAddress, listing.address.city, listing.address.state, listing.address.zipcode]
                  .filter(Boolean)
                  .join(', ')
              : null;
          }
        }
      } catch (_) {}
    });

    // Fallback selectors
    const priceText = $('[data-testid="price"]').first().text()
      || $('span[class*="Price"]').first().text();
    result.base_rent = result.base_rent || parsePrice(priceText);

    const factsText = $('[data-testid="bed-bath-item"]').map((_, el) => $(el).text()).get().join(' ');
    result.bedrooms = result.bedrooms ?? parseBeds(factsText);
    result.bathrooms = result.bathrooms ?? parseBaths(factsText);

    const sqftText = $('[data-testid="home-facts-summary"]').text()
      || $('[class*="sqft"]').first().text();
    result.sqft = result.sqft ?? parseSqft(sqftText);

    result.nickname = result.nickname || cleanText($('h1').first().text()) || null;
    result.address = result.address || cleanText($('[data-testid="home-details-summary"] h1').first().text()) || null;
  } catch (_) {}
  return result;
}

function extractCraigslist($) {
  const result = {};
  try {
    result.nickname = cleanText($('#titletextonly').text()) || cleanText($('.postingtitletext').text());
    result.base_rent = parsePrice($('.price').first().text());

    const attrText = $('.attrgroup').text();
    result.bedrooms = parseBeds(attrText);
    result.bathrooms = parseBaths(attrText);
    result.sqft = parseSqft(attrText);

    const mapAddress = $('.mapaddress').text() || $('[data-latitude]').attr('data-address');
    if (mapAddress) result.address = cleanText(mapAddress);

    const body = $('#postingbody').text();
    if (/pet|dog|cat/i.test(body)) result.pet_friendly = 1;
    if (/no\s+pet/i.test(body)) result.pet_friendly = 0;
    if (/laundry\s+in\s+unit|washer.*dryer/i.test(body)) result.has_in_unit_laundry = 1;
    if (/dishwasher/i.test(body)) result.has_dishwasher = 1;
    if (/gym|fitness/i.test(body)) result.has_gym = 1;
    if (/pool/i.test(body)) result.has_pool = 1;
    if (/parking/i.test(body)) result.has_parking = 1;
  } catch (_) {}
  return result;
}

function extractRealtor($) {
  const result = {};
  try {
    const priceText = $('[data-testid="property-price"]').first().text()
      || $('[class*="Price__Component"]').first().text();
    result.base_rent = parsePrice(priceText);

    const addressText = $('[data-testid="property-address"]').first().text()
      || $('[class*="Address"]').first().text();
    result.address = cleanText(addressText) || null;

    const bedsText = $('[data-testid="property-meta-beds"]').first().text()
      || $('[aria-label*="bed"]').first().text();
    result.bedrooms = parseBeds(bedsText);

    const bathsText = $('[data-testid="property-meta-baths"]').first().text()
      || $('[aria-label*="bath"]').first().text();
    result.bathrooms = parseBaths(bathsText);

    const sqftText = $('[data-testid="property-meta-sqft"]').first().text();
    result.sqft = parseSqft(sqftText);
    result.nickname = cleanText($('h1').first().text()) || null;
  } catch (_) {}
  return result;
}

function extractTrulia($) {
  const result = {};
  try {
    // Trulia uses Next.js
    $('script#__NEXT_DATA__').each((_, el) => {
      try {
        const data = JSON.parse($(el).html());
        const home = data?.props?.pageProps?.trackingData;
        if (home) {
          result.base_rent = parseFloat(home.listPrice) || null;
          result.bedrooms = parseFloat(home.bedrooms) || null;
          result.bathrooms = parseFloat(home.bathrooms) || null;
          result.sqft = parseInt(home.squareFeet, 10) || null;
        }
      } catch (_) {}
    });
    result.nickname = cleanText($('h1').first().text()) || null;
    result.address = cleanText($('[data-testid="home-details-address"]').first().text()) || null;
  } catch (_) {}
  return result;
}

// ─── Regex Fallback ───────────────────────────────────────────────────────────

function extractWithRegex(bodyText) {
  const result = {};

  // Price: $1,500/mo or $1500 per month or just $1,500
  const pricePatterns = [
    /\$([\d,]+)\s*(?:\/\s*mo(?:nth)?|per\s*month)/i,
    /(?:rent|price|cost)[:\s]+\$([\d,]+)/i,
    /\$([\d,]+)(?:\.\d{2})?\s*(?:month|mo)/i,
  ];
  for (const pat of pricePatterns) {
    const m = bodyText.match(pat);
    if (m) {
      result.base_rent = parseFloat(m[1].replace(/,/g, ''));
      break;
    }
  }

  // Beds
  const bedsM = bodyText.match(/(\d+)\s*(?:bed(?:room)?s?|bd|BR)\b/i);
  if (bedsM) result.bedrooms = parseInt(bedsM[1], 10);
  if (/\bstudio\b/i.test(bodyText) && !bedsM) result.bedrooms = 0;

  // Baths
  const bathsM = bodyText.match(/(\d+(?:\.\d)?)\s*(?:bath(?:room)?s?|ba)\b/i);
  if (bathsM) result.bathrooms = parseFloat(bathsM[1]);

  // Sqft
  const sqftM = bodyText.replace(/,/g, '').match(/([\d]{3,5})\s*(?:sq\.?\s*ft\.?|sqft|square\s*feet)/i);
  if (sqftM) result.sqft = parseInt(sqftM[1], 10);

  // Deposit
  const depositM = bodyText.match(/deposit[:\s]+\$([\d,]+)/i);
  if (depositM) result.deposit = parseFloat(depositM[1].replace(/,/g, ''));

  // Lease
  const leaseM = bodyText.match(/(\d{6,12}|(?:6|12|18|24))\s*(?:-\s*)?month\s*(?:lease|term)/i);
  if (leaseM) result.lease_term_months = parseInt(leaseM[1], 10);

  // Amenity keywords
  if (/\b(?:in[\s-]unit\s+laundry|washer\s*[&\/and]*\s*dryer\s*included)\b/i.test(bodyText)) result.has_in_unit_laundry = 1;
  if (/\blaundry\s+(?:on[\s-]site|in[\s-]building|room)\b/i.test(bodyText)) result.has_laundry_in_building = 1;
  if (/\bdishwasher\b/i.test(bodyText)) result.has_dishwasher = 1;
  if (/\b(?:fitness\s+center|gym|workout\s+room)\b/i.test(bodyText)) result.has_gym = 1;
  if (/\b(?:swimming\s+pool|pool)\b/i.test(bodyText)) result.has_pool = 1;
  if (/\bbalcon(?:y|ies)\b/i.test(bodyText)) result.has_balcony = 1;
  if (/\b(?:storage\s+unit|storage\s+room|extra\s+storage)\b/i.test(bodyText)) result.has_storage = 1;
  if (/\b(?:parking\s+(?:included|available|garage)|covered\s+parking|garage\s+parking)\b/i.test(bodyText)) { result.has_parking = 1; }
  if (/\bair\s+condition(?:ing|er)?\b|\bA\/C\b|\bcentral\s+(?:air|cooling)\b/i.test(bodyText)) result.has_ac = 1;
  if (/\bEV\s+charge|electric\s+vehicle\s+charg/i.test(bodyText)) result.has_ev_charging = 1;
  if (/\bno\s+pets?\b|\bpets?\s+not\s+allowed\b/i.test(bodyText)) result.pet_friendly = 0;
  else if (/\bpet(?:s|\s*friendly|\s*ok|\s*welcome)?\b/i.test(bodyText)) result.pet_friendly = 1;

  // Utilities included keywords
  if (/\bwater\s+(?:&\s+trash\s+)?included\b|\btrash\s+included\b/i.test(bodyText)) result.fee_trash = 0;
  if (/\binternet\s+included\b|\bwifi\s+included\b/i.test(bodyText)) result.fee_internet = 0;

  return result;
}

// ─── Main scrape function ─────────────────────────────────────────────────────

async function scrapeApartment(url) {
  let html;
  try {
    html = await fetchHtml(url);
  } catch (err) {
    throw new Error(`Failed to fetch URL: ${err.message}`);
  }

  const $ = cheerio.load(html);
  const domain = new URL(url).hostname.replace(/^www\./, '');
  const bodyText = $('body').text();

  // Layer 1: JSON-LD
  const fromJsonLd = extractJsonLd($);

  // Layer 2: OpenGraph
  const fromOg = extractOpenGraph($);

  // Layer 3: Site-specific
  let fromSite = {};
  if (domain.includes('apartments.com')) fromSite = extractApartmentsDotCom($);
  else if (domain.includes('zillow.com')) fromSite = extractZillow($);
  else if (domain.includes('craigslist.org')) fromSite = extractCraigslist($);
  else if (domain.includes('realtor.com')) fromSite = extractRealtor($);
  else if (domain.includes('trulia.com')) fromSite = extractTrulia($);

  // Layer 4: Regex fallback
  const fromRegex = extractWithRegex(bodyText);

  // Merge: later layers fill in gaps, JSON-LD has highest priority
  const merged = {
    source_url: url,
    ...fromRegex,
    ...fromSite,
    ...fromOg,
    ...fromJsonLd,
  };

  // Clean up nulls
  Object.keys(merged).forEach((k) => {
    if (merged[k] === null || merged[k] === undefined || merged[k] === '') {
      delete merged[k];
    }
  });

  return merged;
}

module.exports = { scrapeApartment };
