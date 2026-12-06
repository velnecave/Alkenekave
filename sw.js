/* על כן נקוה לך — funciona sin señal */
const VER="1796580509";const SHELL="shell-"+VER,DATA="data-v1";
self.addEventListener("install",e=>{e.waitUntil(caches.open(SHELL).then(c=>c.addAll(["./","index.html","manifest.json","icon-192.png","icon-512.png","files.json"].map(x=>new Request(x,{cache:"reload"})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("shell-")&&k!==SHELL).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
function idbBlob(id){return new Promise((ok,ko)=>{const r=indexedDB.open("alken",1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("docs");d.createObjectStore("blobs")};r.onsuccess=()=>{const q=r.result.transaction("blobs").objectStore("blobs").get(id);q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error)};r.onerror=()=>ko(r.error)})}
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET")return;
  const i=u.pathname.indexOf("/_blob/");if(i>=0&&u.origin===location.origin){const id=u.pathname.slice(i+7);e.respondWith(idbBlob(id).then(b=>b?new Response(b,{headers:{"Content-Type":b.type||"application/octet-stream"}}):new Response("",{status:404})));return}
  if(u.origin!==location.origin){e.respondWith(caches.open(DATA).then(c=>c.match(e.request).then(h=>h||fetch(e.request).then(r=>{if(r.ok&&/cdn\.jsdelivr|fonts\.(googleapis|gstatic)/.test(u.host))c.put(e.request,r.clone());return r}))));return}
  const isShell=u.pathname.endsWith("/")||u.pathname.endsWith("index.html")||u.pathname.endsWith("files.json");
  if(isShell){e.respondWith(fetch(u.href,{cache:"no-cache"}).then(r=>{const cp=r.clone();caches.open(SHELL).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(h=>h||caches.match("index.html"))));return}
  if(/\/data\/(xb\/|mid\/|gl\/|es\/|rcmp\/|en\/|mb\/|shy\/)?[^/]+\.json$/.test(u.pathname)){e.respondWith(caches.open(DATA).then(c=>fetch(u.href,{cache:"no-cache"}).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}).catch(()=>c.match(e.request))));return}
  if(/\/texts\/[^/]+\.txt$/.test(u.pathname)){const key=u.origin+u.pathname,force=u.search.length>0;
    e.respondWith(caches.open(DATA).then(async c=>{const h=force?null:await c.match(key),hc=h&&h.clone();
      const net=fetch(key,{cache:"no-cache"}).then(async r=>{if(!r.ok)return r;const nw=r.clone();if(h){const a=await hc.text(),b=await r.clone().text();if(a!==b){await c.put(key,nw);const cs=await self.clients.matchAll();cs.forEach(x=>x.postMessage({t:"txt",p:u.pathname}))}}else await c.put(key,nw);return r});
      if(h){e.waitUntil(net.catch(()=>{}));return h}return net.catch(()=>c.match(key).then(x=>x||new Response("",{status:503})))}));return}
  e.respondWith(caches.open(DATA).then(c=>c.match(e.request).then(h=>h||fetch(e.request).then(r=>{if(r.ok&&!/\.mp3$/.test(u.pathname))c.put(e.request,r.clone());return r}))))});
self.addEventListener("message",e=>{const m=e.data||{};if(m.t!=="precache")return;const src=e.source;
  e.waitUntil((async()=>{const c=await caches.open(DATA);let done=0;const total=m.list.length;for(const f of m.list){try{if(!(await c.match(f))){const r=await fetch(f);if(r.ok)await c.put(f,r)}}catch(x){}done++;if(done%5===0||done===total)src.postMessage({t:"prog",done,total})}src.postMessage({t:"done"})})())});
