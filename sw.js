/* 日麻记分牌 Service Worker：离线缓存（页面自身 network-first，第三方资源 cache-first） */
const CACHE = 'mahjong-scoreboard-v32-3';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png'
];

self.addEventListener('install', function(event){
  event.waitUntil(
    caches.open(CACHE).then(function(cache){ return cache.addAll(CORE); }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(event){
  event.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(event){
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // 同源资源（页面、manifest、图标）：网络优先，保证更新能及时生效；离线/失败时回退缓存
    event.respondWith(
      fetch(req).then(function(res){
        const copy = res.clone();
        caches.open(CACHE).then(function(cache){ cache.put(req, copy); });
        return res;
      }).catch(function(){
        return caches.match(req).then(function(hit){
          if (hit) return hit;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return Response.error();
        });
      })
    );
  } else {
    // 跨域资源（头像、音效等）：缓存优先 + 后台更新（离线时尽量还能显示）
    event.respondWith(
      caches.match(req).then(function(cached){
        const network = fetch(req).then(function(res){
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE).then(function(cache){ cache.put(req, copy); }).catch(function(){});
          }
          return res;
        }).catch(function(){ return null; });
        return cached || network.then(function(res){ return res || Response.error(); });
      })
    );
  }
});
