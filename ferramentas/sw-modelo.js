// Gerado por ferramentas/montar.py. Guarda só os arquivos do programa, nunca os seus dados.
const CACHE = 'norte-app-__VERSAO__';
const ARQUIVOS = __ARQUIVOS__;
const url = (a) => new URL(a, self.registration.scope).href;

async function completar() {
  const c = await caches.open(CACHE);
  for (const a of ARQUIVOS) {
    if (!(await c.match(url(a)))) await c.add(new Request(url(a), { cache: 'reload' }));
  }
}

self.addEventListener('install', (e) => e.waitUntil(
  caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(url(a), { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('norte-app-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())));

// Outro app do mesmo endereço pode limpar os caches ao se atualizar; o Norte refaz o dele ao abrir.
self.addEventListener('message', (e) => { if (e.data === 'completar') e.waitUntil(completar().catch(() => {})); });

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.href.startsWith(self.registration.scope)) return;
  u.search = ''; u.hash = '';
  if (u.pathname.endsWith('/')) u.pathname += 'index.html';
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(u.href);
    if (hit) return hit;
    const res = await fetch(e.request);
    if (res.ok && ARQUIVOS.some((a) => url(a) === u.href)) e.waitUntil(c.put(u.href, res.clone()));
    return res;
  })());
});

// Toque no aviso de fim do descanso do treino: volta para o app.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const minha = abertas.find((c) => c.url.startsWith(self.registration.scope));
    return minha ? minha.focus() : self.clients.openWindow(self.registration.scope + '#treino');
  })());
});
