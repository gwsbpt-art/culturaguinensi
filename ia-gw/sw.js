// Djumbai (IA GW) — reserva offline: guarda os ficheiros da aplicação neste aparelho.
var CACHE = "ia-gw-codigo-v9-djumbai-paris";
var FICHEIROS = ["./", "./index.html", "./logo.png", "./dados.js", "./app.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./indice-site.json"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FICHEIROS); }));
  self.skipWaiting();
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (chaves) {
    return Promise.all(chaves.filter(function (k) { return k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});
self.addEventListener("fetch", function (e) {
  e.respondWith(
    fetch(e.request).then(function (resposta) {
      var copia = resposta.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copia); });
      return resposta;
    }).catch(function () { return caches.match(e.request); })
  );
});
