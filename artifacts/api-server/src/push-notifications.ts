import { logger } from "./logger";
import { storage } from './storage';
import webpush from 'web-push';
import { db } from './db';
import { platformConfig } from '@workspace/db';
import { eq } from 'drizzle-orm';

let vapidPublicKey = '';
let vapidPrivateKey = '';
const subject = process.env.VAPID_SUBJECT || 'mailto:support@inbonaire.com';
let vapidConfigured = false;

type PreferenceCategory = 'deals' | 'events' | 'messages' | 'orderStatus' | 'nearbyOffers' | 'favoriteUpdates';

async function shouldSendPush(userId: number, category?: PreferenceCategory): Promise<boolean> {
  try {
    const prefs = await storage.getNotificationPreferences(userId);
    if (!prefs) return true;
    if (prefs.pushEnabled === false) return false;
    if (category && prefs[category] === false) return false;
    return true;
  } catch {
    return false;
  }
}

export async function initializeVapid(): Promise<void> {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
    vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
    vapidConfigured = true;
    webpush.setVapidDetails(subject, vapidPublicKey, vapidPrivateKey);
    logger.info('[PUSH] Push notifications are ACTIVE (VAPID from environment).');
    return;
  }

  try {
    const pubRow = await db.select().from(platformConfig).where(eq(platformConfig.key, 'vapid_public_key'));
    const privRow = await db.select().from(platformConfig).where(eq(platformConfig.key, 'vapid_private_key'));

    if (pubRow.length > 0 && privRow.length > 0 && pubRow[0].value && privRow[0].value) {
      vapidPublicKey = pubRow[0].value;
      vapidPrivateKey = privRow[0].value;
      process.env.VAPID_PUBLIC_KEY = vapidPublicKey;
      process.env.VAPID_PRIVATE_KEY = vapidPrivateKey;
      vapidConfigured = true;
      webpush.setVapidDetails(subject, vapidPublicKey, vapidPrivateKey);
      logger.info('[PUSH] Push notifications are ACTIVE (VAPID from database).');
      return;
    }
  } catch (err) {
    logger.warn('[PUSH] Could not read VAPID keys from database, will try to generate:', err);
  }

  try {
    const keys = webpush.generateVAPIDKeys();
    vapidPublicKey = keys.publicKey;
    vapidPrivateKey = keys.privateKey;

    await db.insert(platformConfig).values({ key: 'vapid_public_key', value: vapidPublicKey }).onConflictDoUpdate({ target: platformConfig.key, set: { value: vapidPublicKey, updatedAt: new Date() } });
    await db.insert(platformConfig).values({ key: 'vapid_private_key', value: vapidPrivateKey }).onConflictDoUpdate({ target: platformConfig.key, set: { value: vapidPrivateKey, updatedAt: new Date() } });

    process.env.VAPID_PUBLIC_KEY = vapidPublicKey;
    process.env.VAPID_PRIVATE_KEY = vapidPrivateKey;
    vapidConfigured = true;
    webpush.setVapidDetails(subject, vapidPublicKey, vapidPrivateKey);
    logger.info('[PUSH] VAPID keys auto-generated and persisted to database. Push notifications are ACTIVE.');
  } catch (err) {
    logger.error('[PUSH] Failed to generate/persist VAPID keys. Push notifications are DISABLED.', err);
  }
}

export async function sendNotificationToUser(
  userId: number,
  title: string,
  body: string,
  url: string = '/',
  icon: string = '/images/icon-192x192.svg',
  category?: PreferenceCategory
) {
  if (!vapidConfigured) return false;
  try {
    const allowed = await shouldSendPush(userId, category);
    if (!allowed) return false;

    const subscription = await storage.getNotificationSubscription(userId);
    if (!subscription) return false;

    const payload = JSON.stringify({ title, body, url, icon });

    await webpush.sendNotification({
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.p256dh,
        auth: subscription.auth
      }
    }, payload);

    return true;
  } catch (error) {
    logger.error('Error sending push notification:', error);
    return false;
  }
}

export async function sendNewDealNotification(dealId: number) {
  if (!vapidConfigured) return false;
  try {
    const deal = await storage.getDeal(dealId);
    if (!deal) {
      logger.error(`Deal ${dealId} not found`);
      return false;
    }

    const business = await storage.getBusiness(deal.businessId);
    if (!business) {
      logger.error(`Business ${deal.businessId} not found`);
      return false;
    }

    const subscribers = await storage.getUsersSubscribedToDeals();

    const promises = subscribers.map(sub =>
      sendNotificationToUser(
        sub.userId,
        `New Deal: ${business.name}`,
        deal.title,
        `/deals/${dealId}`,
        deal.imageUrl || '/images/icon-192x192.svg',
        'deals'
      )
    );

    await Promise.allSettled(promises);
    return true;
  } catch (error) {
    logger.error('Error sending deal notifications:', error);
    return false;
  }
}

export async function sendNewEventNotification(eventId: number) {
  if (!vapidConfigured) return false;
  try {
    const event = await storage.getEvent(eventId);
    if (!event) {
      logger.error(`Event ${eventId} not found`);
      return false;
    }

    const dateOptions: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    };
    const formattedDate = event.startDate.toLocaleDateString(undefined, dateOptions);

    const subscribers = await storage.getUsersSubscribedToEvents();

    const promises = subscribers.map(sub =>
      sendNotificationToUser(
        sub.userId,
        `New Event: ${event.title}`,
        `${formattedDate} - ${event.location || 'Bonaire'}`,
        `/events/${eventId}`,
        event.imageUrl || '/images/icon-192x192.svg',
        'events'
      )
    );

    await Promise.allSettled(promises);
    return true;
  } catch (error) {
    logger.error('Error sending event notifications:', error);
    return false;
  }
}

export async function sendOrderStatusNotification(
  order: any,
  newStatus: string
) {
  if (!vapidConfigured) return false;
  try {
    const customerId = order.customerId || order.userId;
    if (!customerId) return false;

    const allowed = await shouldSendPush(customerId, 'orderStatus');
    if (!allowed) return false;

    const business = await storage.getBusiness(order.businessId);
    const businessName = business?.name || 'Business';

    let title = '';
    let body = '';
    let url = `/orders/${order.id}`;

    switch (newStatus) {
      case 'CONFIRMED':
        title = 'Order Confirmed';
        body = `Your order at ${businessName} has been confirmed!`;
        break;
      case 'PREPARING':
        title = 'Order Being Prepared';
        body = `${businessName} is now preparing your order.`;
        break;
      case 'READY':
        title = 'Order Ready for Pickup!';
        body = `Your order at ${businessName} is ready! Head over to pick it up.`;
        break;
      case 'COMPLETED':
        title = 'Order Picked Up';
        body = `Thank you for your order at ${businessName}!`;
        break;
      case 'CANCELLED':
        title = 'Order Cancelled';
        body = `Your order at ${businessName} has been cancelled.`;
        break;
      case 'REJECTED':
        title = 'Order Rejected';
        body = `Your order at ${businessName} was rejected.`;
        break;
      case 'OUT_FOR_DELIVERY':
        title = 'Order Out for Delivery';
        body = `Your order from ${businessName} is on its way!`;
        break;
      default:
        title = 'Order Update';
        body = `Your order at ${businessName} has been updated to: ${newStatus}`;
        break;
    }

    return await sendNotificationToUser(customerId, title, body, url);
  } catch (error) {
    logger.error('Error sending order status notification:', error);
    return false;
  }
}

export async function sendPaymentConfirmationNotification(userId: number, orderNumber: string, amount: string) {
  return sendNotificationToUser(
    userId,
    'Payment Confirmed',
    `Your payment of $${amount} for order #${orderNumber} has been confirmed.`,
    '/orders',
    '/images/icon-192x192.svg',
    'orderStatus'
  );
}

export async function sendRefundCompletionNotification(userId: number, orderNumber: string, amount: string) {
  return sendNotificationToUser(
    userId,
    'Refund Completed',
    `Your refund of $${amount} for order #${orderNumber} has been processed to your wallet.`,
    '/profile?tab=inwallet',
    '/images/icon-192x192.svg',
    'orderStatus'
  );
}

export async function sendGiftReceivedNotification(recipientId: number, senderName: string, giftDescription?: string) {
  return sendNotificationToUser(
    recipientId,
    'You received a gift!',
    giftDescription ? `${senderName} sent you: ${giftDescription}` : `${senderName} sent you a gift!`,
    '/profile?tab=inwallet',
    '/images/icon-192x192.svg',
    'favoriteUpdates'
  );
}

export async function sendGiftAcceptedNotification(senderId: number, recipientName: string) {
  return sendNotificationToUser(
    senderId,
    'Gift Accepted',
    `${recipientName} accepted your gift!`,
    '/profile?tab=inwallet',
    '/images/icon-192x192.svg',
    'favoriteUpdates'
  );
}

export async function sendGiftRejectedNotification(senderId: number, recipientName: string) {
  return sendNotificationToUser(
    senderId,
    'Gift Declined',
    `${recipientName} declined your gift. Funds have been returned to your wallet.`,
    '/profile?tab=inwallet',
    '/images/icon-192x192.svg',
    'favoriteUpdates'
  );
}

export async function sendNewMessageNotification(recipientId: number, senderName: string, messagePreview: string, chatUrl: string) {
  return sendNotificationToUser(
    recipientId,
    `New message from ${senderName}`,
    messagePreview,
    chatUrl,
    '/images/icon-192x192.svg',
    'messages'
  );
}

export function getVapidPublicKey(): string {
  return vapidPublicKey || '';
}

/** Returns true if VAPID keys are active (from env, database, or auto-generated). */
export function isVapidConfigured(): boolean {
  return vapidConfigured;
}
