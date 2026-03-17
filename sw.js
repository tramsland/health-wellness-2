const CACHE = 'stcroix-wellness-v1';

const FILES = [
  '/',
  '/index.html',
  '/today.html',
  '/exercise.html',
  '/daily.html',
  '/diet.html',
  '/weight.html',
  '/shopping.html',
  '/ferments.html',
  '/wellness.html',
  '/meditation.html',
  '/gratitude.html',
  '/mobility.html',
  '/progression.html',
  '/mealprep.html',
  '/heart.html',
  '/travel.html',
  '/amazon.html',
  '/db.js',
  '/manifest.json',
];

// Install — cache all files
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(FILES))
  );
  self.skipWaiting();
});

// Activate — clear old caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// Fetch — cache first, fall back to network
self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(response => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(e.request, copy));
        }
        return response;
      }).catch(() => caches.match('/index.html'));
    })
  );
});