const CACHE_NAME = 'ragdoll-mayhem-v5';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './assets/favicon.png',
  './assets/apple-touch-icon.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './js/main.js',
  './js/config.js',
  './js/audio.js',
  './js/levels.js',
  './js/platform/ytgameAdapter.js',
  './js/maps/index.js',
  './js/maps/stadium.js',
  './js/maps/desert.js',
  './js/maps/zombie.js',
  './js/maps/space.js',
  './js/maps/renderer.js',
  './js/characters/index.js',
  './js/characters/ace.js',
  './js/characters/blaze.js',
  './js/characters/aegis.js',
  './js/characters/phantom.js',
  './js/engine/CharacterRigController.js',
  './js/engine/BowController.js',
  './js/engine/ArrowProjectile.js',
  './js/engine/AIControllers.js',
  './js/engine/GameRenderer.js',
  './js/engine/DuelGameManager.js',
  './js/ui/SettingsModal.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).catch(() => hit))
  );
});
