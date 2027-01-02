// Gerado por ferramentas/montar.py. Guarda só os arquivos do programa, nunca os seus dados.
const CACHE = 'norte-app-5afbb2f4b24a';
const ARQUIVOS = ["app.js", "cena.js", "cena/distancia.webp", "cena/materia.webp", "cena/relevo.webp", "cena/sombra.webp", "dados.js", "financas/app.js", "financas/categories.js", "financas/finance-core.js", "financas/icons/icon-192.png", "financas/icons/icon-512.png", "financas/index.html", "financas/merge.js", "financas/projection.js", "financas/schema.js", "financas/styles.css", "financas/sync.js", "financas/theme.js", "financas/views.js", "fontes/mona-sans-latin.woff2", "icones.js", "icones/icone-192.png", "icones/icone-512.png", "index.html", "manifest.webmanifest", "modulo-financas.css", "modulo-treino.css", "modulo.js", "nuvem.js", "style.css", "tarefas.js", "telas.js", "treino/assets/CharacterScreen-zi8TkVnv.js", "treino/assets/HistoryScreen-dI44qT2R.js", "treino/assets/PhoneScreen-CP5r8pP3.js", "treino/assets/Rewards-EXAzGhfC.js", "treino/assets/WorkoutScreen-PrVXMUr6.js", "treino/assets/anton-latin-400-normal-Byf51wtH.woff2", "treino/assets/anton-latin-ext-400-normal-SyiqE2Jt.woff2", "treino/assets/assets-DNfFzLvE.js", "treino/assets/barlow-condensed-latin-500-normal-BgYH2mbd.woff2", "treino/assets/barlow-condensed-latin-600-normal-DepVgxBB.woff2", "treino/assets/barlow-condensed-latin-700-normal-v1xN8_Wq.woff2", "treino/assets/barlow-condensed-latin-800-normal-BKzMuPgK.woff2", "treino/assets/barlow-condensed-latin-ext-500-normal-yA5ONLQ9.woff2", "treino/assets/barlow-condensed-latin-ext-600-normal-18ESti3H.woff2", "treino/assets/barlow-condensed-latin-ext-700-normal-CwuXbfVR.woff2", "treino/assets/barlow-condensed-latin-ext-800-normal-DGNyg4u8.woff2", "treino/assets/barlow-latin-400-normal-qiz4-Cze.woff2", "treino/assets/barlow-latin-500-normal-BPAOfeC8.woff2", "treino/assets/barlow-latin-600-normal-DILqtrty.woff2", "treino/assets/barlow-latin-ext-400-normal-HxX4XjxC.woff2", "treino/assets/barlow-latin-ext-500-normal-DOaysfXq.woff2", "treino/assets/barlow-latin-ext-600-normal-B8NK_A3D.woff2", "treino/assets/createLucideIcon-Dyadw0o6.js", "treino/assets/deck-cover-01-trE4brs6.webp", "treino/assets/deck-cover-02-CMEpUYbG.webp", "treino/assets/deck-cover-03--f3DZmMI.webp", "treino/assets/deck-cover-04-C6hPh9BI.webp", "treino/assets/exercise-crucifixo-maquina-inclinada-Dk_3PhOr.webp", "treino/assets/exercise-elevacao-lateral-polia-CjOm3dgX.webp", "treino/assets/exercise-rosca-direta-polia-C8V-SkL3.webp", "treino/assets/exercise-rosca-martelo-vz_pfBdI.webp", "treino/assets/exercise-rosca-scott-maquina-a2SXFvVm.webp", "treino/assets/exercise-supino-declinado-maquina-CBMgIpUb.webp", "treino/assets/exercise-supino-inclinado-halteres-BUpckp0U.webp", "treino/assets/exercise-supino-reto-barra-CFxlgPro.webp", "treino/assets/icon-mission-192-C8XBh-GX.png", "treino/assets/index-BF_CJoTr.js", "treino/assets/index-DXpTdHjm.css", "treino/assets/notify-BH2KlMVs.js", "treino/assets/progress-QldF61dA.js", "treino/assets/shareCard-DKaBx7AX.js", "treino/assets/trending-up-BUJbDgRc.js", "treino/icons/icon-mission-192.png", "treino/icons/icon-mission-512.png", "treino/index.html", "ui.js"];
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
