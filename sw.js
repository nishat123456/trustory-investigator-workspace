'use strict';
const CACHE='trustory-shell-v11-aws-demo';
const FILES=['./','./index.html','./styles.css','./app.js','./modules.js','./cloud.js','./core.js','./data/cases.js','./vendor/lucide.min.js','./assets/aws-demo/case.json','./assets/aws-demo/account-a.mp4','./assets/aws-demo/account-b.mp4','./assets/favicon.svg','./assets/product-comparison.webp','./assets/product-mobile.webp','./manifest.webmanifest','./presentation.html','./presentation.css','./presentation.js','./showcase.html','./showcase.css','./showcase.js'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('trustory-shell-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
  event.respondWith(fetch(event.request).then(response=>{
    if(response.ok&&FILES.some(file=>new URL(file,self.registration.scope).pathname===url.pathname)){
      const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(event.request,copy)));
    }
    return response;
  }).catch(async()=>{
    const cached=await caches.match(event.request,{ignoreSearch:true});
    return cached||new Response('Offline file unavailable',{status:503,headers:{'Content-Type':'text/plain'}});
  }));
});
