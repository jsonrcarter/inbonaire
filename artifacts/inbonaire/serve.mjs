/**
 * Thin production server for the inBonaire frontend.
 *
 * Serves the Vite-built SPA from dist/public/ and detects social crawlers.
 * For bot requests to /business/:id it fetches live data from the API server,
 * injects OG/Twitter meta tags into index.html, and returns the enriched HTML.
 * Regular browsers always receive the SPA shell (index.html) — no SSR.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = Number(process.env.PORT ?? 20427);
const API_PORT = Number(process.env.API_PORT ?? 8080);
const DIST = path.join(__dirname, 'dist', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.eot': 'application/vnd.ms-fontobject',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

const BOT_UA_RE =
  /facebookexternalhit|facebot|whatsapp|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|googlebot|bingbot|applebot|pinterestbot|yandexbot|metainspector|w3c_validator|scraper/i;

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function injectMeta(html, meta) {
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
    .replace(
      /<meta name="description"[^>]*>/i,
      `<meta name="description" content="${esc(description)}">`,
    )
    .replace(
      /<meta property="og:title"[^>]*>/i,
      `<meta property="og:title" content="${esc(title)}">`,
    )
    .replace(
      /<meta property="og:description"[^>]*>/i,
      `<meta property="og:description" content="${esc(description)}">`,
    )
    .replace(
      /<meta property="og:image"[^>]*>/i,
      `<meta property="og:image" content="${esc(ogImage)}">`,
    )
    .replace(
      /<meta property="og:url"[^>]*>/i,
      `<meta property="og:url" content="${esc(ogUrl)}">`,
    )
    .replace(
      /<meta property="og:type"[^>]*>/i,
      `<meta property="og:type" content="${esc(ogType)}">`,
    )
    .replace(
      /<meta name="twitter:title"[^>]*>/i,
      `<meta name="twitter:title" content="${esc(title)}">`,
    )
    .replace(
      /<meta name="twitter:description"[^>]*>/i,
      `<meta name="twitter:description" content="${esc(description)}">`,
    )
    .replace(
      /<meta name="twitter:image"[^>]*>/i,
      `<meta name="twitter:image" content="${esc(ogImage)}">`,
    )
    .replace(
      /<link rel="canonical"[^>]*>/i,
      `<link rel="canonical" href="${esc(canonical)}">`,
    );
}

async function fetchBusiness(id) {
  try {
    const res = await fetch(`http://127.0.0.1:${API_PORT}/api/businesses/${id}`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function serveStatic(res, filePath) {
  try {
    const content = fs.readFileSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] ?? 'application/octet-stream';
    const isImmutable = filePath.includes('/assets/');
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': isImmutable
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
    });
    res.end(content);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const rawUrl = req.url ?? '/';
  const pathname = rawUrl.split('?')[0].split('#')[0];
  const ua = (req.headers['user-agent'] ?? '');
  const isBot = BOT_UA_RE.test(ua);

  // Serve hashed static assets directly (never need bot injection)
  const ext = path.extname(pathname);
  if (ext && ext !== '.html') {
    const filePath = path.join(DIST, pathname);
    serveStatic(res, filePath);
    return;
  }

  // Read the SPA shell
  const indexPath = path.join(DIST, 'index.html');
  let html;
  try {
    html = fs.readFileSync(indexPath, 'utf-8');
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal server error');
    return;
  }

  // For social crawlers, inject route-specific OG meta
  if (isBot) {
    const bizMatch = /^\/business\/(\d+)$/.exec(pathname);
    if (bizMatch) {
      const biz = await fetchBusiness(bizMatch[1]);
      if (biz?.name) {
        const typeLabel =
          biz.businessType === 'RESTAURANT'
            ? 'Restaurant'
            : biz.businessType === 'SHOP'
              ? 'Shop'
              : biz.businessType === 'SERVICE'
                ? 'Service'
                : 'Business';
        html = injectMeta(html, {
          title: `${biz.name} — ${typeLabel} in Bonaire | inBonaire`,
          description: biz.description
            ? `${biz.description.slice(0, 140)} — ${biz.name} on inBonaire.`
            : `${biz.name} is a local ${typeLabel.toLowerCase()} in Bonaire. Find info, hours, and more on inBonaire.`,
          ogImage: biz.logoUrl || biz.imageUrl || undefined,
          ogUrl: `https://inbonaire.com/business/${bizMatch[1]}`,
          ogType: 'business.business',
          canonical: `https://inbonaire.com/business/${bizMatch[1]}`,
        });
      }
    }
  }

  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache',
  });
  res.end(html);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`inBonaire frontend serving on port ${PORT}`);
});
