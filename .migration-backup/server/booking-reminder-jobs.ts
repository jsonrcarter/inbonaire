import { db } from './db';
import { bookings, userNotifications, bookingRemindersSent, type InsertUserNotification } from '../shared/schema';
import { and, eq, gte, lte, or, sql } from 'drizzle-orm';
import { sendNotificationToUser } from './push-notifications';
import { storage } from './storage';
import { logger } from './logger';

const THIRTY_MINUTES = 30 * 60 * 1000;

async function ensureReminderTable(): Promise<boolean> {
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS booking_reminders_sent (
        id SERIAL PRIMARY KEY,
        booking_id INTEGER NOT NULL,
        reminder_type TEXT NOT NULL,
        sent_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS booking_reminder_idx
      ON booking_reminders_sent (booking_id, reminder_type)
    `);
    return true;
  } catch (err) {
    logger.warn('[BookingReminders] Table creation check failed, will retry next cycle:', err);
    return false;
  }
}

async function hasReminderBeenSent(bookingId: number, reminderType: string): Promise<boolean> {
  const existing = await db.select({ id: bookingRemindersSent.id })
    .from(bookingRemindersSent)
    .where(and(
      eq(bookingRemindersSent.bookingId, bookingId),
      eq(bookingRemindersSent.reminderType, reminderType)
    ))
    .limit(1);
  return existing.length > 0;
}

async function markReminderSent(bookingId: number, reminderType: string): Promise<void> {
  await db.insert(bookingRemindersSent)
    .values({ bookingId, reminderType })
    .onConflictDoNothing();
}

async function sendBookingReminders() {
  try {
    const now = new Date();
    const twentyFiveHoursFromNow = new Date(now.getTime() + 25 * 60 * 60 * 1000);

    const upcomingBookings = await db.select().from(bookings)
      .where(and(
        or(
          eq(bookings.status, 'CONFIRMED'),
          eq(bookings.status, 'PENDING')
        ),
        gte(bookings.startTime, now),
        lte(bookings.startTime, twentyFiveHoursFromNow)
      ));

    let sentCount = 0;

    for (const booking of upcomingBookings) {
      try {
        const bookingTime = new Date(booking.startTime);
        const hoursUntil = (bookingTime.getTime() - now.getTime()) / (1000 * 60 * 60);

        const in1HourWindow = hoursUntil <= 1.5 && hoursUntil > 0;
        const in24HourWindow = hoursUntil <= 24.5 && hoursUntil > 23.5;

        if (!in1HourWindow && !in24HourWindow) continue;

        const reminderType = in1HourWindow ? '1h' : '24h';

        const alreadySent = await hasReminderBeenSent(booking.id, reminderType);
        if (alreadySent) continue;

        const business = await storage.getBusiness(booking.businessId);
        const businessName = business?.name || 'your booking';

        const timeDisplay = in1HourWindow ? 'about 1 hour' : 'about 24 hours';

        const title = 'Booking Reminder';
        const body = `Your booking at ${businessName} is coming up in ${timeDisplay}!`;

        const pushSent = await sendNotificationToUser(
          booking.userId,
          title,
          body,
          '/orders',
        );

        if (!pushSent) {
          logger.warn(`[BookingReminders] Push notification failed for booking ${booking.id}, will retry next cycle`);
          continue;
        }

        await markReminderSent(booking.id, reminderType);

        const notifData: InsertUserNotification = {
          userId: booking.userId,
          senderName: 'inBonaire',
          type: 'reminder',
          icon: 'event',
          details: body,
          deepLink: '/orders',
          isRead: false
        };
        await db.insert(userNotifications).values(notifData);

        if (in1HourWindow) {
          await db.update(bookings)
            .set({ reminderSent: true })
            .where(eq(bookings.id, booking.id));
        }

        sentCount++;
      } catch (bookingError) {
        logger.error(`[BookingReminders] Error processing booking ${booking.id}:`, bookingError);
      }
    }

    if (sentCount > 0) {
      logger.info(`[BookingReminders] Sent ${sentCount} booking reminder(s)`);
    }
  } catch (error) {
    logger.error('[BookingReminders] Job failed:', error);
  }
}

let tableEnsured = false;

async function runWithTableCheck() {
  if (!tableEnsured) {
    tableEnsured = await ensureReminderTable();
    if (!tableEnsured) return;
  }
  await sendBookingReminders();
}

export function startBookingReminderJobs() {
  setTimeout(runWithTableCheck, 60_000);
  setInterval(runWithTableCheck, THIRTY_MINUTES);
  logger.info('[BookingReminders] Server-side booking reminder scheduler started (every 30 minutes)');
}
