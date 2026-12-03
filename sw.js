'use strict';
const CACHE='trustory-shell-v15-case-workflow';
const FILES=['./','./index.html','./styles.css','./app.js','./modules.js','./cloud.js','./core.js','./workflow.js','./data/cases.js','./vendor/lucide.min.js','./assets/aws-demo/case.json','./assets/aws-demo/account-a.mp4','./assets/aws-demo/account-b.mp4','./assets/favicon.svg','./assets/product-comparison.webp','./assets/product-mobile.webp','./manifest.webmanifest','./presentation.html','./presentation.css','./presentation.js','./showcase.html','./showcase.css','./showcase.js','./experience','./assets/demo/evidence/E01-account-a.mp4','./assets/demo/evidence/E02-account-b.mp4','./assets/demo/evidence/E03-guard-radio.wav','./assets/demo/evidence/E04-dispatch-call.mp3','./assets/demo/evidence/E05-driver-memo.m4a','./assets/demo/evidence/E06-investigator-note.txt','./assets/demo/evidence/E07-supervisor-statement.docx','./assets/demo/evidence/E08-delivery-receipt.pdf','./assets/demo/evidence/E09-handwritten-gate-note.png','./assets/demo/evidence/E10-visitor-log-scan.pdf','./assets/demo/evidence/manifest.json','./assets/demo/grain.png','./assets/demo/previews/E08.webp','./assets/demo/previews/E09.webp','./assets/demo/previews/E10.webp','./assets/demo/replay.json','./assets/demo/waveforms.json','./assets/fonts/ibm-plex-mono-latin-400-normal.woff2','./assets/fonts/ibm-plex-mono-latin-500-normal.woff2','./assets/fonts/ibm-plex-sans-latin-400-italic.woff2','./assets/fonts/ibm-plex-sans-latin-400-normal.woff2','./assets/fonts/ibm-plex-sans-latin-500-normal.woff2','./assets/fonts/ibm-plex-sans-latin-600-normal.woff2','./assets/fonts/newsreader-latin-opsz-italic.woff2','./assets/fonts/newsreader-latin-opsz-normal.woff2','./design/product.css','./design/tokens.css','./assets/fonts/inter-latin-wght-normal.woff2','./experience/benchmarks.json','./experience/cost.js','./experience/data.js','./experience/experience.css','./experience/index.html','./experience/live.js','./experience/main.js','./experience/notes.js','./experience/primitives.js','./experience/scenes.js','./vendor/gsap/DrawSVGPlugin.min.js','./vendor/gsap/Flip.min.js','./vendor/gsap/ScrollTrigger.min.js','./vendor/gsap/SplitText.min.js','./vendor/gsap/gsap.min.js','./vendor/lenis/lenis.css','./vendor/lenis/lenis.min.js'];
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
