// Built with a version-specific list of assets by scripts/copy-rules.mjs.
const CACHE='quizbattle-v1.0.0-rc.5';
const PRECACHE=['./','./manifest.webmanifest','./icon-192.png','./icon-512.png']; /* BUILD_PRECACHE */
const scope=new URL(self.registration.scope);
const urlFor=path=>new URL(path,scope).href;
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{await cache.addAll(PRECACHE.map(path=>new Request(urlFor(path),{cache:'reload'})));}
 catch(error){await caches.delete(CACHE);throw error;}
 // Keep the installed version active until its clients close. A manual update
 // can opt into activation; old assets remain available for other open tabs.
})()));
self.addEventListener('message',event=>{if(event.data==='QB_ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting());});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=(await caches.keys()).filter(key=>key.startsWith('quizbattle-')&&key!==CACHE);
 // Preserve the immediately previous cache, so old tabs can still load chunks.
 await Promise.all(names.slice(0,Math.max(0,names.length-1)).map(name=>caches.delete(name)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname)||req.headers.has('range'))return;
 const relative='./'+u.pathname.slice(scope.pathname.length);
 // Never cache Firebase config, rules or release status.
 if(['./firebase-config.json','./database.rules.json','./version.json','./sw.js'].includes(relative))return;
 if(req.mode==='navigate'){
  if(relative!=='./'&&relative!=='./index.html')return;
  event.respondWith(fetch(req).then(r=>r.ok?r:Promise.reject(Error('Navigation unavailable'))).catch(async()=>{
   const cache=await caches.open(CACHE);return (await cache.match(urlFor('./'),{ignoreVary:true}))||Response.error();
  }));return;
 }
 if(relative.startsWith('./assets/')){
  event.respondWith((async()=>{
   const cached=await caches.match(urlFor(relative),{ignoreVary:true});return cached||fetch(req);
  })());return;
 }
 if(PRECACHE.includes(relative)){
  event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(urlFor(relative),{ignoreVary:true}))||fetch(req)})());
 }
});
