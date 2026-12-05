const cacheName = 'jornada-biblica-estudo-v2';
const shell = ['./','./index.html','./style.css','./app.js','./manifest.webmanifest','./assets/amanhecer.jpg',
  './assets/icone-192.png','./assets/icone-512.png','./data/books.json','./data/editorial.json','./data/harpa.json',
  './data/GEN.json','./data/JHN.json','./data/harpa-conteudo.json','./data/oracoes-artes.json',
  './assets/livros/GEN.webp','./assets/livros/JHN.webp','./assets/livros/PSA.webp'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const active = await caches.open(cacheName);
    for (const key of keys.filter(key => key.startsWith('jornada-biblica-estudo-') && key !== cacheName)) {
      const previous = await caches.open(key);
      for (const request of await previous.keys()) {
        if (/\/data\/[A-Z0-9]{3}\.json$/.test(new URL(request.url).pathname) && !(await active.match(request))) {
          const response = await previous.match(request);
          if (response) await active.put(request,response);
        }
      }
      await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const {request} = event;
  if(request.method !== 'GET' || request.headers.has('range') || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(request);
    if(saved) return saved;
    try {
      const response = await fetch(request);
      if(response.ok && /\/(data|assets)\//.test(new URL(request.url).pathname) && !request.headers.has('range')) await cache.put(request,response.clone());
      return response;
    } catch {
      if(request.mode === 'navigate') return await cache.match('./index.html');
      return new Response('Conteúdo indisponível offline.',{status:503});
    }
  })());
});
self.addEventListener('message', event => {
  const port = event.ports[0];
  if(!port || event.data?.type !== 'offline' || !Array.isArray(event.data.books)) return;
  const books = event.data.books.filter(id => /^[A-Z0-9]{3}$/.test(id));
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      for(let i = 0; i < books.length; i += 6) {
        const paths = books.slice(i,i+6).flatMap(id => ['./data/' + id + '.json','./assets/livros/' + id + '.webp']);
        await cache.addAll(paths);
        port.postMessage({progress:Math.round(Math.min(i+6,books.length)/books.length*100)});
      }
      port.postMessage({ok:true});
    } catch { port.postMessage({ok:false}); }
  })());
});
