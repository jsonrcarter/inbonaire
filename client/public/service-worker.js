// inBonaire Service Worker
// This service worker handles push notifications and offline capabilities

const CACHE_NAME = 'inbonaire-v1';

// Install event - cache essential resources
self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Service Worker: Clearing old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  return self.clients.claim();
});

// Fetch event - serve from cache when offline
self.addEventListener('fetch', (event) => {
  // Let the browser handle all requests normally
  // We're primarily using this service worker for push notifications
  return;
});

// Push notification event
self.addEventListener('push', (event) => {
  console.log('Service Worker: Push notification received');
  
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'inBonaire', body: event.data.text() };
    }
  }

  const title = data.title || 'inBonaire';
  const options = {
    body: data.body || 'You have a new notification',
    icon: '/inbonaire-flamingo.png',
    badge: '/inbonaire-flamingo.png',
    vibrate: [200, 100, 200],
    data: data.data || {},
    actions: data.actions || []
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Notification click event
self.addEventListener('notificationclick', (event) => {
  console.log('Service Worker: Notification clicked');
  
  event.notification.close();

  // Handle notification click - open the app
  event.waitUntil(
    clients.openWindow(event.notification.data.url || '/')
  );
});
