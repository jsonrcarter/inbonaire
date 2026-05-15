import { scrypt, randomBytes } from "crypto";
import { promisify } from "util";
import { pool } from "./db";
import { logger } from "./logger";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

interface FounderAccount {
  id: number;
  username: string;
  email: string;
}

const FOUNDER_ACCOUNTS: FounderAccount[] = [
  { id: -1, username: "J-son", email: "j-soncarter@hotmail.com" },
  { id: -2, username: "Lexie", email: "Alexandra_canhigh@hotmail.com" },
];

export async function seedFounderAccounts(): Promise<void> {
  const tempPassword = process.env.FOUNDER_TEMP_PASSWORD;
  if (!tempPassword) {
    logger.warn("[seed-founders] FOUNDER_TEMP_PASSWORD env var is not set — skipping founder seed");
    return;
  }

  const client = await pool.connect();
  let seededCount = 0;
  try {
    for (const founder of FOUNDER_ACCOUNTS) {
      try {
        const existing = await client.query<{ id: number }>(
          "SELECT id FROM users WHERE id = $1 OR username = $2 OR email = $3",
          [founder.id, founder.username, founder.email]
        );

        const passwordHash = await hashPassword(tempPassword);

        if (existing.rows.length > 0) {
          // Existing account: update password to current temp password so founders
          // can always log in with the latest FOUNDER_TEMP_PASSWORD.
          // Use the actual returned id in case it differs from the canonical id.
          const actualId = existing.rows[0].id;
          const result = await client.query(
            `UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2`,
            [passwordHash, actualId]
          );
          if (result.rowCount && result.rowCount > 0) {
            logger.info(
              `[seed-founders] Account ${founder.username} (canonical id=${founder.id}, actual id=${actualId}) already exists — password updated to current FOUNDER_TEMP_PASSWORD`
            );
          } else {
            logger.warn(
              `[seed-founders] Account ${founder.username} (canonical id=${founder.id}, actual id=${actualId}) exists but UPDATE affected 0 rows — password NOT changed`
            );
          }
          seededCount++;
          continue;
        }

        await client.query(
          `INSERT INTO users (id, username, email, password, role, auth_provider, email_verified, created_at, updated_at)
           VALUES ($1, $2, $3, $4, 'CUSTOMER', 'LOCAL', true, NOW(), NOW())
           ON CONFLICT DO NOTHING`,
          [founder.id, founder.username, founder.email, passwordHash]
        );

        seededCount++;
        logger.info(
          `[seed-founders] Created founder account: ${founder.username} (id=${founder.id})`
        );
      } catch (err: any) {
        logger.error(
          `[seed-founders] Failed to seed account ${founder.username} (id=${founder.id}): ${err?.message ?? err}`
        );
      }
    }

    if (seededCount > 0) {
      logger.info(
        "[seed-founders] Seeding complete. Once founders have signed in and changed their passwords, " +
        "remove the FOUNDER_TEMP_PASSWORD environment variable to eliminate the credential from the environment."
      );
    }
  } finally {
    client.release();
  }
}
