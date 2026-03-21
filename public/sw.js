const CACHE_NAME = 'sinkemlab-v2';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll([
        '/',
        '/manifest.json',
        '/icon-192.png',
        '/icon-512.png',
      ]);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => {
      return Promise.all(
        names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, clone);
        });
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

// ===== NOTIFICATIONS =====

// Handle notification click — open the app
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      // Focus existing window or open new one
      for (const client of clients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow('/');
    })
  );
});

// Handle periodic background check (triggered by main app)
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CHECK_REMINDERS') {
    checkReminders();
  }
});

async function checkReminders() {
  try {
    const res = await fetch('/api/reminders/check');
    const alerts = await res.json();

    if (!Array.isArray(alerts)) return;

    const pending = alerts.filter(a => a.status === 'pending');
    if (pending.length === 0) return;

    // Group by type
    const flavorAlerts = pending.filter(a => a.ruleName.includes('goût'));
    const pickupAlerts = pending.filter(a => !a.ruleName.includes('goût'));

    if (flavorAlerts.length > 0) {
      const names = flavorAlerts.map(a => a.clientName).join(', ');
      self.registration.showNotification('🎂 Goûts en attente', {
        body: `${flavorAlerts.length} client${flavorAlerts.length > 1 ? 's' : ''} n'ont pas choisi leur goût : ${names}`,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: 'flavor-reminder',
        renotify: true,
      });
    }

    if (pickupAlerts.length > 0) {
      const names = pickupAlerts.map(a => a.clientName).join(', ');
      self.registration.showNotification('📦 Infos récupération', {
        body: `${pickupAlerts.length} message${pickupAlerts.length > 1 ? 's' : ''} de récupération à envoyer : ${names}`,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: 'pickup-reminder',
        renotify: true,
      });
    }
  } catch (e) {
    console.error('SW: Failed to check reminders', e);
  }
}
