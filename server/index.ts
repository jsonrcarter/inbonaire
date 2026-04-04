import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { createServer } from 'http';
import fileUpload from 'express-fileupload';
import firestoreRoutes from './firestore/routes';
import uploadRoutes from './routes/upload';
import { startBillingJobs } from './billing-jobs';
import { startVibesJobs } from './vibes-jobs';
import { startBookingReminderJobs } from './booking-reminder-jobs';
import helmet from 'helmet';
import { sanitizeMiddleware } from './sanitize';
import { logger } from './logger';
import { authLimiter, apiLimiter, paymentLimiter, uploadLimiter } from './rate-limit';

import { safeErrorMessage, safeErrorStack } from './utils/errors';
import { businesses } from '@shared/schema';
import { db } from './db';
import { isNull, or, eq, and } from 'drizzle-orm';

let isShuttingDown = false;

function gracefulShutdown(reason: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.error(`[SHUTDOWN] Initiating graceful shutdown: ${reason}`);
  const forceExit = setTimeout(() => {
    logger.error('[SHUTDOWN] Forced exit after timeout');
    process.exit(1);
  }, 5000);
  forceExit.unref();
  if (typeof (globalThis as any).__httpServer?.close === 'function') {
    (globalThis as any).__httpServer.close(() => {
      logger.error('[SHUTDOWN] HTTP server closed');
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
}

process.on('uncaughtException', (error) => {
  try {
    const msg = safeErrorMessage(error);
    const stack = safeErrorStack(error);
    logger.error(`[FATAL] Uncaught Exception: ${msg}`, { stack });
  } catch { /* prevent recursive crash */ }
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason) => {
  try {
    const msg = safeErrorMessage(reason);
    const stack = safeErrorStack(reason);
    logger.error(`[FATAL] Unhandled Promise Rejection: ${msg}`, { stack });
  } catch { /* prevent recursive crash */ }
  gracefulShutdown('unhandledRejection');
});

const app = express();

const isProduction = process.env.NODE_ENV === 'production' ||
  !(process.argv[1]?.endsWith('.ts') || import.meta.url?.endsWith('.ts'));

app.use(helmet({
  contentSecurityPolicy: isProduction ? {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://*.firebaseapp.com", "https://*.googleapis.com", "https://maps.googleapis.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "blob:", "https:", "http:"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      connectSrc: ["'self'", "https://*.firebaseio.com", "https://*.googleapis.com", "https://firestore.googleapis.com", "https://api.cybersource.com", "https://cxpay.transactiongateway.com", "https://api.sentoo.io", "https://api.openai.com", "wss:", "ws:"],
      frameSrc: ["'self'", "https://*.firebaseapp.com"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'", "blob:", "https:"],
      workerSrc: ["'self'", "blob:"],
    },
  } : false,
  crossOriginEmbedderPolicy: false,
}));

app.use('/api/login', authLimiter);
app.use('/api/register', authLimiter);
app.use('/api/forgot-password', authLimiter);
app.use('/api/reset-password', authLimiter);
app.use('/api/auth/social-verify', authLimiter);
app.use('/api/business-auth/verify', authLimiter);
app.use('/api/wallet/top-up', paymentLimiter);
app.use('/api/wallet/withdraw', paymentLimiter);
app.use('/api/wallet/transfer', paymentLimiter);
app.use('/api/wallet/charge', paymentLimiter);
app.use('/api/wallet/auto-topup', paymentLimiter);
app.use('/api/payments', paymentLimiter);
app.use('/api/support/orders', paymentLimiter);
app.post('/api/orders', paymentLimiter);
app.post('/api/orders/:id/request-refund', paymentLimiter);
app.post('/api/orders/:orderId/payment-intent', paymentLimiter);
app.post('/api/orders/:orderId/confirm-payment', paymentLimiter);
app.use('/api', apiLimiter);

app.use(express.json({
  limit: '50mb',
  verify: (req: any, _res, buf) => {
    if (req.url === '/api/webhooks/sentoo') {
      req.rawBody = buf.toString('utf8');
    }
  }
}));
app.use(express.urlencoded({ extended: false }));
app.use(sanitizeMiddleware);
app.use(fileUpload({
  limits: { fileSize: 200 * 1024 * 1024 },
  createParentPath: true
}));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const { pool } = await import('./db');

  // One-time account ID migration: ensure J-son.C=0, inBonaire=1, inBonaire_Support=2
  try {
    const jasonCheck = await pool.query(`SELECT id FROM users WHERE username = 'J-son.C' LIMIT 1`);
    const inBonaireCheck = await pool.query(`SELECT id FROM users WHERE email = 'info@inbonaire.com' LIMIT 1`);
    const supportCheck = await pool.query(`SELECT id FROM users WHERE email = 'support@inbonaire.com' LIMIT 1`);
    const jasonId: number | undefined = jasonCheck.rows[0]?.id;
    const inBonaireId: number | undefined = inBonaireCheck.rows[0]?.id;
    const supportId: number | undefined = supportCheck.rows[0]?.id;

    const alreadyCorrect = jasonId === 0 && inBonaireId === 1 && supportId === 2;
    if (!alreadyCorrect) {
      logger.info(`[StartupMigration] Running account ID migration — J-son.C=${jasonId}, inBonaire=${inBonaireId}, inBonaire_Support=${supportId}`);

      // All FK constraints on users.id that must be dropped before swapping IDs
      const fkConstraints: [string, string][] = [
        ['event_attendees',       'event_attendees_user_id_users_id_fk'],
        ['knowledge_base_articles','knowledge_base_articles_author_id_users_id_fk'],
        ['support_chat_messages', 'support_chat_messages_sender_id_users_id_fk'],
        ['support_tickets',       'support_tickets_user_id_users_id_fk'],
        ['user_feedback',         'user_feedback_user_id_users_id_fk'],
      ];

      // Phase 1: FK-constrained tables — guaranteed to exist, run inside transaction
      // These MUST be updated before FK constraints are re-added
      const fkTablesCols: [string, string][] = [
        ['event_attendees',        'user_id'],
        ['knowledge_base_articles','author_id'],
        ['support_chat_messages',  'sender_id'],
        ['support_tickets',        'user_id'],
        ['user_feedback',          'user_id'],
      ];

      // Phase 2: Non-FK tables — may or may not exist in production
      // Each is run independently outside the transaction so a missing table cannot abort others
      const nonFkTablesCols: [string, string][] = [
        ['notification_preferences','user_id'],
        ['business_accounts',      'user_id'],
        ['businesses',             'owner_id'],
        ['reviews',                'user_id'],
        ['messages',               'sender_id'],
        ['messages',               'recipient_id'],
        ['tickets',                'user_id'],
        ['friendships',            'requester_id'],
        ['friendships',            'addressee_id'],
        ['user_notifications',     'user_id'],
        ['saved_events',           'user_id'],
        ['bookings',               'user_id'],
        ['challenge_participations','user_id'],
        ['favorites',              'user_id'],
        ['addresses',              'user_id'],
        ['payment_methods',        'user_id'],
        ['user_sessions',          'user_id'],
        ['security_audit_logs',    'user_id'],
        ['account_deletion_requests','user_id'],
        ['friend_gifts',           'sender_id'],
        ['friend_gifts',           'receiver_id'],
        ['promo_code_usage',       'user_id'],
        ['saved_carts',            'user_id'],
        ['new_orders',             'user_id'],
        ['shopping_cart_items',    'user_id'],
        ['review_reports',         'reporter_id'],
      ];

      // --- Phase 1: Transactional block (FK tables + constraint drops/re-adds) ---
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // Step 1: Drop all FK constraints that reference users.id
        for (const [table, constraint] of fkConstraints) {
          await client.query(`ALTER TABLE ${table} DROP CONSTRAINT IF EXISTS "${constraint}"`);
        }

        // Step 2: Move each system account to a temporary ID to avoid conflicts
        if (jasonId !== undefined && jasonId !== 0) {
          await client.query(`UPDATE users SET id = 9001 WHERE id = $1`, [jasonId]);
          for (const [tbl, col] of fkTablesCols) {
            await client.query(`UPDATE ${tbl} SET ${col} = 9001 WHERE ${col} = $1`, [jasonId]);
          }
        }
        if (supportId !== undefined && supportId !== 2) {
          await client.query(`UPDATE users SET id = 9002 WHERE id = $1`, [supportId]);
          for (const [tbl, col] of fkTablesCols) {
            await client.query(`UPDATE ${tbl} SET ${col} = 9002 WHERE ${col} = $1`, [supportId]);
          }
        }
        if (inBonaireId !== undefined && inBonaireId !== 1) {
          await client.query(`UPDATE users SET id = 9003 WHERE id = $1`, [inBonaireId]);
          for (const [tbl, col] of fkTablesCols) {
            await client.query(`UPDATE ${tbl} SET ${col} = 9003 WHERE ${col} = $1`, [inBonaireId]);
          }
        }

        // Step 3: Move from temp IDs to final IDs
        if (jasonId !== undefined && jasonId !== 0) {
          await client.query(`UPDATE users SET id = 0 WHERE id = 9001`);
          for (const [tbl, col] of fkTablesCols) {
            await client.query(`UPDATE ${tbl} SET ${col} = 0 WHERE ${col} = 9001`);
          }
        }
        if (supportId !== undefined && supportId !== 2) {
          await client.query(`UPDATE users SET id = 2 WHERE id = 9002`);
          for (const [tbl, col] of fkTablesCols) {
            await client.query(`UPDATE ${tbl} SET ${col} = 2 WHERE ${col} = 9002`);
          }
        }
        if (inBonaireId !== undefined && inBonaireId !== 1) {
          await client.query(`UPDATE users SET id = 1 WHERE id = 9003`);
          for (const [tbl, col] of fkTablesCols) {
            await client.query(`UPDATE ${tbl} SET ${col} = 1 WHERE ${col} = 9003`);
          }
        }

        // Step 4: Re-add all FK constraints
        await client.query(`ALTER TABLE event_attendees ADD CONSTRAINT event_attendees_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id)`);
        await client.query(`ALTER TABLE knowledge_base_articles ADD CONSTRAINT knowledge_base_articles_author_id_users_id_fk FOREIGN KEY (author_id) REFERENCES users(id)`);
        await client.query(`ALTER TABLE support_chat_messages ADD CONSTRAINT support_chat_messages_sender_id_users_id_fk FOREIGN KEY (sender_id) REFERENCES users(id)`);
        await client.query(`ALTER TABLE support_tickets ADD CONSTRAINT support_tickets_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id)`);
        await client.query(`ALTER TABLE user_feedback ADD CONSTRAINT user_feedback_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES users(id)`);

        await client.query('COMMIT');
        logger.info('[StartupMigration] Phase 1 (transactional) completed successfully');
      } catch (migrationErr) {
        await client.query('ROLLBACK');
        logger.error('[StartupMigration] Migration failed, rolled back:', migrationErr);
        client.release();
        throw migrationErr;
      }
      client.release();

      // --- Phase 2: Non-transactional block (non-FK tables, each independent) ---
      // Map from original IDs to temp IDs and then to final IDs
      const idRemaps: Array<{ from: number; to: number }> = [];
      if (jasonId !== undefined && jasonId !== 0) {
        idRemaps.push({ from: jasonId, to: 9001 });
        idRemaps.push({ from: 9001, to: 0 });
      }
      if (supportId !== undefined && supportId !== 2) {
        idRemaps.push({ from: supportId, to: 9002 });
        idRemaps.push({ from: 9002, to: 2 });
      }
      if (inBonaireId !== undefined && inBonaireId !== 1) {
        idRemaps.push({ from: inBonaireId, to: 9003 });
        idRemaps.push({ from: 9003, to: 1 });
      }

      for (const [tbl, col] of nonFkTablesCols) {
        for (const { from, to } of idRemaps) {
          try {
            await pool.query(`UPDATE ${tbl} SET ${col} = $1 WHERE ${col} = $2`, [to, from]);
          } catch (err: any) {
            const isExpected = /column|table|relation|does not exist/i.test(err?.message ?? '');
            if (!isExpected) {
              logger.warn(`[StartupMigration] Phase 2 unexpected error on ${tbl}.${col} (${from}→${to}): ${err?.message}`);
            }
          }
        }
      }

      logger.info('[StartupMigration] Account ID migration completed: J-son.C=0, inBonaire=1, inBonaire_Support=2');
    } else {
      logger.info('[StartupMigration] Account IDs already correct (J-son.C=0, inBonaire=1, Support=2), skipping');
    }
  } catch (err) {
    logger.error('[StartupMigration] Could not run startup migration:', err);
  }

  // One-time corrective migration: fix messages whose recipient_id was corrupted by the
  // chained phase-2 ID remapping (old J-son.C id=1 → temp 9001 → 0, old Support id=0 → temp 9002 → 2).
  // Pattern: SYSTEM welcome messages sent by Support (id=2) to Support (id=2) — sender=recipient is
  // impossible in legitimate usage since self-messages are excluded by application logic.
  // These originated as welcome messages addressed to old J-son.C (id=1) that were remapped to
  // Support (id=2) due to the ID chain. We remap recipient_id back to 0 (J-son.C).
  // Marker stored in app_settings (not in messages) to avoid type-class mismatch.
  try {
    // Use a dedicated migration markers table to track one-time execution
    // Create table if it doesn't exist, then check for the marker
    await pool.query(`
      CREATE TABLE IF NOT EXISTS _migration_markers (
        key text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT NOW()
      )
    `);
    const markerCheck = await pool.query(`
      SELECT 1 FROM _migration_markers WHERE key = 'recipient_fix_v1' LIMIT 1
    `);
    if (markerCheck.rows.length === 0) {
      // Narrowly-scoped predicate:
      //   - SYSTEM message type (not TEXT or GROUP)
      //   - sender_id = 2 (Support) — only Support sends welcome SYSTEM messages
      //   - recipient_id = 2 (Support) — self-addressed, impossible in normal operation
      //   - content matches known welcome message prefix (deterministic template check)
      //   - created before 2026-04-01 (migration ran in March 2026)
      const suspectRows = await pool.query(`
        SELECT id, sender_id, recipient_id, message_type
        FROM messages
        WHERE message_type = 'SYSTEM'
          AND sender_id = 2
          AND recipient_id = 2
          AND content LIKE 'Welcome to inBonaire!%'
          AND created_at < '2026-04-01'
          AND is_deleted IS DISTINCT FROM true
      `);
      if (suspectRows.rows.length > 0) {
        const ids = suspectRows.rows.map((r: any) => r.id);
        logger.warn(`[RecipientFix] Found ${ids.length} SYSTEM message(s) from Support→Support pre-April-2026 (phase-2 artifact). Correcting recipient_id 2→0 (J-son.C): ids=${ids.join(',')}`);
        await pool.query(
          `UPDATE messages SET recipient_id = 0
           WHERE id = ANY($1::int[])
             AND sender_id = 2 AND recipient_id = 2 AND message_type = 'SYSTEM'`,
          [ids]
        );
        const verifyRows = await pool.query(
          `SELECT COUNT(*) AS corrected FROM messages WHERE id = ANY($1::int[]) AND recipient_id = 0`,
          [ids]
        );
        logger.info(`[RecipientFix] Corrected ${verifyRows.rows[0]?.corrected ?? 0} of ${ids.length} messages to recipient_id=0`);
      } else {
        logger.info('[RecipientFix] No corrupted SYSTEM messages (sender=2→recipient=2, pre-April-2026) found');
      }
      // Write one-time execution marker
      await pool.query(`
        INSERT INTO _migration_markers (key) VALUES ('recipient_fix_v1')
        ON CONFLICT (key) DO NOTHING
      `);
    } else {
      logger.info('[RecipientFix] Migration already applied (marker in _migration_markers), skipping');
    }
  } catch (err) {
    logger.error('[RecipientFix] Could not run corrective recipient migration:', err);
  }

  // One-time fix: activate all existing deals belonging to SUPERADMIN-owned businesses.
  // Deals created before the auto-activate feature (Task #195) shipped were left at PENDING.
  // The GET /api/deals filter now bypasses paymentStatus for SUPERADMIN business deals, but
  // we also backfill here so the admin panel and future logic see clean canonical data.
  try {
    const markerCheck = await pool.query(`
      SELECT 1 FROM _migration_markers WHERE key = 'superadmin_deals_activate_v1' LIMIT 1
    `);
    if (markerCheck.rows.length === 0) {
      const result = await pool.query(`
        UPDATE deals d
        SET payment_status = 'PAID',
            is_active      = true,
            paid_at        = NOW()
        FROM businesses b
        JOIN users u ON b.owner_id = u.id
        WHERE d.business_id = b.id
          AND u.role = 'SUPERADMIN'
          AND d.payment_status != 'PAID'
      `);
      logger.info(`[SuperadminDealsFix] Activated ${result.rowCount} SUPERADMIN deal(s) to PAID`);
      await pool.query(`
        INSERT INTO _migration_markers (key) VALUES ('superadmin_deals_activate_v1')
        ON CONFLICT (key) DO NOTHING
      `);
    } else {
      logger.info('[SuperadminDealsFix] Migration already applied, skipping');
    }
  } catch (err) {
    logger.error('[SuperadminDealsFix] Could not activate SUPERADMIN deals:', err);
  }

  app.get('/api/health', async (_req, res) => {
    const start = Date.now();
    try {
      const result = await pool.query('SELECT 1');
      const dbLatency = Date.now() - start;
      res.json({
        status: 'healthy',
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        database: { connected: true, latencyMs: dbLatency },
        memory: {
          heapUsedMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
          rssUsedMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
        },
      });
    } catch (error: any) {
      logger.error('Health check failed - database unreachable:', error.message);
      res.status(503).json({
        status: 'unhealthy',
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        database: { connected: false, error: error.message },
      });
    }
  });

  await registerRoutes(app);

  app.use('/api/firestore', firestoreRoutes);

  app.use('/api/upload', uploadLimiter);
  app.use('/api', uploadRoutes);


  startBillingJobs();
  startVibesJobs();
  startBookingReminderJobs();

  // One-time grace trial for existing businesses without an active subscription
  try {
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 30);

    await db.update(businesses)
      .set({
        isInFreeTrial: true,
        trialEndsAt,
        subscriptionStatus: 'active',
        subscriptionStartDate: new Date(),
        subscriptionType: 'BUSINESS_ACCOUNT',
      })
      .where(
        and(
          or(
            isNull(businesses.subscriptionStatus),
            eq(businesses.subscriptionStatus, 'inactive')
          ),
          isNull(businesses.trialEndsAt)
        )
      );
    logger.info('Grace trial applied to existing businesses without an active subscription');
  } catch (graceError) {
    logger.error('Failed to apply grace trial to existing businesses:', graceError);
  }

  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    let status = 500;
    let message = "Internal Server Error";
    try {
      status = err?.status || err?.statusCode || 500;
      message = safeErrorMessage(err) || "Internal Server Error";
    } catch { /* safe defaults already set */ }

    if (status >= 500) {
      try {
        logger.error(`[Express] Server error on ${req.method} ${req.path}`, {
          status,
          message,
          stack: safeErrorStack(err),
          userId: (req as any).user?.id || req.session?.userId || 'anonymous',
          route: `${req.method} ${req.originalUrl}`,
        });
      } catch { /* prevent crash from logging */ }
    }

    if (!res.headersSent) {
      res.status(status).json({ message });
    }
  });

  const httpServer = createServer(app);
  (globalThis as any).__httpServer = httpServer;

  const isDevMode = (
    process.argv[1]?.endsWith('.ts') ||
    import.meta.url?.endsWith('.ts')
  );
  const env = process.env.NODE_ENV || (isDevMode ? "development" : "production");
  logger.info(`Environment: ${env}`);

  if (!process.env.SENTOO_WEBHOOK_SECRET) {
    logger.warn('[STARTUP] SENTOO_WEBHOOK_SECRET is not set. Sentoo bank payment webhooks will not verify signatures. Set this secret in your environment to enable webhook signature verification.');
  }
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET === 'default-secret') {
    logger.warn('[STARTUP] SESSION_SECRET is not set or uses a default value. Set a strong random string in your environment for secure session management.');
  }
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    logger.info('[STARTUP] VAPID keys present — push notifications are active.');
  } else {
    logger.warn('[STARTUP] VAPID keys not available after initialization — push notifications are disabled.');
  }

  if (env === "development") {
    await setupVite(app, httpServer);
    logger.info("Using Vite development server");
  } else {
    serveStatic(app);
    logger.info("Using static file serving for production");
  }

  const PORT = process.env.PORT || 5000;

  httpServer.on('error', (error: any) => {
    if (error.code === 'EADDRINUSE') {
      logger.error(`Port ${PORT} is already in use. Please kill existing processes or use a different port.`);
      process.exit(1);
    } else {
      logger.error('Server error:', error);
      process.exit(1);
    }
  });

  httpServer.listen({
    port: PORT,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${PORT}`);
  });
})();
