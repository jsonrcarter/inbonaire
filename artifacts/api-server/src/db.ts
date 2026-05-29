import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@workspace/db";
import { logger } from './logger';

// The @neondatabase/serverless package uses WebSocket addEventListener('error', ...)
// which causes the ws library to wrap errors in ErrorEvent objects. ErrorEvent.message
// is a read-only getter, but pg-pool internally tries to SET it (e.g. setting
// "Connection terminated due to connection timeout"). This throws a TypeError that
// crashes the server. Fix: intercept addEventListener('error') and pass the underlying
// plain Error (event.error) instead of the ErrorEvent, so .message remains writable.
class SafeWebSocket extends ws {
  addEventListener(type: string, listener: any, options?: any): void {
    if (type === 'error') {
      const safeListener = (event: any) => {
        if (event && typeof event === 'object' && event.error instanceof Error) {
          listener(event.error);
        } else {
          listener(event);
        }
      };
      super.addEventListener(type as any, safeListener as any, options as any);
    } else {
      super.addEventListener(type as any, listener as any, options as any);
    }
  }
}

neonConfig.webSocketConstructor = SafeWebSocket;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

const isProduction = process.env.NODE_ENV === 'production' ||
  !(process.argv[1]?.endsWith('.ts') || (typeof import.meta !== 'undefined' && import.meta.url?.endsWith('.ts')));

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: isProduction ? 20 : 5,
  idleTimeoutMillis: isProduction ? 30000 : 10000,
  connectionTimeoutMillis: isProduction ? 10000 : 5000,
});

pool.on('error', (err: Error) => {
  logger.error('[DB Pool] Unexpected error on idle client:', { message: err.message });
});

export const db = drizzle({ client: pool, schema });
