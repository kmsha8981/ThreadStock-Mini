/* ThreadStock Mini Service Worker - Test Build 1.1 */
const CACHE_NAME = 'threadstock-mini-v3';
const APP_FILES = [
    './', './index.html', './style.css', './app.js', './database.js',
    './manifest.json', './sw.js', './icon-192.png', './icon-512.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_FILES))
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

    event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
});
