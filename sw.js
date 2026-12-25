// Service worker do app "Meus estudos": guarda só os arquivos do app (nunca os seus dados)
// para que ele abra mesmo sem internet. Busca sempre a versão nova quando há conexão.
const CACHE = 'meus-estudos-app-v20'; // app 1.12.0
const FILES = ['./', './index.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  // só arquivos do próprio site; a API do GitHub (seus dados) e o Anki nunca passam pelo cache
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // o leitor de PDF (pasta vendor, com a versão no nome) não muda: usa o guardado e só baixa na primeira vez
  if (new URL(req.url).pathname.includes('/vendor/')) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE), hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(() => rej(new Error('lento')), 5000))]);
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    } catch (err) {
      return (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error());
    }
  })());
});
