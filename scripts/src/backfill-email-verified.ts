/**
 * backfill-email-verified.ts
 *
 * One-time migration: set email_verified = true for all users who existed
 * before the email-verification login gate was introduced (deploy date:
 * 2026-05-15).
 *
 * Eligibility criteria (either condition is sufficient):
 *   1. last_login IS NOT NULL  — user has previously signed in
 *   2. created_at < CUTOFF_DATE — account predates the verification gate
 *
 * These users have been using the platform normally and must not be locked
 * out after the gate goes live.
 *
 * Usage:
 *   DATABASE_URL=<connection-string> pnpm --filter @workspace/scripts run backfill-email-verified
 *
 * Safe to re-run: the WHERE clause limits updates to unverified rows only,
 * so a second run is a no-op.
 */

import pg from "pg";

const { Client } = pg;

// Date when the email-verification login gate was deployed.
// Accounts created strictly before this cutoff are grandfathered in.
// NOTE: this value is intentionally duplicated in
// artifacts/api-server/src/auth.ts (VERIFICATION_GATE_CUTOFF). If you
// ever need to change it, update both files together.
const CUTOFF_DATE = "2026-05-15T00:00:00.000Z";

async function run() {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) {
    console.error("ERROR: DATABASE_URL is not set.");
    process.exit(1);
  }

  const client = new Client({ connectionString });
  await client.connect();

  try {
    // Count how many rows will be affected before committing.
    const preview = await client.query<{ count: string }>(
      `SELECT COUNT(*) AS count
         FROM users
        WHERE email_verified = false
          AND id > 0
          AND (
                last_login IS NOT NULL
             OR created_at < $1::timestamptz
              )`,
      [CUTOFF_DATE],
    );

    const affectedCount = parseInt(preview.rows[0].count, 10);
    console.log(
      `Found ${affectedCount} unverified user(s) eligible for backfill.`,
    );

    if (affectedCount === 0) {
      console.log("Nothing to do — all eligible users are already verified.");
      return;
    }

    // Perform the update inside an explicit transaction so the whole batch
    // succeeds or rolls back together.
    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE users
          SET email_verified = true,
              updated_at     = NOW()
        WHERE email_verified = false
          AND id > 0
          AND (
                last_login IS NOT NULL
             OR created_at < $1::timestamptz
              )`,
      [CUTOFF_DATE],
    );

    await client.query("COMMIT");

    console.log(
      `Done. Marked ${result.rowCount} user(s) as email_verified = true.`,
    );
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Migration failed — transaction rolled back:", err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

run().catch((err) => {
  console.error("Unexpected error:", err);
  process.exit(1);
});
