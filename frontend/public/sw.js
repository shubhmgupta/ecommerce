// Simple service worker for PWA functionality
self.addEventListener('install', function(event) {
  console.log('Service Worker installing');
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  console.log('Service Worker activating');
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function(event) {
  // Let the network handle all requests for now
  // You can add caching strategies here later
  event.respondWith(fetch(event.request));
});