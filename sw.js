
/*
 * Texcore V1
 * ThreadStock Mini
 * Service Worker
 *
 * Offline Application Support
 */

const CACHE_NAME = "threadstock-mini-v1";

const APP_FILES = [
    "./",
    "./index.html",
    "./style.css",
    "./app.js",
    "./database.js",
    "./manifest.json"
];

/**
 * Install Service Worker
 * Cache the application files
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

/**
 * Activate Service Worker
 * Remove old application caches
 */
self.addEventListener("activate", (event) => {

    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {

                const oldCaches = cacheNames.filter((name) => {
                    return (
                        name.startsWith("threadstock-mini-") &&
                        name !== CACHE_NAME
                    );
                });

                return Promise.all(
                    oldCaches.map((name) => caches.delete(name))
                );

            })
            .then(() => {
                return self.clients.claim();
            })
    );

});

/**
 * Handle network requests
 */
self.addEventListener("fetch", (event) => {

    const request = event.request;

    // Only handle GET requests
    if (request.method !== "GET") {
        return;
    }

    // Only handle same-origin requests
    const requestURL = new URL(request.url);

    if (requestURL.origin !== self.location.origin) {
        return;
    }

    // Navigation: Network first, cache fallback
    if (request.mode === "navigate") {

        event.respondWith(
            fetch(request)
                .then((response) => {

                    if (response.ok) {
                        const copy = response.clone();

                        caches.open(CACHE_NAME)
                            .then((cache) => {
                                cache.put("./index.html", copy);
                            });
                    }

                    return response;

                })
                .catch(async () => {

                    const cachedPage = await caches.match("./index.html");

                    if (cachedPage) {
                        return cachedPage;
                    }

                    return new Response(
                        "Offline: Application page is unavailable.",
                        {
                            status: 503,
                            headers: {
                                "Content-Type": "text/plain; charset=utf-8"
                            }
                        }
                    );

                })
        );

        return;
    }

    // Static files: Cache first, network fallback
    event.respondWith(
        caches.match(request)
            .then((cachedResponse) => {

                if (cachedResponse) {
                    return cachedResponse;
                }

                return fetch(request)
                    .then((response) => {

                        if (response.ok) {
                            const copy = response.clone();

                            caches.open(CACHE_NAME)
                                .then((cache) => {
                                    cache.put(request, copy);
                                });
                        }

                        return response;

                    });

            })
    );

});
