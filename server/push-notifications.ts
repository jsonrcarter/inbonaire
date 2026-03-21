import { logger } from "./logger";
import { storage } from './storage';
import webpush from 'web-push';

const vapidPublicKey = process.env.VAPID_PUBLIC_KEY || '';
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY || '';
const subject = process.env.VAPID_SUBJECT || 'mailto:support@inbonaire.com';
const vapidConfigured = !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

if (vapidConfigured) {
  webpush.setVapidDetails(subject, vapidPublicKey, vapidPrivateKey);
} else {
  logger.warn('VAPID keys not configured — push notifications will be disabled');
}

/**
 * Send a push notification to a specific user
 */
export async function sendNotificationToUser(
  userId: number,
  title: string,
  body: string,
  url: string = '/',
  icon: string = '/images/icon-192x192.svg'
) {
  if (!vapidConfigured) return false;
  try {
    const subscription = await storage.getNotificationSubscription(userId);
    
    if (!subscription) {
      console.log(`User ${userId} doesn't have a push subscription`);
      return false;
    }
    
    // Prepare the payload
    const payload = JSON.stringify({
      title,
      body,
      url,
      icon
    });
    
    // Send the notification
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

/**
 * Send notification about a new deal to all subscribed users
 */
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
    
    // Get all users subscribed to deals
    const subscribers = await storage.getUsersSubscribedToDeals();
    
    // Send notifications
    const promises = subscribers.map(sub => {
      return webpush.sendNotification({
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth
        }
      }, JSON.stringify({
        title: `New Deal: ${business.name}`,
        body: deal.title,
        url: `/deals/${dealId}`,
        icon: deal.imageUrl || '/images/icon-192x192.svg'
      }));
    });
    
    await Promise.allSettled(promises);
    
    return true;
  } catch (error) {
    logger.error('Error sending deal notifications:', error);
    return false;
  }
}

/**
 * Send notification about a new event to all subscribed users
 */
export async function sendNewEventNotification(eventId: number) {
  if (!vapidConfigured) return false;
  try {
    const event = await storage.getEvent(eventId);
    if (!event) {
      logger.error(`Event ${eventId} not found`);
      return false;
    }
    
    // Format the date
    const dateOptions: Intl.DateTimeFormatOptions = { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    };
    const formattedDate = event.startDate.toLocaleDateString(undefined, dateOptions);
    
    // Get all users subscribed to events
    const subscribers = await storage.getUsersSubscribedToEvents();
    
    // Send notifications
    const promises = subscribers.map(sub => {
      return webpush.sendNotification({
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth
        }
      }, JSON.stringify({
        title: `New Event: ${event.title}`,
        body: `${formattedDate} - ${event.location || 'Bonaire'}`,
        url: `/events/${eventId}`,
        icon: event.imageUrl || '/images/icon-192x192.svg'
      }));
    });
    
    await Promise.allSettled(promises);
    
    return true;
  } catch (error) {
    logger.error('Error sending event notifications:', error);
    return false;
  }
}

/**
 * Send notification when order status changes
 */
export async function sendOrderStatusNotification(
  order: any,
  newStatus: string
) {
  if (!vapidConfigured) return false;
  try {
    if (!order.customerId) return false;
    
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
      default:
        return false;
    }
    
    return await sendNotificationToUser(
      order.customerId,
      title,
      body,
      url
    );
  } catch (error) {
    logger.error('Error sending order status notification:', error);
    return false;
  }
}

/**
 * Get the VAPID public key for subscription
 */
export function getVapidPublicKey(): string {
  return vapidPublicKey || '';
}