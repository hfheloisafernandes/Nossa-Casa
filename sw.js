// Guarda uma cópia do app pra abrir sem internet e mostra os avisos.
const CACHE = 'casa-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // no-cache: pergunta sempre se há versão nova, em vez de usar a que o celular guardou.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))) } return r }).catch(async () => await caches.match(e.request, { ignoreSearch: true }) || Response.error()));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() } catch { }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Casa', { body: d.corpo || 'Tem uma coisa nova na agenda.', icon: 'icone-192.png', tag: d.id }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(w => w[0] ? w[0].focus() : self.clients.openWindow('./')));
});
