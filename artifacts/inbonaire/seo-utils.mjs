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
 *   businessType?: string;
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
 * Build a MetaOptions object from live business data.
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
