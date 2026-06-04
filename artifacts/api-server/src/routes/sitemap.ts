import { Router } from 'express';
import { pool } from '../db';
import { logger } from '../logger';

const router = Router();
const BASE = 'https://inbonaire.com';

const STATIC_URLS: Array<{ path: string; changefreq: string; priority: string }> = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/food', changefreq: 'daily', priority: '0.9' },
  { path: '/shopping', changefreq: 'daily', priority: '0.9' },
  { path: '/services', changefreq: 'weekly', priority: '0.8' },
  { path: '/events', changefreq: 'daily', priority: '0.8' },
  { path: '/search', changefreq: 'weekly', priority: '0.7' },
  { path: '/pricing', changefreq: 'monthly', priority: '0.5' },
  { path: '/bonaire-restaurants', changefreq: 'daily', priority: '0.9' },
  { path: '/bonaire-food-delivery', changefreq: 'daily', priority: '0.9' },
  { path: '/things-to-do-in-bonaire', changefreq: 'daily', priority: '0.9' },
  { path: '/bonaire-tours', changefreq: 'daily', priority: '0.9' },
  { path: '/bonaire-diving', changefreq: 'weekly', priority: '0.8' },
  { path: '/bonaire-water-sports', changefreq: 'weekly', priority: '0.8' },
  { path: '/bonaire-events', changefreq: 'daily', priority: '0.8' },
  { path: '/bonaire-happy-hour', changefreq: 'daily', priority: '0.8' },
  { path: '/bonaire-rentals', changefreq: 'weekly', priority: '0.8' },
  { path: '/bonaire-services', changefreq: 'weekly', priority: '0.8' },
  { path: '/bonaire-shopping', changefreq: 'daily', priority: '0.8' },
  { path: '/bonaire-businesses', changefreq: 'daily', priority: '0.8' },
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function urlEntry(
  loc: string,
  changefreq: string,
  priority: string,
  lastmod?: string,
): string {
  const lines = [
    '  <url>',
    `    <loc>${escapeXml(loc)}</loc>`,
    ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    '  </url>',
  ];
  return lines.join('\n');
}

router.get('/sitemap.xml', async (_req, res) => {
  try {
    const entries: string[] = STATIC_URLS.map(u =>
      urlEntry(`${BASE}${u.path}`, u.changefreq, u.priority),
    );

    const [bizResult, evtResult] = await Promise.all([
      pool.query<{ id: number; updated_at: Date | null }>(
        `SELECT id, updated_at FROM businesses WHERE is_active = true ORDER BY id`,
      ),
      pool.query<{ id: number }>(
        `SELECT id FROM events WHERE start_date >= NOW() ORDER BY start_date LIMIT 500`,
      ),
    ]);

    for (const b of bizResult.rows) {
      const lastmod = b.updated_at
        ? b.updated_at.toISOString().split('T')[0]
        : undefined;
      entries.push(urlEntry(`${BASE}/business/${b.id}`, 'weekly', '0.7', lastmod));
    }

    for (const e of evtResult.rows) {
      entries.push(urlEntry(`${BASE}/events?highlight=${e.id}`, 'weekly', '0.6'));
    }

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries,
      '</urlset>',
    ].join('\n');

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  } catch (err: any) {
    logger.error(`[sitemap] Failed to generate sitemap: ${err?.message ?? err}`);
    res.status(500).send('<!-- sitemap generation failed -->');
  }
});

export default router;
