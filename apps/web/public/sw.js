// Only answers when the app is opened without internet: shows /offline.html instead of the
// browser's error page. Nothing of the person is ever stored here: no page, no API answer.
// Changed offline.html or theme.js? Change the version, so phones fetch them again.
const CACHE = 'offline-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(['/offline.html', '/theme.js']))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { pathname } = new URL(event.request.url);
  if (event.request.mode === 'navigate')
    event.respondWith(fetch(event.request).catch(() => caches.match('/offline.html')));
  else if (pathname === '/theme.js')
    event.respondWith(fetch(event.request).catch(() => caches.match('/theme.js')));
});
