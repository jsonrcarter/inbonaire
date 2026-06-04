/**
 * Shared SEO meta-injection utilities.
 * Used by both bot-meta-plugin.ts (Vite dev/build) and serve.mjs (production).
 * Written as plain ESM so it can be imported from TypeScript (via Vite) and
 * from the plain Node.js production server without a compile step.
 *
 * @typedef {{
 *   title: string;
 *   description: string;
 *   ogImage?: string;
 *   ogUrl?: string;
 *   ogType?: string;
 *   canonical?: string;
 * }} MetaOptions
 *
 * @typedef {{
 *   name?: string;
 *   description?: string;
 *   logoUrl?: string;
 *   imageUrl?: string;
 *   imageUrls?: string[];
 *   businessType?: string;
 *   address?: string;
 *   phone?: string;
 *   email?: string;
 *   website?: string;
 *   latitude?: string | number;
 *   longitude?: string | number;
 *   priceRange?: string;
 *   operatingHours?: Record<string, {open: string; close: string; closed: boolean}>;
 *   avgRating?: number;
 *   reviewCount?: number;
 *   ratingCount?: number;
 *   cuisineCategories?: string[];
 * }} BusinessData
 */

/** HTML-encode the five characters that break attribute values or tag content. */
export function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Replace every SEO meta tag in `html` with values from `meta`.
 * Missing fields fall back to inBonaire defaults.
 *
 * @param {string} html
 * @param {MetaOptions} meta
 * @returns {string}
 */
export function injectMeta(html, meta) {
  const {
    title,
    description,
    ogImage = 'https://inbonaire.com/opengraph.jpg',
    ogUrl = 'https://inbonaire.com/',
    ogType = 'website',
    canonical = ogUrl,
  } = meta;

  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/i, `<meta name="description" content="${esc(description)}">`)
    .replace(/<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${esc(title)}">`)
    .replace(/<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${esc(description)}">`)
    .replace(/<meta property="og:image"[^>]*>/i, `<meta property="og:image" content="${esc(ogImage)}">`)
    .replace(/<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${esc(ogUrl)}">`)
    .replace(/<meta property="og:type"[^>]*>/i, `<meta property="og:type" content="${esc(ogType)}">`)
    .replace(/<meta name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${esc(title)}">`)
    .replace(/<meta name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${esc(description)}">`)
    .replace(/<meta name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${esc(ogImage)}">`)
    .replace(/<link rel="canonical"[^>]*>/i, `<link rel="canonical" href="${esc(canonical)}">`);
}

/**
 * Inject a JSON-LD <script> block into the HTML <head>.
 * Appends a new script tag just before </head> so it doesn't disturb the
 * existing Organization JSON-LD baked into index.html.
 *
 * @param {string} html
 * @param {Record<string, unknown>} jsonLd
 * @returns {string}
 */
export function injectJsonLd(html, jsonLd) {
  const script = `  <script type="application/ld+json">\n  ${JSON.stringify(jsonLd, null, 2).replace(/\n/g, '\n  ')}\n  </script>`;
  return html.replace('</head>', `${script}\n</head>`);
}

// ── Schema.org helpers ────────────────────────────────────────────────────────

const SCHEMA_DAY = {
  monday:    'https://schema.org/Monday',
  tuesday:   'https://schema.org/Tuesday',
  wednesday: 'https://schema.org/Wednesday',
  thursday:  'https://schema.org/Thursday',
  friday:    'https://schema.org/Friday',
  saturday:  'https://schema.org/Saturday',
  sunday:    'https://schema.org/Sunday',
};

const PRICE_SYMBOL = {
  LOW:    '$',
  MEDIUM: '$$',
  HIGH:   '$$$',
};

/**
 * Build a LocalBusiness (or Restaurant/Store) JSON-LD object for server-side injection.
 * Mirrors the TypeScript buildBusinessJsonLd function in src/lib/json-ld.ts.
 *
 * @param {BusinessData} biz
 * @param {string} id  Numeric business ID string
 * @returns {Record<string, unknown> | null}
 */
export function buildBusinessJsonLd(biz, id) {
  if (!biz?.name) return null;

  const type =
    biz.businessType === 'RESTAURANT' ? 'Restaurant' :
    biz.businessType === 'SHOP'       ? 'Store' :
                                        'LocalBusiness';

  const url = `https://inbonaire.com/business/${id}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type':    type,
    '@id':      url,
    name:       biz.name,
    url,
  };

  if (biz.description) jsonLd.description = biz.description;

  if (biz.address) {
    jsonLd.address = {
      '@type':         'PostalAddress',
      streetAddress:   biz.address,
      addressLocality: 'Bonaire',
      addressCountry:  'BQ',
    };
  }

  if (biz.phone)   jsonLd.telephone = biz.phone;
  if (biz.email)   jsonLd.email     = biz.email;
  if (biz.website) jsonLd.sameAs    = [biz.website];

  const image = biz.logoUrl || biz.imageUrl;
  if (image) jsonLd.image = image;

  if (biz.latitude != null && biz.longitude != null) {
    const lat = parseFloat(String(biz.latitude));
    const lon = parseFloat(String(biz.longitude));
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      jsonLd.geo = {
        '@type':    'GeoCoordinates',
        latitude:   lat,
        longitude:  lon,
      };
    }
  }

  if (biz.priceRange && PRICE_SYMBOL[biz.priceRange]) {
    jsonLd.priceRange = PRICE_SYMBOL[biz.priceRange];
  }

  if (biz.operatingHours && typeof biz.operatingHours === 'object') {
    const specs = [];
    for (const [day, slot] of Object.entries(biz.operatingHours)) {
      const schemaDay = SCHEMA_DAY[day.toLowerCase()];
      if (!schemaDay || slot.closed) continue;
      if (!/^\d{1,2}:\d{2}$/.test(slot.open) || !/^\d{1,2}:\d{2}$/.test(slot.close)) continue;
      specs.push({
        '@type':    'OpeningHoursSpecification',
        dayOfWeek:  schemaDay,
        opens:      slot.open,
        closes:     slot.close,
      });
    }
    if (specs.length > 0) jsonLd.openingHoursSpecification = specs;
  }

  const count = biz.reviewCount ?? biz.ratingCount ?? null;
  if (
    typeof biz.avgRating === 'number' &&
    biz.avgRating > 0 &&
    typeof count === 'number' &&
    count > 0
  ) {
    jsonLd.aggregateRating = {
      '@type':      'AggregateRating',
      ratingValue:  Math.round(biz.avgRating * 10) / 10,
      bestRating:   5,
      worstRating:  1,
      reviewCount:  count,
    };
  }

  if (type === 'Restaurant' && Array.isArray(biz.cuisineCategories) && biz.cuisineCategories.length > 0) {
    jsonLd.servesCuisine = biz.cuisineCategories;
  }

  return jsonLd;
}

/**
 * Build a MetaOptions object from live business data (for OG/Twitter tags).
 * Returns null if the business record lacks a name.
 *
 * @param {BusinessData} biz
 * @param {string} id  Numeric business ID string
 * @returns {MetaOptions | null}
 */
export function buildBusinessMeta(biz, id) {
  if (!biz?.name) return null;

  const typeLabel =
    biz.businessType === 'RESTAURANT' ? 'Restaurant'
    : biz.businessType === 'SHOP' ? 'Shop'
    : biz.businessType === 'SERVICE' ? 'Service'
    : 'Business';

  const ogUrl = `https://inbonaire.com/business/${id}`;

  return {
    title: `${biz.name} — ${typeLabel} in Bonaire | inBonaire`,
    description: biz.description
      ? `${biz.description.slice(0, 140)} — ${biz.name} on inBonaire.`
      : `${biz.name} is a local ${typeLabel.toLowerCase()} in Bonaire. Find info, hours, and more on inBonaire.`,
    ogImage: biz.logoUrl || biz.imageUrl || undefined,
    ogUrl,
    ogType: 'business.business',
    canonical: ogUrl,
  };
}

/** Fetch a business record from the running API. Returns null on any error. */
export async function fetchBusiness(apiPort, id) {
  try {
    const res = await fetch(`http://127.0.0.1:${apiPort}/api/businesses/${id}`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Bot User-Agent pattern — covers major social/crawler UAs. */
export const BOT_UA_RE =
  /facebookexternalhit|facebot|whatsapp|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|googlebot|bingbot|applebot|pinterestbot|yandexbot|metainspector|w3c_validator|scraper/i;

/**
 * Static Schema.org CollectionPage JSON-LD for each category listing page.
 * Injected at build time (closeBundle) into the pre-rendered HTML files.
 */
export const LISTING_JSON_LD = {
  '/food': {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Restaurants & Food in Bonaire',
    description: 'Order food from local restaurants, food trucks, and cafés in Bonaire. Browse menus, discover local cuisine, and get delivery or takeout.',
    url: 'https://inbonaire.com/food',
    isPartOf: { '@type': 'WebSite', url: 'https://inbonaire.com' },
  },
  '/shopping': {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Local Shops & Shopping in Bonaire',
    description: 'Shop local stores and boutiques in Bonaire. Find clothing, souvenirs, groceries, electronics, home goods, and more from island businesses.',
    url: 'https://inbonaire.com/shopping',
    isPartOf: { '@type': 'WebSite', url: 'https://inbonaire.com' },
  },
  '/services': {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Services in Bonaire — Professionals & Providers',
    description: 'Find local services in Bonaire: beauty, wellness, fitness, home repair, healthcare, professional services, and more from trusted island providers.',
    url: 'https://inbonaire.com/services',
    isPartOf: { '@type': 'WebSite', url: 'https://inbonaire.com' },
  },
  '/events': {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Events & Things To Do in Bonaire',
    description: 'Discover upcoming events, activities, happy hours, and challenges in Bonaire. Join local experiences, community events, and island entertainment.',
    url: 'https://inbonaire.com/events',
    isPartOf: { '@type': 'WebSite', url: 'https://inbonaire.com' },
  },
  '/search': {
    '@context': 'https://schema.org',
    '@type': 'SearchResultsPage',
    name: 'Search — Businesses, Food & Events in Bonaire',
    description: 'Search across all local businesses, restaurants, shops, services, and events in Bonaire. Find exactly what you need on the island.',
    url: 'https://inbonaire.com/search',
    isPartOf: { '@type': 'WebSite', url: 'https://inbonaire.com' },
  },
};
