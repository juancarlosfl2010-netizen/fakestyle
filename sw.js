// ═══════════════════════════════════════════════════════════════
// FakeStyle | sw.js — Service Worker
// Requerido para PWA e instalación desde navegador.
// ═══════════════════════════════════════════════════════════════

const CACHE_NAME = 'fakestyle-v8';
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/index.css',
    '/design-system.css',
    '/checkout-layout.css',
    '/fs-ux-v3.css',
    '/fs-premium-interactions.js',
    '/js/app-core.js',
    '/app.js',
    '/manifest.json',
];

// ── Instalación: pre-cachear assets estáticos ─────────────────
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(STATIC_ASSETS))
            .then(() => self.skipWaiting())
    );
});

// ── Activación: limpiar caches antiguos ──────────────────────
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
        ).then(() => self.clients.claim())
    );
});

// ── Fetch: Network-first con fallback a cache ─────────────────
self.addEventListener('fetch', event => {
    // Solo interceptar GET del mismo origen
    if (event.request.method !== 'GET') return;
    const url = new URL(event.request.url);
    if (url.origin !== location.origin) return;
    // No cachear llamadas a la API
    if (url.pathname.startsWith('/api/')) return;

    event.respondWith(
        fetch(event.request)
            .then(res => {
                if (res.ok) {
                    const clone = res.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
                }
                return res;
            })
            .catch(() => caches.match(event.request))
    );
});

// ── Push: mostrar notificación ────────────────────────────────
self.addEventListener('push', event => {
    if (!event.data) return;
    let data = {};
    try { data = event.data.json(); } catch { data = { title: 'FakeStyle', body: event.data.text() }; }

    event.waitUntil(
        self.registration.showNotification(data.title || 'FakeStyle', {
            body:  data.body  || '',
            icon:  data.icon  || '/uploads/icon_192.png',
            badge: '/uploads/badge_96.png',
            data:  { url: data.url || '/' },
        })
    );
});

// ── Notificación click: abrir URL ─────────────────────────────
self.addEventListener('notificationclick', event => {
    event.notification.close();
    const url = event.notification.data?.url || '/';
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
            const existing = list.find(c => c.url === url && 'focus' in c);
            return existing ? existing.focus() : clients.openWindow(url);
        })
    );
});
