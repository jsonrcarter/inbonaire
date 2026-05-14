import type { Plugin, ViteDevServer } from 'vite';
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const BOT_UA_RE =
  /facebookexternalhit|facebot|whatsapp|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|googlebot|bingbot|applebot|pinterestbot|yandexbot|metainspector|w3c_validator|scraper/i;

const LISTING_META: Record<string, { title: string; description: string }> = {
  '/food': {
    title: 'Restaurants & Food in Bonaire | inBonaire',
    description:
      'Order food from local restaurants, food trucks, and cafés in Bonaire. Browse menus, discover local cuisine, and get delivery or takeout.',
  },
  '/shopping': {
    title: 'Local Shops & Shopping in Bonaire | inBonaire',
    description:
      'Shop local stores and boutiques in Bonaire. Find clothing, souvenirs, groceries, electronics, home goods, and more from island businesses.',
  },
  '/services': {
    title: 'Services in Bonaire | inBonaire',
    description:
      'Find local services in Bonaire: beauty, wellness, fitness, home repair, healthcare, professional services, and more from trusted island providers.',
  },
  '/events': {
    title: 'Events & Activities in Bonaire | inBonaire',
    description:
      'Discover upcoming events, activities, happy hours, and challenges in Bonaire. Join local experiences, community events, and island entertainment.',
  },
  '/search': {
    title: 'Search — Businesses, Food & Events in Bonaire | inBonaire',
    description:
      'Search across all local businesses, restaurants, shops, services, and events in Bonaire. Find exactly what you need on the island.',
  },
};

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function injectMeta(
  html: string,
  meta: {
    title: string;
    description: string;
    ogImage?: string;
    ogUrl?: string;
    ogType?: string;
    canonical?: string;
  },
): string {
  const {
    title,
    description,
    ogImage = 'https://inbonaire.com/opengraph.jpg',
    ogUrl = 'https://inbonaire.com/',
    ogType = 'website',
    canonical = ogUrl,
  } = meta;

  const replacements: [RegExp, string][] = [
    [/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`],
    [/<meta name="description"[^>]*>/i, `<meta name="description" content="${esc(description)}">`],
    [/<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${esc(title)}">`],
    [/<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${esc(description)}">`],
    [/<meta property="og:image"[^>]*>/i, `<meta property="og:image" content="${esc(ogImage)}">`],
    [/<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${esc(ogUrl)}">`],
    [/<meta property="og:type"[^>]*>/i, `<meta property="og:type" content="${esc(ogType)}">`],
    [/<meta name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${esc(title)}">`],
    [/<meta name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${esc(description)}">`],
    [/<meta name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${esc(ogImage)}">`],
    [/<link rel="canonical"[^>]*>/i, `<link rel="canonical" href="${esc(canonical)}">`],
  ];

  let result = html;
  for (const [pattern, replacement] of replacements) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

interface BusinessData {
  name?: string;
  description?: string;
  logoUrl?: string;
  imageUrl?: string;
  businessType?: string;
}

async function fetchBusiness(apiPort: number, id: string): Promise<BusinessData | null> {
  try {
    const res = await fetch(`http://127.0.0.1:${apiPort}/api/businesses/${id}`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    return (await res.json()) as BusinessData;
  } catch {
    return null;
  }
}

export function botMetaPlugin(apiPort = 8080): Plugin {
  let server: ViteDevServer;

  return {
    name: 'inbonaire-bot-meta',
    apply: 'serve',

    configureServer(s) {
      server = s;

      s.middlewares.use(async (req, res, next) => {
        const ua = (req.headers['user-agent'] as string | undefined) ?? '';
        if (!BOT_UA_RE.test(ua)) return next();

        const rawUrl = (req.url as string | undefined) ?? '/';
        const pathname = rawUrl.split('?')[0].split('#')[0];

        try {
          const indexPath = join(server.config.root, 'index.html');
          let html = readFileSync(indexPath, 'utf-8');
          html = await server.transformIndexHtml(rawUrl, html);

          const businessMatch = /^\/business\/(\d+)$/.exec(pathname);
          if (businessMatch) {
            const id = businessMatch[1];
            const biz = await fetchBusiness(apiPort, id);
            if (biz?.name) {
              const typeLabel =
                biz.businessType === 'RESTAURANT'
                  ? 'Restaurant'
                  : biz.businessType === 'SHOP'
                    ? 'Shop'
                    : biz.businessType === 'SERVICE'
                      ? 'Service'
                      : 'Business';
              const title = `${biz.name} — ${typeLabel} in Bonaire | inBonaire`;
              const description = biz.description
                ? `${biz.description.slice(0, 140)} — ${biz.name} on inBonaire.`
                : `${biz.name} is a local ${typeLabel.toLowerCase()} in Bonaire. Find info, hours, and more on inBonaire.`;
              html = injectMeta(html, {
                title,
                description,
                ogImage: biz.logoUrl || biz.imageUrl,
                ogUrl: `https://inbonaire.com/business/${id}`,
                ogType: 'business.business',
                canonical: `https://inbonaire.com/business/${id}`,
              });
            }
          } else {
            const listingMeta = LISTING_META[pathname];
            if (listingMeta) {
              const ogUrl = `https://inbonaire.com${pathname}`;
              html = injectMeta(html, { ...listingMeta, ogUrl, canonical: ogUrl });
            }
          }

          res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache',
          });
          res.end(html);
        } catch {
          next();
        }
      });
    },

    closeBundle() {
      const outDir = join(process.cwd(), 'dist', 'public');
      const indexPath = join(outDir, 'index.html');
      if (!existsSync(indexPath)) return;

      const base = readFileSync(indexPath, 'utf-8');

      for (const [route, meta] of Object.entries(LISTING_META)) {
        const slug = route.replace(/^\//, '');
        const dir = join(outDir, slug);
        mkdirSync(dir, { recursive: true });
        const ogUrl = `https://inbonaire.com${route}`;
        const html = injectMeta(base, { ...meta, ogUrl, canonical: ogUrl });
        writeFileSync(join(dir, 'index.html'), html, 'utf-8');
      }
    },
  };
}
