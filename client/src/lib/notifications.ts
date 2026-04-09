import { apiRequest } from './queryClient';

// Service Worker Registration
export async function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.register('/service-worker.js');
      if (import.meta.env.DEV) console.log('Service Worker registered:', registration);
      return registration;
    } catch (error) {
      console.error('Service Worker registration failed:', error);
      return null;
    }
  }
  return null;
}

// Permission Request
export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) {
    if (import.meta.env.DEV) console.log('This browser does not support notifications');
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  const permission = await Notification.requestPermission();
  return permission === 'granted';
}

// Subscribe to Push Notifications
export async function subscribeToPushNotifications(vapidPublicKey: string) {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      if (import.meta.env.DEV) console.log('Push notifications not supported');
      return null;
    }

    // Get service worker registration
    const registration = await navigator.serviceWorker.ready;
    
    // Check for existing subscription
    let subscription = await registration.pushManager.getSubscription();
    
    // Unsubscribe if already subscribed
    if (subscription) {
      await subscription.unsubscribe();
    }
    
    // Subscribe with the VAPID public key
    const options: PushSubscriptionOptionsInit = {
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource
    };
    
    subscription = await registration.pushManager.subscribe(options);
    if (import.meta.env.DEV) console.log('Push notification subscription:', subscription);
    
    return subscription;
  } catch (error) {
    console.error('Error subscribing to push notifications:', error);
    return null;
  }
}

// Send subscription to server
export async function sendSubscriptionToServer(subscription: PushSubscription) {
  try {
    const subData = subscription.toJSON();
    const response = await apiRequest('POST', '/api/notifications/subscription', {
      endpoint: subData.endpoint,
      expirationTime: subData.expirationTime,
      keys: subData.keys
    });
    
    if (!response.ok) {
      throw new Error('Failed to save subscription on server');
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error sending subscription to server:', error);
    throw error;
  }
}

// Remove subscription from server and browser
export async function removeSubscriptionFromServer() {
  try {
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();
      }
    }

    const response = await apiRequest('DELETE', '/api/notifications/subscription');
    
    if (!response.ok) {
      throw new Error('Failed to remove subscription from server');
    }
    
    return true;
  } catch (error) {
    console.error('Error removing subscription from server:', error);
    throw error;
  }
}

// Get notification preferences
export async function getNotificationPreferences() {
  try {
    const response = await apiRequest('GET', '/api/notifications/preferences');
    
    if (!response.ok) {
      throw new Error('Failed to fetch notification preferences');
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error fetching notification preferences:', error);
    throw error;
  }
}

// Update notification preferences
export async function updateNotificationPreferences(preferences: Partial<{
  deals: boolean;
  events: boolean;
  nearbyOffers: boolean;
  messages: boolean;
  favoriteUpdates: boolean;
  orderStatus: boolean;
  pushEnabled: boolean;
  emailEnabled: boolean;
  callsEnabled: boolean;
  videoCallsEnabled: boolean;
}>) {
  try {
    const response = await apiRequest('PUT', '/api/notifications/preferences', preferences);
    
    if (!response.ok) {
      throw new Error('Failed to update notification preferences');
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error updating notification preferences:', error);
    throw error;
  }
}

// Helper function to convert base64 to Uint8Array
// (needed for applicationServerKey)
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  
  return outputArray;
}