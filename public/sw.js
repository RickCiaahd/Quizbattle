const CACHE='quizbattle-v9.1';
self.addEventListener('install',e=>{e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 await c.addAll(['./','./manifest.webmanifest','./icon-192.png','./icon-512.png']);
 const html=await (await c.match('./')).text();
 const assets=[...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map(m=>m[1]);
 await c.addAll(assets);
 await self.skipWaiting();
})());});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('quizbattle-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('firebase-config.json')||u.pathname.endsWith('version.json')||u.pathname.endsWith('database.rules.json'))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const clone=r.clone();caches.open(CACHE).then(c=>c.put(e.request,clone));}return r}).catch(async()=>await caches.match(e.request)||(e.request.mode==='navigate'?await caches.match('./'):null)||Response.error()));
});
