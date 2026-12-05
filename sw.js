const cacheName = 'jornada-biblica-estudo-v3.0';
const scope = self.registration.scope;
const absolute = (path) => new URL(path,scope).href;
const core = [
  './index.html','./style.css?v=3.0','./app.js?v=3.0','./manifest.webmanifest',
  './assets/icone-192.png','./assets/icone-512.png','./data/books.json','./data/editorial.json',
  './data/harpa.json','./data/GEN.json','./data/JHN.json'
];
const scenes = ['arca','arco','devocional-jardim','ester','jornada-caminho','moises-cesto',
  'moises-descoberta','prayer','travessia'].map(name => './assets/cenas/' + name + '.webp');
const optional = ['./assets/amanhecer.jpg','./assets/livros/GEN.webp','./assets/livros/JHN.webp',
  './assets/livros/PSA.webp','./data/harpa-conteudo.json','./data/oracoes-artes.json',
  './data/ilustracoes.json',...scenes];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(core.map(path => new Request(absolute(path),{cache:'reload'})));
    await Promise.allSettled(optional.map(path => cache.add(new Request(absolute(path),{cache:'reload'}))));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const active = await caches.open(cacheName);
    const keys = await caches.keys();
    for (const key of keys.filter(key => key.startsWith('jornada-biblica-estudo-') && key !== cacheName)) {
      const previous = await caches.open(key);
      for (const request of await previous.keys()) {
        if (!/\/(data\/[A-Z0-9]{3}\.json|assets\/livros\/[A-Z0-9]{3}\.webp)$/.test(new URL(request.url).pathname)) continue;
        if (await active.match(request)) continue;
        const response = await previous.match(request);
        if (response) await active.put(request,response);
      }
      await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const {request} = event;
  if(request.method !== 'GET' || request.headers.has('range') || !request.url.startsWith(scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if(request.mode === 'navigate') {
      try {
        const response = await fetch(request,{cache:'no-cache'});
        if(response.ok) await cache.put(absolute('./index.html'),response.clone());
        return response;
      } catch {
        return await cache.match(absolute('./index.html')) || Response.error();
      }
    }
    const saved = await cache.match(request);
    if(saved) return saved;
    try {
      const response = await fetch(request);
      if(response.ok && /\/(data|assets)\//.test(new URL(request.url).pathname)) await cache.put(request,response.clone());
      return response;
    } catch {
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
    let missingCovers = 0;
    try {
      for(let i = 0; i < books.length; i += 6) {
        const batch = books.slice(i,i+6);
        await cache.addAll(batch.map(id => absolute('./data/' + id + '.json')));
        const results = await Promise.allSettled(batch.map(id => cache.add(absolute('./assets/livros/' + id + '.webp'))));
        missingCovers += results.filter(result => result.status === 'rejected').length;
        port.postMessage({progress:Math.round(Math.min(i+6,books.length)/books.length*100)});
      }
      port.postMessage({ok:true,missingCovers});
    } catch { port.postMessage({ok:false}); }
  })());
});
