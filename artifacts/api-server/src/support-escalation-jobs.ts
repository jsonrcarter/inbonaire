/**
 * support-escalation-jobs.ts
 * Background jobs for support ticket automation:
 * 1. Auto-escalate stale open tickets (no agent reply in 24h) every 15 minutes
 */

import { storage } from './storage';
import { logger } from './logger';
import { db } from './db';
import { supportTickets, users } from '@workspace/db';
import { and, eq, lt, isNull, ne, or, isNotNull } from 'drizzle-orm';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

async function checkStaleTickets(): Promise<void> {
  try {
    const cutoff = new Date(Date.now() - TWENTY_FOUR_HOURS_MS);

    // Stale means one of:
    // a) OPEN with no agent reply ever AND ticket itself is older than 24h (new tickets are not stale yet)
    // b) OPEN with an agent reply that was more than 24h ago
    const staleTickets = await db
      .select()
      .from(supportTickets)
      .where(
        and(
          eq(supportTickets.status, 'OPEN'),
          ne(supportTickets.priority, 'URGENT'),
          or(
            and(
              isNull(supportTickets.lastAgentReplyAt),
              lt(supportTickets.createdAt, cutoff)
            ),
            and(
              isNotNull(supportTickets.lastAgentReplyAt),
              lt(supportTickets.lastAgentReplyAt, cutoff)
            )
          )
        )
      );

    if (staleTickets.length === 0) return;

    // Find available Admin/Superadmin users (prefer agentStatus = 'online')
    const adminUsers = await db
      .select()
      .from(users)
      .where(
        or(
          eq(users.role, 'ADMIN'),
          eq(users.role, 'SUPERADMIN')
        )
      );

    if (adminUsers.length === 0) {
      logger.warn('[SupportEscalation] No admin users available to assign escalated tickets');
      return;
    }

    // Prefer online admins, fall back to any available admin
    const onlineAdmins = adminUsers.filter(u => u.agentStatus === 'online');
    const pool = onlineAdmins.length > 0 ? onlineAdmins : adminUsers;

    logger.info(`[SupportEscalation] Found ${staleTickets.length} stale ticket(s) — escalating to admin pool`);

    for (const ticket of staleTickets) {
      try {
        // Random selection across the pool (online-first); avoids predictable round-robin
        const assignee = pool[Math.floor(Math.random() * pool.length)];
        const prefs = assignee.supportNotificationPrefs;
        const shouldNotify = !prefs || prefs.ticketEscalated !== false;

        // Bump priority, assign to admin, set to IN_PROGRESS
        await db
          .update(supportTickets)
          .set({
            priority: 'URGENT',
            assignedTo: assignee.id,
            status: 'IN_PROGRESS',
            updatedAt: new Date(),
          })
          .where(eq(supportTickets.id, ticket.id));

        // Add visible system message to ticket thread
        await storage.createSupportChatMessage({
          ticketId: ticket.id,
          senderId: assignee.id,
          senderRole: 'SYSTEM',
          message: `⚠️ Auto-escalated: This ticket had no agent response for 24+ hours. Priority upgraded to URGENT and assigned to admin.`,
        });

        // Send in-app notification to the assigned admin (respects their prefs)
        if (shouldNotify) {
          await storage.createUserNotification({
            userId: assignee.id,
            senderName: 'System',
            senderPhoto: null,
            type: 'ticket_escalated',
            details: `Ticket #${ticket.id} from ${ticket.userName} has been auto-escalated to URGENT (no agent response in 24h).`,
            icon: 'alert-circle',
            deepLink: '/support-dashboard',
            isRead: false,
          });
        }

        logger.info(`[SupportEscalation] Escalated ticket #${ticket.id} → URGENT, assigned to admin ${assignee.id}`);
      } catch (ticketErr) {
        logger.error(`[SupportEscalation] Error escalating ticket #${ticket.id}:`, ticketErr);
      }
    }
  } catch (error) {
    logger.error('[SupportEscalation] checkStaleTickets job failed:', error);
  }
}

export function startSupportEscalationJobs(): void {
  // Run once shortly after startup, then every 15 minutes
  setTimeout(checkStaleTickets, 90_000);
  setInterval(checkStaleTickets, FIFTEEN_MINUTES);
  logger.info('[SupportEscalation] Stale ticket auto-escalation scheduler started (every 15 minutes)');
}
