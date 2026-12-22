const CACHE = 'gratitude-v1';
const LIBRARIES = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net'];

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Only save the app's own files and libraries, never your journal data
  const isAppFile = url.origin === location.origin || LIBRARIES.includes(url.hostname);
  if (event.request.method !== 'GET' || !isAppFile) return;

  // Try the internet first (so updates show), then fall back to the saved copy
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response.ok || response.type === 'opaque') {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request, copy)));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
