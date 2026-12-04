
/*
 * Texcore V1
 * ThreadStock Mini
 * Service Worker
 *
 * Purpose:
 * - Cache application files
 * - Offline application access
 * - Cache-first for application files
 * - Network-first for page navigation
 */

const CACHE_NAME = "threadstock-mini-v2";

const APP_FILES = [
    "./",
    "./index.html",
    "./style.css",
    "./app.js",
    "./database.js",
    "./manifest.json",
    "./sw.js",
    "./icon-192.png",
    "./icon-512.png"
];
/*
 * Install Event
 * Save application files in Cache
 */
self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                return cache.addAll(APP_FILES);
            })
            .then(() => {
                return self.skipWaiting();
            })
    );
});

/*
 * Activate Event
 * Remove old application caches
 */
self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        // Delete only older caches created by ThreadStock Mini.
                        // Keep caches belonging to other apps on the same origin.
                        if (
                            cacheName.startsWith("threadstock-mini-") &&
                            cacheName !== CACHE_NAME
                        ) {
                            return caches.delete(cacheName);
                        }
                        return Promise.resolve(false);
                    })
                );
            })
            .then(() => {
                return self.clients.claim();
            })
    );
});

/*
 * Fetch Event
 * Application files: Cache first
 * Page navigation: Network first
 */
self.addEventListener("fetch", (event) => {

    if (event.request.method !== "GET") {
        return;
    }

    const requestURL = new URL(event.request.url);

    if (requestURL.origin !== self.location.origin) {
        return;
    }

    if (event.request.mode === "navigate") {
        event.respondWith(
            fetch(event.request)
                .then((response) => {
                    if (response && response.ok) {
                        const responseCopy = response.clone();

                        caches.open(CACHE_NAME)
                            .then((cache) => {
                                cache.put("./index.html", responseCopy);
                            });
                    }

                    return response;
                })
                .catch(() => {
                    return caches.match("./index.html");
                })
        );

        return;
    }

    event.respondWith(
        caches.match(event.request)
            .then((cachedResponse) => {
                if (cachedResponse) {
                    return cachedResponse;
                }

                return fetch(event.request);
            })
    );
});
