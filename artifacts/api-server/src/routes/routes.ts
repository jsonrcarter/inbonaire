import type { Express, Request } from "express";
import { createServer, type Server } from "http";
import { storage } from "../storage";
import { setupAuth } from "../auth";
import { contentModerationMiddleware } from "../content-moderation";
import { safeErrorMessage } from "../utils/errors";
import { businesses, poolShares, poolParticipants } from "@workspace/db";
import type { User as SchemaUser } from "@workspace/db";
import { db } from "../db";
import { eq, and } from "drizzle-orm";
import { initializeVapid } from "../push-notifications";
import { logger } from "../logger";
import { WebSocketServer } from 'ws';
import WebSocket from 'ws';
import { initializeAdCampaigns } from "../ad-campaign-service";
import { syncManager } from '../sync-manager';
import { onlineUserIds, logRouteError, recordResponseTime } from './shared';
import { broadcastToUser, registerUserSocket, unregisterUserSocket, setGlobalWss } from './realtime';
import { registerObjectStorageRoutes } from '../replit_integrations/object_storage';

import { registerTourRoutes } from "./tours";
import { registerBookingRoutes } from "./bookings";
import { registerDineInRoutes } from "./dine-in";
import { registerServicesStaffRoutes } from "./services-staff";
import { registerSupportRoutes } from "./support";
import { registerChallengeRoutes } from "./challenge";
import { registerUploadRoutes } from "./uploads";
import { registerInventoryRoutes } from "./inventory";
import { registerPosStaffRoutes } from "./pos-staff";
import { registerProductRoutes } from "./products";
import { registerTradingRoutes } from "./trading";
import { registerGiftCardRoutes } from "./gift-cards";
import { registerRentalRoutes } from "./rentals";
import { registerLoyaltyRoutes } from "./loyalty";
import { registerInBonaireProfileRoutes } from "./inbonaire-profile";
import { registerDriverRoutes } from "./driver";
import { registerAdminMiscRoutes } from "./admin-misc";
import { registerMiscEndpointsRoutes } from "./misc-endpoints";
import { registerSupportMiscRoutes } from "./support-misc";
import { registerPaymentTailRoutes } from "./payment-tail";
import { registerAdminUserMgmtRoutes } from "./admin-user-mgmt";
import { registerAdminContentRoutes } from "./admin-content";
import { registerUserProfileRoutes } from "./user-profile";
import { registerBudgetSystemRoutes } from "./budget-system";
import { registerBusinessCreditsRoutes } from "./business-credits";
import { registerAdsDealsRoutes } from "./ads-deals";
import { registerKnowledgeMessagesRoutes } from "./knowledge-messages";
import { registerGoLiveRoutes } from "./go-live";
import { registerAnalyticsRoutes } from "./analytics";
import { registerMenuRoutes } from "./menu";
import { registerFavoritesPoolsRoutes } from "./favorites-pools";
import { registerOrderRoutes } from "./orders";
import { registerEventsRoutes } from "./events";
import { registerAdminDashboardRoutes } from "./admin-dashboard";
import { registerTeamsRoutes } from "./teams";
import { registerUserCommerceRoutes } from "./user-commerce";
import { registerGiftsRoutes } from "./gifts";
import { registerCronJobRoutes } from "./cron-jobs";
import { registerAdminSuperadminRoutes } from "./admin-superadmin";
import { registerPaymentSecurityRoutes } from "./payment-security";

declare global {
  namespace Express {
    interface User extends SchemaUser {}
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  await initializeVapid();
  await initializeAdCampaigns();

  // Request timing middleware — records real response time for system metrics
  app.use((req, _res, next) => {
    const start = Date.now();
    _res.on('finish', () => { recordResponseTime(Date.now() - start); });
    return next();
  });

  // Global forced-password-change gate — runs before every route handler
  const FORCED_CHANGE_ALLOWED = new Set([
    '/api/user/forced-change-password',
    '/api/logout',
    '/api/user',
  ]);
  app.use('/api', (req: any, res: any, next: any) => {
    if (req.user && req.user.passwordResetRequired) {
      const fullPath = `/api${req.path}`;
      if (!FORCED_CHANGE_ALLOWED.has(fullPath)) {
        return res.status(403).json({ error: 'PASSWORD_CHANGE_REQUIRED', message: 'Please change your password before continuing.' });
      }
    }
    return next();
  });

  // Setup authentication routes
  setupAuth(app);

  // View-mode middleware — reads X-View-Mode header sent by superadmin in consumer mode
  app.use((req, _res, next) => {
    const viewModeHeader = req.headers['x-view-mode'];
    (req as Request & { viewMode?: string }).viewMode = viewModeHeader === 'consumer' ? 'consumer' : 'admin';
    return next();
  });

  // Content moderation middleware (after auth so req.user is populated)
  app.use(contentModerationMiddleware);

  registerObjectStorageRoutes(app);

  // ── Tours / Bookings / Dine-in / Services / Support sub-modules ──────────
  registerTourRoutes(app);
  registerBookingRoutes(app);
  registerDineInRoutes(app);
  registerServicesStaffRoutes(app);
  registerSupportRoutes(app);

  // ── Challenge / Uploads / Inventory / POS / Products ────────────────────
  registerChallengeRoutes(app);
  registerUploadRoutes(app);
  registerInventoryRoutes(app);
  registerPosStaffRoutes(app);
  registerProductRoutes(app);

  // ── WebSocket server ─────────────────────────────────────────────────────
  const httpServer = createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/api/ws' });
  setGlobalWss(wss);

  wss.on('error', (err: unknown) => {
    try {
      logger.error(`[WebSocket Server] Error: ${safeErrorMessage(err)}`);
    } catch { /* prevent crash */ }
  });

  const connectedClients = new Map<string, { ws: WebSocket; teamCode: string | null; userId: number | null }>();
  const teamsConnections = new Map<string, Set<string>>();

  const getSessionUserId = (req: any): Promise<number | null> => {
    return new Promise((resolve) => {
      try {
        const cookieHeader = req?.headers?.cookie;
        if (!cookieHeader) return resolve(null);
        const sessionCookieName = 'inbonaire.sid';
        const cookies = cookieHeader.split(';').reduce((acc: Record<string, string>, c: string) => {
          const [key, ...val] = c.trim().split('=');
          acc[key] = val.join('=');
          return acc;
        }, {} as Record<string, string>);
        const rawSid = cookies[sessionCookieName];
        if (!rawSid) return resolve(null);
        const decoded = decodeURIComponent(rawSid);
        let sid: string;
        if (decoded.startsWith('s:')) {
          const dotIndex = decoded.indexOf('.', 2);
          sid = dotIndex > 0 ? decoded.substring(2, dotIndex) : decoded.substring(2);
        } else {
          sid = decoded;
        }
        storage.sessionStore.get(sid, (err: any, session: any) => {
          if (err || !session) return resolve(null);
          const userId = session?.passport?.user;
          resolve(userId ? Number(userId) : null);
        });
      } catch {
        resolve(null);
      }
    });
  };

  wss.on('connection', async (ws: WebSocket, req: any) => {
    logger.debug('Client connected to WebSocket');
    const clientId = Math.random().toString(36).substring(7);
    const authenticatedUserId = await getSessionUserId(req);
    connectedClients.set(clientId, { ws, teamCode: null, userId: authenticatedUserId });
    if (authenticatedUserId) registerUserSocket(authenticatedUserId, ws);

    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'connected', message: 'Connected to inBonaire WebSocket server' }));
    }

    ws.on('message', async (message: Buffer) => {
      try {
        const data = JSON.parse(message.toString());
        logger.debug('Received WebSocket message:', data.type);

        if (data.type === 'USER_IDENTIFY' && typeof data.userId === 'number') {
          const client = connectedClients.get(clientId);
          if (client) {
            client.userId = data.userId;
            onlineUserIds.add(data.userId);
            registerUserSocket(data.userId, ws);
          }
        }

        if (data.type === 'CONNECT_TO_TEAMS') {
          const client = connectedClients.get(clientId);
          if (client) {
            client.teamCode = data.teamCode;
            client.userId = data.userId;
            if (!teamsConnections.has(data.teamCode)) {
              teamsConnections.set(data.teamCode, new Set());
            }
            teamsConnections.get(data.teamCode)!.add(clientId);
            logger.debug(`Client ${clientId} connected to team ${data.teamCode}`);
          }
        }

        if (data.type === 'DISCONNECT_FROM_TEAMS') {
          const client = connectedClients.get(clientId);
          if (client && client.teamCode) {
            const teamClients = teamsConnections.get(client.teamCode);
            if (teamClients) {
              teamClients.delete(clientId);
              if (teamClients.size === 0) teamsConnections.delete(client.teamCode);
            }
            client.teamCode = null;
            logger.debug(`Client ${clientId} disconnected from teams`);
          }
        }

        if (data.type === 'SYNC_TO_TEAMS') {
          const teamClients = teamsConnections.get(data.teamCode);
          if (teamClients) {
            teamClients.forEach(targetClientId => {
              const targetClient = connectedClients.get(targetClientId);
              if (targetClient && targetClient.ws.readyState === WebSocket.OPEN && targetClientId !== clientId) {
                targetClient.ws.send(JSON.stringify({ type: 'TEAMS_SYNC', data: data.payload }));
              }
            });
          }
        }

        if (data.type === 'ORDER_STATUS_UPDATE') {
          wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({ type: 'ORDER_STATUS_UPDATE', data }));
            }
          });
        }

        if (data.type === 'GROUP_ORDER_UPDATE') {
          wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({ type: 'GROUP_ORDER_UPDATE', data }));
            }
          });
        }

        if (data.type === 'PAYMENT_POOL_UPDATE') {
          wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({ type: 'PAYMENT_POOL_UPDATE', data }));
            }
          });
        }

        if (data.type === 'register_sync') {
          if (!authenticatedUserId) {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', data: { message: 'Authentication required for sync registration' } }));
            }
            return;
          }
          const appType = data.appType || 'customer';
          const bId = data.businessId ? Number(data.businessId) : undefined;
          if (appType === 'business' && bId) {
            const user = await storage.getUser(authenticatedUserId);
            const business = await storage.getBusiness(bId);
            if (!business || !user) {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'error', data: { message: 'Business not found' } }));
              }
              return;
            }
            const isOwner = business.ownerId === authenticatedUserId;
            const businessAccount = await storage.getBusinessAccountByUserId(authenticatedUserId);
            const isAssociated = businessAccount && businessAccount.businessId === bId;
            const isAdmin = user.role === 'ADMIN' || user.role === 'SUPERADMIN';
            if (!isOwner && !isAssociated && !isAdmin) {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'error', data: { message: 'Not authorized for this business' } }));
              }
              return;
            }
          }
          syncManager.addClient(clientId, ws, appType, authenticatedUserId, bId);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'sync_registered', data: { clientId, appType } }));
          }
        }

        if (data.type === 'TYPING_START' || data.type === 'TYPING_STOP') {
          const recipientId = data.data?.recipientId;
          const senderId = data.data?.senderId ?? authenticatedUserId;
          if (typeof recipientId === 'number') {
            broadcastToUser(recipientId, {
              type: data.type,
              data: { senderId, senderName: data.data?.senderName ?? 'Someone' },
            });
          }
        }

        if (data.type === 'POOL_ITEM_REMOVAL_EXPIRED') {
          const businessId: number | undefined = typeof data.businessId === 'number' ? data.businessId : undefined;
          const poolId: number | undefined = typeof data.poolId === 'number' ? data.poolId : undefined;
          if (typeof businessId === 'number' && typeof poolId === 'number') {
            try {
              const poolRow = await db
                .select({ creatorId: poolShares.creatorId, businessId: poolShares.businessId })
                .from(poolShares)
                .where(and(eq(poolShares.id, poolId), eq(poolShares.businessId, businessId)))
                .limit(1);
              if (!poolRow[0]) return;
              const isCreator = poolRow[0].creatorId === authenticatedUserId;
              const participantRow = await db
                .select({ id: poolParticipants.id })
                .from(poolParticipants)
                .where(and(eq(poolParticipants.poolId, poolId), eq(poolParticipants.userId, authenticatedUserId as number)))
                .limit(1);
              if (!isCreator && !participantRow[0]) return;
              const bizRows = await db
                .select({ ownerId: businesses.ownerId })
                .from(businesses)
                .where(eq(businesses.id, businessId))
                .limit(1);
              if (bizRows[0]) {
                broadcastToUser(bizRows[0].ownerId!, {
                  type: 'POOL_ITEM_REMOVAL_EXPIRED',
                  poolId,
                  businessId,
                  data: data.data,
                });
              }
            } catch (e) {
              logger.warn('Failed to relay pool expiry hint:', e);
            }
          }
        }

        if (
          data.type === 'CALL_OFFER' ||
          data.type === 'CALL_ANSWER' ||
          data.type === 'CALL_ICE_CANDIDATE' ||
          data.type === 'CALL_HANGUP' ||
          data.type === 'CALL_REJECT'
        ) {
          const targetUserId = typeof data.targetUserId === 'number' ? data.targetUserId : null;
          if (targetUserId != null && authenticatedUserId != null) {
            const friendship = await storage.getFriendshipBetweenUsers(authenticatedUserId, targetUserId).catch(() => null);
            if (!friendship || friendship.status !== 'ACCEPTED') {
              return;
            }
            broadcastToUser(targetUserId, {
              ...data,
              fromUserId: authenticatedUserId,
            });
          }
        }

        if (ws.readyState === WebSocket.OPEN && data.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', data }));
        }
      } catch (error) {
        logRouteError('Error processing WebSocket message', error);
      }
    });

    ws.on('error', (err: unknown) => {
      try {
        logger.warn(`WebSocket error for client ${clientId}: ${safeErrorMessage(err)}`);
      } catch { /* prevent crash */ }
    });

    ws.on('close', () => {
      logger.debug(`Client ${clientId} disconnected from WebSocket`);
      const client = connectedClients.get(clientId);
      if (client && client.teamCode) {
        const teamClients = teamsConnections.get(client.teamCode);
        if (teamClients) {
          teamClients.delete(clientId);
          if (teamClients.size === 0) teamsConnections.delete(client.teamCode);
        }
      }
      syncManager.removeClient(clientId);
      if (client?.userId) {
        unregisterUserSocket(client.userId, ws);
        const stillConnected = Array.from(connectedClients.values()).some(
          c => c !== client && c.userId === client.userId
        );
        if (!stillConnected) onlineUserIds.delete(client.userId);
      }
      syncManager.removeClient(clientId);
      connectedClients.delete(clientId);
    });
  });

  // ── Feature sub-modules ───────────────────────────────────────────────────
  registerTradingRoutes(app);
  registerGiftCardRoutes(app);
  registerAdminUserMgmtRoutes(app);
  registerAdminContentRoutes(app);
  registerUserProfileRoutes(app);
  registerBudgetSystemRoutes(app);
  registerBusinessCreditsRoutes(app);
  registerAdsDealsRoutes(app);
  registerKnowledgeMessagesRoutes(app);
  registerGoLiveRoutes(app);
  registerAnalyticsRoutes(app);
  registerMenuRoutes(app);
  registerFavoritesPoolsRoutes(app);
  registerOrderRoutes(app);
  registerEventsRoutes(app);
  registerAdminDashboardRoutes(app);
  registerTeamsRoutes(app);
  registerUserCommerceRoutes(app);
  registerGiftsRoutes(app);
  registerCronJobRoutes(app);
  registerAdminSuperadminRoutes(app);
  registerRentalRoutes(app);
  registerLoyaltyRoutes(app);
  registerInBonaireProfileRoutes(app);
  registerDriverRoutes(app);
  registerAdminMiscRoutes(app);
  registerMiscEndpointsRoutes(app);
  registerSupportMiscRoutes(app);
  registerPaymentTailRoutes(app);
  registerPaymentSecurityRoutes(app);

  return httpServer;
}
