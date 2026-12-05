/* ThreadStock Mini Service Worker - Test Build 1.4 */
const CACHE_NAME = 'threadstock-mini-v8';
const ZXING_URL = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
const APP_FILES = [
    './', './index.html', './style.css', './app.js', './database.js',
    './firebase-config.js', './firebase-auth.js', './firebase-firestore.js',
    './manifest.json', './sw.js', './icon-192.png', './icon-512.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(async (cache) => {
                await cache.addAll(APP_FILES);
                try { await cache.add(ZXING_URL); } catch (error) {
                    console.warn('ZXing library could not be cached yet:', error);
                }
            })
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((names) => Promise.all(names.map((name) => {
            if (name.startsWith('threadstock-mini-') && name !== CACHE_NAME) return caches.delete(name);
            return Promise.resolve(false);
        }))).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
    const url = new URL(event.request.url);

    if (event.request.url === ZXING_URL) {
        event.respondWith(
            caches.match(ZXING_URL).then((cached) => cached || fetch(event.request).then((response) => {
                if (response && response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(ZXING_URL, copy));
                }
                return response;
            }))
        );
        return;
    }

    if (url.origin !== self.location.origin) return;

    if (event.request.mode === 'navigate') {
        event.respondWith(
            fetch(event.request).then((response) => {
                if (response && response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
                }
                return response;
            }).catch(() => caches.match('./index.html'))
        );
        return;
    }

    // Always check the network first for app scripts/styles when online,
    // so GitHub Pages updates are not hidden by an older cache entry.
    if (["script", "style"].includes(event.request.destination)) {
        event.respondWith(
            fetch(event.request).then((response) => {
                if (response && response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
                }
                return response;
            }).catch(() => caches.match(event.request))
        );
        return;
    }

    event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
});
