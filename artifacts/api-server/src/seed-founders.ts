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
  { id: -1, username: "J-son", email: "j-son@founders.inbonaire.com" },
  { id: -2, username: "Lexie", email: "Alexandra_canhigh@hotmail.com" },
];

/**
 * One-time idempotent migration: moves founder accounts to their canonical negative IDs.
 * Run at startup before seedFounderAccounts so passwords are stamped on the right row.
 */
export async function migrateFounderIds(): Promise<void> {
  const founders = [
    { canonicalId: -1, email: "j-son@founders.inbonaire.com",   name: "J-son", canonicalUsername: "J-son" },
    { canonicalId: -2, email: "Alexandra_canhigh@hotmail.com",   name: "Lexie", canonicalUsername: "Lexie" },
  ];

  const client = await pool.connect();
  try {
    for (const founder of founders) {
      try {
        const existing = await client.query<{ id: number }>(
          "SELECT id FROM users WHERE email = $1",
          [founder.email]
        );
        if (existing.rows.length === 0) continue;

        const actualId = existing.rows[0].id;
        if (actualId === founder.canonicalId) {
          logger.info(`[migrate-founders] ${founder.name} already at canonical id=${founder.canonicalId} — skipping`);
          continue;
        }

        // Ensure the canonical slot is free
        const slotCheck = await client.query<{ id: number }>(
          "SELECT id FROM users WHERE id = $1",
          [founder.canonicalId]
        );
        if (slotCheck.rows.length > 0) {
          logger.warn(`[migrate-founders] Cannot migrate ${founder.name}: id=${founder.canonicalId} already occupied by another user`);
          continue;
        }

        logger.info(`[migrate-founders] Migrating ${founder.name}: id ${actualId} → ${founder.canonicalId}...`);

        // Wrap in a transaction with deferred FK checks. The intermediate steps
        // temporarily orphan child rows (new FK target doesn't exist yet), so
        // deferral is required to avoid violating per-statement NO ACTION checks.
        await client.query('BEGIN');
        await client.query('SET CONSTRAINTS ALL DEFERRED');

        try {
          // FK-constrained child tables
          await client.query(`UPDATE event_attendees        SET user_id   = $1 WHERE user_id   = $2`, [founder.canonicalId, actualId]);
          await client.query(`UPDATE knowledge_base_articles SET author_id = $1 WHERE author_id = $2`, [founder.canonicalId, actualId]);
          await client.query(`UPDATE support_chat_messages  SET sender_id  = $1 WHERE sender_id  = $2`, [founder.canonicalId, actualId]);
          await client.query(`UPDATE support_tickets        SET user_id    = $1 WHERE user_id    = $2`, [founder.canonicalId, actualId]);
          await client.query(`UPDATE support_tickets        SET assigned_to = $1 WHERE assigned_to = $2`, [founder.canonicalId, actualId]);
          await client.query(`UPDATE user_feedback          SET user_id    = $1 WHERE user_id    = $2`, [founder.canonicalId, actualId]);

          // Non-FK tables with confirmed data
          await client.query(`UPDATE notification_preferences SET user_id    = $1 WHERE user_id    = $2`, [founder.canonicalId, actualId]);
          await client.query(`UPDATE qr_tokens               SET user_id    = $1 WHERE user_id    = $2`, [founder.canonicalId, actualId]);
          await client.query(`UPDATE tickets                 SET user_id    = $1 WHERE user_id    = $2`, [founder.canonicalId, actualId]);
          await client.query(`UPDATE tickets                 SET sender_id  = $1 WHERE sender_id  = $2`, [founder.canonicalId, actualId]);
          await client.query(`UPDATE tickets                 SET receiver_id = $1 WHERE receiver_id = $2`, [founder.canonicalId, actualId]);
          await client.query(`UPDATE user_notifications      SET user_id    = $1 WHERE user_id    = $2`, [founder.canonicalId, actualId]);

          // Finally update the primary key and canonical username
          await client.query(
            `UPDATE users SET id = $1, username = $2, updated_at = NOW() WHERE id = $3`,
            [founder.canonicalId, founder.canonicalUsername, actualId]
          );

          await client.query('COMMIT');
          logger.info(`[migrate-founders] Done: ${founder.name} → id=${founder.canonicalId}, username="${founder.canonicalUsername}"`);
        } catch (innerErr: any) {
          await client.query('ROLLBACK').catch(() => {});
          throw innerErr;
        }
      } catch (err: any) {
        logger.error(`[migrate-founders] Failed for ${founder.name}: ${err?.message ?? err}`);
      }
    }
  } finally {
    client.release();
  }
}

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
