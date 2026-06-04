import type { Plugin, ViteDevServer } from 'vite';
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error — plain ESM utility shared with serve.mjs (no .d.ts needed)
import { BOT_UA_RE, injectMeta, injectJsonLd, buildBusinessMeta, buildBusinessJsonLd, fetchBusiness, LISTING_JSON_LD } from './seo-utils.mjs';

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
    title: 'Local Services in Bonaire — Professionals & Providers | inBonaire',
    description:
      'Find local services in Bonaire: beauty, wellness, fitness, home repair, healthcare, professional services, and more from trusted island providers.',
  },
  '/events': {
    title: 'Events & Things To Do in Bonaire | inBonaire',
    description:
      'Discover upcoming events, activities, happy hours, and challenges in Bonaire. Join local experiences, community events, and island entertainment.',
  },
  '/search': {
    title: 'Search — Businesses, Food & Events in Bonaire | inBonaire',
    description:
      'Search across all local businesses, restaurants, shops, services, and events in Bonaire. Find exactly what you need on the island.',
  },
};

export function botMetaPlugin(apiPort = 8080): Plugin {
  let server: ViteDevServer;

  return {
    name: 'inbonaire-bot-meta',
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
            const meta = buildBusinessMeta(biz, id);
            if (meta) {
              html = injectMeta(html, meta);
            }
            const jsonLd = buildBusinessJsonLd(biz, id);
            if (jsonLd) {
              html = injectJsonLd(html, jsonLd);
            }
          } else {
            const listingMeta = LISTING_META[pathname];
            if (listingMeta) {
              const ogUrl = `https://inbonaire.com${pathname}`;
              html = injectMeta(html, { ...listingMeta, ogUrl, canonical: ogUrl });
              const listingJsonLd = LISTING_JSON_LD[pathname];
              if (listingJsonLd) {
                html = injectJsonLd(html, listingJsonLd);
              }
            }
          }

          res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
            'Vary': 'User-Agent',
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
        let html = injectMeta(base, { ...meta, ogUrl, canonical: ogUrl });
        const listingJsonLd = LISTING_JSON_LD[route];
        if (listingJsonLd) {
          html = injectJsonLd(html, listingJsonLd);
        }
        writeFileSync(join(dir, 'index.html'), html, 'utf-8');
      }
    },
  };
}
