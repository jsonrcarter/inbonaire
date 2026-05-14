import pg from 'pg';
import crypto from 'crypto';

const { Pool } = pg;

const TEST_SCHEMA_PREFIX = 'testrun';

let cleanupPool: InstanceType<typeof Pool> | null = null;
let schemaName: string;

export async function setup(): Promise<void> {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) throw new Error('DATABASE_URL is required for integration tests');

  schemaName = `${TEST_SCHEMA_PREFIX}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

  cleanupPool = new Pool({ connectionString: dbUrl });
  const client = await cleanupPool.connect();
  try {
    await client.query(`CREATE SCHEMA "${schemaName}"`);

    // Clone every table from the public schema so that writes ALWAYS land in
    // the test schema and never touch production / shared data.
    //
    // Exclusions — tables that are safe to fall through to public (read-only
    // in tests) because cloning them causes enum-type insert failures at boot:
    //   - permissions: initializePermissions() inserts rows with enum values
    //     that may not yet exist in the DB enum type; in public the rows are
    //     already seeded so inserts are skipped harmlessly.
    const FALLTHROUGH_TO_PUBLIC = new Set(['permissions']);

    const { rows } = await client.query<{ table_name: string }>(
      `SELECT table_name
         FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
        ORDER BY table_name`,
    );

    for (const { table_name } of rows) {
      if (FALLTHROUGH_TO_PUBLIC.has(table_name)) continue;
      await client.query(
        `CREATE TABLE "${schemaName}"."${table_name}" ` +
        `(LIKE public."${table_name}" INCLUDING DEFAULTS INCLUDING INDEXES)`,
      );
    }
  } finally {
    client.release();
  }

  // Prepend the test schema so it shadows every public table.
  const sep = dbUrl.includes('?') ? '&' : '?';
  const opts = encodeURIComponent(`-c search_path=${schemaName},public`);
  process.env.DATABASE_URL = `${dbUrl}${sep}options=${opts}`;
  process.env.TEST_SCHEMA_NAME = schemaName;
}

export async function teardown(): Promise<void> {
  if (!schemaName || !cleanupPool) return;
  const client = await cleanupPool.connect();
  try {
    await client.query(`DROP SCHEMA "${schemaName}" CASCADE`);
  } finally {
    client.release();
  }
  await cleanupPool.end();
  cleanupPool = null;
}
