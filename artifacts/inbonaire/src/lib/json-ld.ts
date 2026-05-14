/**
 * Builds Schema.org JSON-LD structured data for inBonaire business pages.
 *
 * Google uses this to show rich results: star ratings, opening hours,
 * price range, phone number, and more in Search and Maps.
 *
 * Spec references:
 *   https://schema.org/LocalBusiness
 *   https://schema.org/Restaurant
 *   https://developers.google.com/search/docs/appearance/structured-data/local-business
 */

/** Operating hours stored in the DB as JSON — keyed by lowercase day name. */
export interface OperatingHoursDay {
  open: string;    // "09:00"
  close: string;   // "17:00"
  closed: boolean;
}

export type OperatingHoursMap = Record<string, OperatingHoursDay>;

/** Subset of fields from the business API response used for JSON-LD. */
export interface BusinessJsonLdInput {
  id: number | string;
  name: string;
  description?: string | null;
  address?: string | null;
  phone?: string | null;
  website?: string | null;
  email?: string | null;
  logoUrl?: string | null;
  imageUrl?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  priceRange?: 'LOW' | 'MEDIUM' | 'HIGH' | null;
  businessType?: string | null;
  operatingHours?: OperatingHoursMap | null;
  avgRating?: number | null;
  reviewCount?: number | null;
  ratingCount?: number | null;
  cuisineCategories?: string[] | null;
}

// ── Internal constants ────────────────────────────────────────────────────────

const SCHEMA_DAY: Record<string, string> = {
  monday:    'https://schema.org/Monday',
  tuesday:   'https://schema.org/Tuesday',
  wednesday: 'https://schema.org/Wednesday',
  thursday:  'https://schema.org/Thursday',
  friday:    'https://schema.org/Friday',
  saturday:  'https://schema.org/Saturday',
  sunday:    'https://schema.org/Sunday',
};

const PRICE_SYMBOL: Record<string, string> = {
  LOW:    '$',
  MEDIUM: '$$',
  HIGH:   '$$$',
};

/**
 * Map businessType → Schema.org @type.
 * Restaurant is a proper Schema.org subtype; use Store for shops and
 * LocalBusiness for service-oriented businesses.
 */
function schemaType(businessType: string | null | undefined): string {
  switch (businessType) {
    case 'RESTAURANT': return 'Restaurant';
    case 'SHOP':       return 'Store';
    default:           return 'LocalBusiness';
  }
}

/**
 * Convert the stored operatingHours JSON to Schema.org
 * `openingHoursSpecification` array.
 *
 * Input format:  { monday: { open: "09:00", close: "17:00", closed: false }, … }
 * Output format: [{ @type, dayOfWeek, opens, closes }, …]  (closed days omitted)
 */
function buildOpeningHoursSpecification(
  hours: OperatingHoursMap,
): Record<string, unknown>[] {
  const specs: Record<string, unknown>[] = [];

  for (const [day, slot] of Object.entries(hours)) {
    const schemaDay = SCHEMA_DAY[day.toLowerCase()];
    if (!schemaDay || slot.closed) continue;

    // Validate basic time format (HH:MM) before including
    if (!/^\d{1,2}:\d{2}$/.test(slot.open) || !/^\d{1,2}:\d{2}$/.test(slot.close)) {
      continue;
    }

    specs.push({
      '@type':      'OpeningHoursSpecification',
      dayOfWeek:    schemaDay,
      opens:        slot.open,
      closes:       slot.close,
    });
  }

  return specs;
}

/** Build a full LocalBusiness (or Restaurant) JSON-LD object. */
export function buildBusinessJsonLd(
  biz: BusinessJsonLdInput,
): Record<string, unknown> {
  const type = schemaType(biz.businessType);
  const count = biz.reviewCount ?? biz.ratingCount ?? null;

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type':    type,
    '@id':      `https://inbonaire.com/business/${biz.id}`,
    name:       biz.name,
    url:        `https://inbonaire.com/business/${biz.id}`,
  };

  if (biz.description) {
    jsonLd.description = biz.description;
  }

  // Address — always Bonaire (BQ = ISO 3166-1 for Bonaire)
  if (biz.address) {
    jsonLd.address = {
      '@type':         'PostalAddress',
      streetAddress:   biz.address,
      addressLocality: 'Bonaire',
      addressCountry:  'BQ',
    };
  }

  if (biz.phone) {
    jsonLd.telephone = biz.phone;
  }

  if (biz.email) {
    jsonLd.email = biz.email;
  }

  // sameAs: array of external identity URLs (business's own site, social profiles, etc.)
  // Use an array per Schema.org convention; keeps the door open for social media URLs later.
  if (biz.website) {
    jsonLd.sameAs = [biz.website];
  }

  // Images
  const image = biz.logoUrl || biz.imageUrl;
  if (image) {
    jsonLd.image = image;
  }

  // Geo-coordinates
  if (biz.latitude && biz.longitude) {
    const lat = parseFloat(biz.latitude);
    const lon = parseFloat(biz.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      jsonLd.geo = {
        '@type':    'GeoCoordinates',
        latitude:   lat,
        longitude:  lon,
      };
    }
  }

  // Price range
  if (biz.priceRange && PRICE_SYMBOL[biz.priceRange]) {
    jsonLd.priceRange = PRICE_SYMBOL[biz.priceRange];
  }

  // Opening hours
  if (biz.operatingHours && typeof biz.operatingHours === 'object') {
    const specs = buildOpeningHoursSpecification(biz.operatingHours as OperatingHoursMap);
    if (specs.length > 0) {
      jsonLd.openingHoursSpecification = specs;
    }
  }

  // Aggregate rating — only include when we have both a score AND a count,
  // as Google requires reviewCount (or ratingCount) to be present.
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

  // Restaurant-specific: cuisine
  if (type === 'Restaurant' && biz.cuisineCategories && biz.cuisineCategories.length > 0) {
    jsonLd.servesCuisine = biz.cuisineCategories;
  }

  return jsonLd;
}
