/**
 * One-time back-fill: process existing images in Firebase Storage through sharp
 * and write thumbnail_url + convert main image to WebP where not already done.
 *
 * Usage:
 *   pnpm --filter @workspace/scripts run migrate-images [--dry-run] [--limit=100]
 *
 * Flags:
 *   --dry-run    Analyse only — print what would be done without writing anything
 *   --limit=N    Stop after N records (default: all)
 *   --type=T     Only process: menu-items | products | businesses  (default: all)
 *
 * Requires:
 *   DATABASE_URL              — Postgres connection string
 *   FIREBASE_SERVICE_ACCOUNT  — Firebase Admin service account JSON (base64 or raw)
 *   FIREBASE_STORAGE_BUCKET   — e.g. my-project.appspot.com
 *
 * The script is fault-tolerant: failures on individual records are logged and
 * skipped so the whole run doesn't abort.
 */

import { Pool } from "pg";

// ── CLI flags ────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const LIMIT_ARG = args.find(a => a.startsWith("--limit="));
const MAX = LIMIT_ARG ? parseInt(LIMIT_ARG.split("=")[1], 10) : Infinity;
const TYPE_ARG = args.find(a => a.startsWith("--type="))?.split("=")[1];

console.log(`[migrate-images] mode=${DRY_RUN ? "DRY_RUN" : "LIVE"} limit=${MAX === Infinity ? "all" : MAX} type=${TYPE_ARG || "all"}`);

// ── DB connection ────────────────────────────────────────────────────────────
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// ── Firebase Admin ───────────────────────────────────────────────────────────
let bucket: any = null;

async function initFirebase() {
  const svcAcc = process.env.FIREBASE_SERVICE_ACCOUNT;
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET;
  if (!svcAcc || !bucketName) {
    console.warn("[migrate-images] FIREBASE_SERVICE_ACCOUNT or FIREBASE_STORAGE_BUCKET not set — skipping Firebase uploads");
    return;
  }
  const { default: admin } = await import("firebase-admin");
  if (!admin.apps.length) {
    let credential: any;
    try {
      // Support both raw JSON and base64-encoded JSON
      const raw = Buffer.from(svcAcc, "base64").toString("utf-8");
      credential = JSON.parse(raw);
    } catch {
      try { credential = JSON.parse(svcAcc); } catch { throw new Error("Cannot parse FIREBASE_SERVICE_ACCOUNT"); }
    }
    admin.initializeApp({ credential: admin.credential.cert(credential), storageBucket: bucketName });
  }
  bucket = admin.storage().bucket();
}

// ── sharp ────────────────────────────────────────────────────────────────────
let sharp: any;
async function loadSharp() {
  if (sharp) return;
  sharp = (await import("sharp")).default;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

async function downloadUrl(url: string): Promise<Buffer | null> {
  const r = await fetch(url);
  if (!r.ok) { console.warn(`  ↳ HTTP ${r.status} for ${url}`); return null; }
  const ab = await r.arrayBuffer();
  return Buffer.from(ab);
}

/**
 * Upload a buffer to Firebase Storage and return the public download URL.
 */
async function uploadToFirebase(path: string, buf: Buffer, mime: string): Promise<string> {
  if (DRY_RUN) return `[DRY_RUN] gs://${process.env.FIREBASE_STORAGE_BUCKET}/${path}`;
  const file = bucket.file(path);
  await file.save(buf, { metadata: { contentType: mime } });
  const [signedUrl] = await file.getSignedUrl({ action: "read", expires: "03-01-2500" });
  return signedUrl;
}

async function makeThumbnail(buf: Buffer): Promise<Buffer> {
  await loadSharp();
  return sharp(buf)
    .resize(240, 240, { fit: "cover", position: "centre" })
    .webp({ quality: 80 })
    .toBuffer();
}

async function makeWebp(buf: Buffer, width: number): Promise<Buffer> {
  await loadSharp();
  return sharp(buf)
    .resize(width, undefined, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
}

// ── Table processors ─────────────────────────────────────────────────────────

interface Stats { processed: number; skipped: number; failed: number }

async function processMenuItems(stats: Stats) {
  const { rows } = await pool.query<{ id: number; image_url: string; thumbnail_url: string | null }>(
    `SELECT id, image_url, thumbnail_url FROM menu_items WHERE image_url IS NOT NULL AND image_url != '' ORDER BY id`
  );
  console.log(`[migrate-images] menu_items: ${rows.length} rows with image_url`);

  for (const row of rows) {
    if (stats.processed >= MAX) break;
    if (row.thumbnail_url) { stats.skipped++; continue; } // already done

    try {
      const buf = await downloadUrl(row.image_url);
      if (!buf) { stats.failed++; continue; }

      const thumbPath = `menu-items/migrated/${row.id}_thumb.webp`;
      const mainPath  = `menu-items/migrated/${row.id}_card.webp`;

      const [thumbBuf, mainBuf] = await Promise.all([
        makeThumbnail(buf),
        makeWebp(buf, 800),
      ]);

      const [thumbUrl, mainUrl] = await Promise.all([
        uploadToFirebase(thumbPath, thumbBuf, "image/webp"),
        uploadToFirebase(mainPath, mainBuf, "image/webp"),
      ]);

      if (!DRY_RUN) {
        await pool.query(
          `UPDATE menu_items SET thumbnail_url = $1, image_url = $2 WHERE id = $3`,
          [thumbUrl, mainUrl, row.id]
        );
      }
      console.log(`  ✓ menu_item ${row.id}`);
      stats.processed++;
    } catch (e) {
      console.error(`  ✗ menu_item ${row.id}:`, e);
      stats.failed++;
    }
  }
}

async function processProducts(stats: Stats) {
  const { rows } = await pool.query<{ id: number; image_url: string; thumbnail_url: string | null }>(
    `SELECT id, image_url, thumbnail_url FROM products WHERE image_url IS NOT NULL AND image_url != '' ORDER BY id`
  );
  console.log(`[migrate-images] products: ${rows.length} rows with image_url`);

  for (const row of rows) {
    if (stats.processed >= MAX) break;
    if (row.thumbnail_url) { stats.skipped++; continue; }

    try {
      const buf = await downloadUrl(row.image_url);
      if (!buf) { stats.failed++; continue; }

      const thumbPath = `product-images/migrated/${row.id}_thumb.webp`;
      const mainPath  = `product-images/migrated/${row.id}_card.webp`;

      const [thumbBuf, mainBuf] = await Promise.all([
        makeThumbnail(buf),
        makeWebp(buf, 800),
      ]);

      const [thumbUrl, mainUrl] = await Promise.all([
        uploadToFirebase(thumbPath, thumbBuf, "image/webp"),
        uploadToFirebase(mainPath, mainBuf, "image/webp"),
      ]);

      if (!DRY_RUN) {
        await pool.query(
          `UPDATE products SET thumbnail_url = $1, image_url = $2 WHERE id = $3`,
          [thumbUrl, mainUrl, row.id]
        );
      }
      console.log(`  ✓ product ${row.id}`);
      stats.processed++;
    } catch (e) {
      console.error(`  ✗ product ${row.id}:`, e);
      stats.failed++;
    }
  }
}

async function processBusinessLogos(stats: Stats) {
  const { rows } = await pool.query<{ id: number; logo_url: string; thumbnail_url: string | null }>(
    `SELECT id, logo_url, thumbnail_url FROM businesses WHERE logo_url IS NOT NULL AND logo_url != '' ORDER BY id`
  );
  console.log(`[migrate-images] businesses (logo): ${rows.length} rows with logo_url`);

  for (const row of rows) {
    if (stats.processed >= MAX) break;
    if (row.thumbnail_url) { stats.skipped++; continue; }

    try {
      const buf = await downloadUrl(row.logo_url);
      if (!buf) { stats.failed++; continue; }

      const thumbPath = `business-logos/migrated/${row.id}_thumb.webp`;
      const mainPath  = `business-logos/migrated/${row.id}_logo.webp`;

      const [thumbBuf, mainBuf] = await Promise.all([
        makeThumbnail(buf),
        makeWebp(buf, 400),
      ]);

      const [thumbUrl, mainUrl] = await Promise.all([
        uploadToFirebase(thumbPath, thumbBuf, "image/webp"),
        uploadToFirebase(mainPath, mainBuf, "image/webp"),
      ]);

      if (!DRY_RUN) {
        await pool.query(
          `UPDATE businesses SET thumbnail_url = $1, logo_url = $2 WHERE id = $3`,
          [thumbUrl, mainUrl, row.id]
        );
      }
      console.log(`  ✓ business ${row.id} (logo)`);
      stats.processed++;
    } catch (e) {
      console.error(`  ✗ business ${row.id}:`, e);
      stats.failed++;
    }
  }
}

async function processBusinessCovers(stats: Stats) {
  const { rows } = await pool.query<{ id: number; image_url: string }>(
    `SELECT id, image_url FROM businesses WHERE image_url IS NOT NULL AND image_url != '' ORDER BY id`
  );
  console.log(`[migrate-images] businesses (cover): ${rows.length} rows with image_url`);

  for (const row of rows) {
    if (stats.processed >= MAX) break;

    try {
      const buf = await downloadUrl(row.image_url);
      if (!buf) { stats.failed++; continue; }

      const mainPath = `business-covers/migrated/${row.id}_banner.webp`;
      const mainBuf  = await makeWebp(buf, 1200);
      const mainUrl  = await uploadToFirebase(mainPath, mainBuf, "image/webp");

      if (!DRY_RUN) {
        await pool.query(
          `UPDATE businesses SET image_url = $1 WHERE id = $2`,
          [mainUrl, row.id]
        );
      }
      console.log(`  ✓ business ${row.id} (cover)`);
      stats.processed++;
    } catch (e) {
      console.error(`  ✗ business ${row.id} (cover):`, e);
      stats.failed++;
    }
  }
}

async function processEventImages(stats: Stats) {
  const { rows } = await pool.query<{ id: number; image_url: string }>(
    `SELECT id, image_url FROM events WHERE image_url IS NOT NULL AND image_url != '' ORDER BY id`
  );
  console.log(`[migrate-images] events: ${rows.length} rows with image_url`);

  for (const row of rows) {
    if (stats.processed >= MAX) break;

    try {
      const buf = await downloadUrl(row.image_url);
      if (!buf) { stats.failed++; continue; }

      const mainPath = `event-images/migrated/${row.id}_banner.webp`;
      const mainBuf  = await makeWebp(buf, 1200);
      const mainUrl  = await uploadToFirebase(mainPath, mainBuf, "image/webp");

      if (!DRY_RUN) {
        await pool.query(
          `UPDATE events SET image_url = $1 WHERE id = $2`,
          [mainUrl, row.id]
        );
      }
      console.log(`  ✓ event ${row.id}`);
      stats.processed++;
    } catch (e) {
      console.error(`  ✗ event ${row.id}:`, e);
      stats.failed++;
    }
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  await initFirebase();

  const stats: Stats = { processed: 0, skipped: 0, failed: 0 };

  if (!TYPE_ARG || TYPE_ARG === "menu-items")        await processMenuItems(stats);
  if (!TYPE_ARG || TYPE_ARG === "products")          await processProducts(stats);
  if (!TYPE_ARG || TYPE_ARG === "businesses")        await processBusinessLogos(stats);
  if (!TYPE_ARG || TYPE_ARG === "business-covers")   await processBusinessCovers(stats);
  if (!TYPE_ARG || TYPE_ARG === "events")            await processEventImages(stats);

  console.log(`\n[migrate-images] done — processed=${stats.processed} skipped=${stats.skipped} failed=${stats.failed}`);
  await pool.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
