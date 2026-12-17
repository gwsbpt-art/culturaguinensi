/* Centro de Cultura Guinensi — service worker (app instalável / PWA)
   Autor: Suleimane Baldé
   Guarda o conteúdo já visitado para a app funcionar sem internet.
   Funciona na raiz do site (sw.js, âmbito completo) e, em alternativa,
   a partir de assets/sw.js. */
'use strict';

var CACHE = 'centro-cultura-guinensi-v384-videos-riquezas-narrados-20261217';

/* Raiz da app: se este ficheiro estiver em assets/, a raiz é um nível acima. */
var SCOPE = self.registration.scope;
var ROOT = SCOPE.slice(-7) === 'assets/' ? SCOPE.slice(0, -7) : SCOPE;

/* Núcleo guardado logo na primeira visita. O resto (fotografias e
   outros ficheiros) entra na cache à medida que é visitado. */
var CORE = [
  ROOT,
  ROOT + 'index.html',
  ROOT + 'ia.html',
  ROOT + 'assets/manifest-ia.webmanifest',
  ROOT + 'assets/icon-ia-192.png',
  ROOT + 'assets/icon-ia-512.png',
  ROOT + 'assets/chatbot-robo.png',
  ROOT + 'assets/favicon-ia-32.png',
  ROOT + 'assets/icon-ia-maskable-512.png',
  ROOT + 'assets/apple-touch-ia.png',
  ROOT + 'assets/qr-ia-app.png',
  ROOT + 'assets/styles.css?v=20261212entrarsondagem',
  ROOT + 'assets/app.js?v=20261212instalarrodape',
  ROOT + 'assets/pwa.js?v=20261212entrarsondagem',
  ROOT + 'assets/manifest.webmanifest',
  ROOT + 'assets/logo.svg',
  ROOT + 'assets/logo.png',
  ROOT + 'assets/favicon.svg',
  ROOT + 'assets/icon-192.png',
  ROOT + 'assets/icon-512.png',
  ROOT + 'assets/apple-touch-icon.png',
  ROOT + 'assets/capa-bissau-aerea.webp',
  ROOT + 'assets/capa-hipopotamo.webp',
  ROOT + 'assets/ia-index.json',
  ROOT + 'assets/escola.js?v=20261217v384',
  ROOT + 'assets/ia-nucleo.json',
  ROOT + 'assets/ia-capacidades.json',
  ROOT + 'assets/ia-propriedade.json',
  ROOT + 'assets/ia-copia-manifesto.json',
  ROOT + 'PROPRIEDADE-E-CONTROLO-IA.md',
  ROOT + 'LICENCAS-TERCEIROS.md',
  ROOT + 'CLERK-CONTAS-IA.md',
  ROOT + 'COPIA-RESTAURO-MIGRACAO-IA.md',
  ROOT + 'assets/qr-ia-centro.png',
  ROOT + 'assets/icon-144.png',
  ROOT + 'assets/icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* Um ficheiro em falta não pode impedir a instalação. */
      return Promise.all(CORE.map(function (url) {
        return cache.add(url).catch(function () { /* segue sem ele */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (event) {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data.type === 'SYNC_NOW') {
    event.waitUntil(caches.open(CACHE).then(function (cache) {
      return Promise.all(CORE.map(function (url) {
        return fetch(url, {cache:'no-store'}).then(function (r) {
          if (r && r.status === 200) return cache.put(url, r);
        }).catch(function () {});
      }));
    }).then(function () {
      return self.clients.matchAll().then(function (clients) {
        clients.forEach(function (c) { c.postMessage({type:'SYNC_DONE', at:new Date().toISOString()}); });
      });
    }));
  }
});

function guardar(request, response) {
  if (response && response.status === 200 && (response.type === 'basic' || response.type === 'cors')) {
    var copia = response.clone();
    caches.open(CACHE).then(function (cache) { cache.put(request, copia); });
  }
  return response;
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  /* Pedidos parciais (áudio/vídeo) vão directos à rede. */
  if (request.headers.has('range')) return;

  /* Sem fontes externas: a tipografia é a do sistema (SF Pro). */
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/api/ask') || url.pathname.endsWith('/api/owner')) return; /* IA/dono: nunca cache */
  if (url.pathname.endsWith('/api/noticias')) {
    /* Notícias: rede primeiro; offline, última recolha guardada. */
    event.respondWith(fetch(request,{cache:'no-store'}).then(function (response) {
      return guardar(request, response);
    }).catch(function () { return caches.match(request); }));
    return;
  }
  if (url.pathname.endsWith('/assets/ia-index.json') || url.pathname.endsWith('/assets/ia-nucleo.json') || url.pathname.endsWith('/assets/ia-propriedade.json')) {
    event.respondWith(fetch(request,{cache:'no-store'}).then(function (response) {
      return guardar(request, response);
    }).catch(function () { return caches.match(request); }));
    return;
  }

  /* Navegação: rede primeiro (conteúdo sempre actual quando há internet);
     sem rede, serve a página guardada. */
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request,{cache:'no-store'}).then(function (response) {
        return guardar(new Request(ROOT + 'index.html'), response);
      }).catch(function () {
        return caches.match(ROOT + 'index.html').then(function (guardada) {
          return guardada || caches.match(ROOT);
        });
      })
    );
    return;
  }

  /* Ficheiros do site: cache primeiro (rápido e offline),
     actualizando em segundo plano o que já foi visitado. */
  event.respondWith(
    caches.match(request).then(function (guardada) {
      var rede = fetch(request).then(function (response) {
        return guardar(request, response);
      }).catch(function () { return guardada; });
      return guardada || rede;
    })
  );
});
