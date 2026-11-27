/* ふれあい場 Service Worker：Web Push の受信専用（キャッシュは持たない） */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(clients.claim()); });
self.addEventListener('push', function (e) {
  var d = { title: 'ふれあい場', body: 'トークが届いたよ' };
  try { if (e.data) d = Object.assign(d, e.data.json()); } catch (err) {}
  e.waitUntil(self.registration.showNotification(d.title, {
    body: d.body, tag: 'fa-talk'
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) { if (list[i].focus) return list[i].focus(); }
    return clients.openWindow('./');
  }));
});
