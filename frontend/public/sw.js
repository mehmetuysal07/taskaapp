self.addEventListener('push', event => {
  if (!event.data) return;
  const { title, body, id, url } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, {
    body, tag: id, icon: '/icon-192.png', data: { url },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url ?? '/dashboard', self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async windows => {
    const current = windows.find(client => client.url === target.href);
    if (current) return current.focus();
    return self.clients.openWindow(target.href);
  }));
});
