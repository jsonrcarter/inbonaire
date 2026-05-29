const CACHE_NAME = 'inbonaire-v4';
const APP_SHELL_CACHE = 'inbonaire-shell-v4';
const STATIC_CACHE = 'inbonaire-static-v4';

const ICON_URLS = [
  '/images/icon-192x192.png',
  '/images/icon-512x512.png',
  '/inbonaire-flamingo.png',
];

async function precacheAppShell() {
  const cache = await caches.open(APP_SHELL_CACHE);
  await cache.addAll(ICON_URLS).catch(() => {});

  try {
    const htmlResponse = await fetch('/');
    if (htmlResponse.ok) {
      const html = await htmlResponse.clone().text();
      await cache.put('/', htmlResponse);

      const assetUrls = [];
      const scriptMatches = html.matchAll(/<script[^>]+src="([^"]+)"/g);
      for (const m of scriptMatches) {
        if (m[1].startsWith('/')) assetUrls.push(m[1]);
      }
      const linkMatches = html.matchAll(/<link[^>]+href="([^"]+)"[^>]*rel="stylesheet"/g);
      for (const m of linkMatches) {
        if (m[1].startsWith('/')) assetUrls.push(m[1]);
      }
      const linkMatches2 = html.matchAll(/<link[^>]*rel="stylesheet"[^>]+href="([^"]+)"/g);
      for (const m of linkMatches2) {
        if (m[1].startsWith('/') && !assetUrls.includes(m[1])) assetUrls.push(m[1]);
      }

      if (assetUrls.length > 0) {
        const staticCache = await caches.open(STATIC_CACHE);
        await staticCache.addAll(assetUrls).catch(() => {});
      }
    }
  } catch (_) {}
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheAppShell());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const keepCaches = [CACHE_NAME, APP_SHELL_CACHE, STATIC_CACHE];
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => !keepCaches.includes(name))
          .map((name) => caches.delete(name))
      );
    })
  );
  return self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws')) {
    return;
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(APP_SHELL_CACHE).then((cache) => cache.put('/', clone));
        }
        return response;
      }).catch(() => {
        return caches.match('/') || new Response(
          '<html><body style="display:flex;align-items:center;justify-content:center;min-height:100vh;font-family:system-ui;text-align:center;padding:2rem"><div><img src="/images/icon-192x192.png" width="80" height="80" style="border-radius:16px;margin:0 auto 1rem" /><h1 style="font-size:1.25rem;margin-bottom:.5rem">You\'re offline</h1><p style="color:#666">Please check your internet connection and try again.</p><button onclick="location.reload()" style="margin-top:1rem;padding:.6rem 1.5rem;background:#FF9500;color:#fff;border:none;border-radius:.5rem;cursor:pointer;font-size:.9rem">Retry</button></div></body></html>',
          { headers: { 'Content-Type': 'text/html' } }
        );
      })
    );
    return;
  }

  if (
    event.request.destination === 'script' ||
    event.request.destination === 'style' ||
    url.pathname.startsWith('/assets/')
  ) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(event.request, clone));
          }
          return response;
        }).catch(() => caches.match(event.request) || new Response('', { status: 404 }));
      })
    );
    return;
  }

  if (event.request.destination === 'font') {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(event.request, clone));
          }
          return response;
        }).catch(() => new Response('', { status: 404 }));
      })
    );
    return;
  }

  if (event.request.destination === 'image') {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        }).catch(() => new Response('', { status: 404 }));
      })
    );
    return;
  }
});

self.addEventListener('push', (event) => {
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
    icon: data.icon || '/images/icon-192x192.png',
    badge: '/images/icon-192x192.png',
    vibrate: [200, 100, 200],
    data: { url: data.url || '/', ...(data.data || {}) },
    actions: data.actions || [],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Focus an existing window if already open (iOS Safari behaviour)
      for (const client of clientList) {
        if (client.url === url && 'focus' in client) return client.focus();
      }
      return clients.openWindow(url);
    })
  );
});

// iOS Safari 16.4+ requires pushsubscriptionchange to re-subscribe automatically
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    self.registration.pushManager.getSubscription().then((subscription) => {
      if (subscription) return subscription;
      // Re-subscribe using the stored application server key (VAPID public key)
      return self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: self.__VAPID_PUBLIC_KEY__ || undefined,
      });
    }).then((newSubscription) => {
      if (!newSubscription) return;
      // Notify the app server of the updated subscription endpoint
      return fetch('/api/push/resubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: newSubscription }),
      }).catch(() => {});
    })
  );
});

// iOS standalone mode detection: post message to clients so app can request push permission
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'IOS_CHECK_PUSH_PERMISSION') {
    self.registration.pushManager.getSubscription().then((sub) => {
      event.source && event.source.postMessage({
        type: 'IOS_PUSH_STATUS',
        subscribed: !!sub,
        endpoint: sub ? sub.endpoint : null,
      });
    });
  }
});
