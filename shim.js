/* על כן נקוה לך — versión independiente: reemplaza las funciones de Claude por equivalentes locales */
window.__STANDALONE=true;
(function(){
const LSg=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const LSs=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
function openDB(){return new Promise((ok,ko)=>{const r=indexedDB.open("alken",1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("docs");d.createObjectStore("blobs")};r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)})}
const DBP=openDB();
async function put(st,k,v){const d=await DBP;return new Promise((ok,ko)=>{const t=d.transaction(st,"readwrite");t.objectStore(st).put(v,k);t.oncomplete=()=>ok();t.onerror=()=>ko(t.error)})}
async function del(st,k){const d=await DBP;return new Promise((ok,ko)=>{const t=d.transaction(st,"readwrite");t.objectStore(st).delete(k);t.oncomplete=()=>ok();t.onerror=()=>ko(t.error)})}
async function get(st,k){const d=await DBP;return new Promise((ok,ko)=>{const r=d.transaction(st).objectStore(st).get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)})}
async function all(st){const d=await DBP;return new Promise((ok,ko)=>{const out=[];const c=d.transaction(st).objectStore(st).openCursor();c.onsuccess=()=>{const x=c.result;if(x){out.push([x.key,x.value]);x.continue()}else ok(out)};c.onerror=()=>ko(c.error)})}
window.__idb={put,del,get,all};
/* ---- documentos (notas, progreso…) ---- */
const listeners=new Set();
async function emit(){const rows=(await all("docs")).filter(([k,v])=>!v.__del);const snap={docs:rows.map(([k,v])=>({id:k,data:()=>v}))};listeners.forEach(f=>{try{f(snap)}catch(e){console.error(e)}})}
window.__emit=emit;
const col={doc(id){return{
  set:async d=>{const v=Object.assign({},d,{id,__u:Date.now()});await put("docs",id,v);emit();window.__sync&&window.__sync.queue(id)},
  delete:async()=>{await put("docs",id,{id,__del:1,__u:Date.now()});emit();window.__sync&&window.__sync.queue(id)}}},
  onSnapshot(cb){listeners.add(cb);emit();return()=>listeners.delete(cb)}};
const db={collection:()=>col,doc:p=>col.doc(p.split("/").pop())};
/* ---- archivos (grabaciones, PDF…) ---- */
const assets={async upload(blob,o){const id=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random()).replace(/-/g,"");const type=(o&&o.type)||blob.type;const b=type&&type!==blob.type?new Blob([blob],{type}):blob;await put("blobs",id,b);window.__sync&&window.__sync.queueBlob(id);return{id,url:"_blob/"+id,sizeBytes:b.size,contentType:b.type}},
  async list(){return{assets:(await all("blobs")).map(([id,b])=>({id,sizeBytes:b.size,contentType:b.type}))}},async delete(id){await del("blobs",id)}};
/* ---- descargas ---- */
const downloads={async save({filename,data}){const b=data instanceof Blob?data:new Blob([data],{type:"application/octet-stream"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=filename;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}};
/* ---- ✦ Preguntar: con la clave de API del usuario ---- */
async function sample(input,opts){opts=opts||{};const key=LSg("pinkas-apikey");
  if(!key){const e=new Error("nokey");e.code="not_granted";e.text="Para usar «✦ Preguntar» aquí, pon tu clave de Claude en «Respaldo y ajustes» (pantalla principal).";throw e}
  if(!navigator.onLine){const e=new Error("offline");e.code="offline";e.text="Sin conexión: «✦ Preguntar» necesita internet.";throw e}
  const messages=typeof input==="string"?[{role:"user",content:input}]:input;
  const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",signal:opts.signal,headers:{"content-type":"application/json","x-api-key":key,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},body:JSON.stringify({model:"claude-sonnet-5-5",max_tokens:2000,messages})});
  if(!r.ok){const e=new Error("api");e.code=r.status===401?"not_granted":r.status===429?"rate_limited":"api";e.text=r.status===401?"La clave de Claude no es válida.":"Claude no pudo responder ("+r.status+").";throw e}
  const j=await r.json();const text=(j.content||[]).map(c=>c.text||"").join("");opts.onText&&opts.onText({text,delta:text});return{text,truncated:j.stop_reason==="max_tokens"}}
const user={async id(){return"local"},async me(){return{id:"local",name:""}},isOwner:()=>true,canEdit:()=>true,can:()=>true,async profiles(){return{}}};
window.claude={use:async n=>({db,user,downloads,assets,sample})[n]||null};
/* ---- sin señal: service worker ---- */
if("serviceWorker" in navigator){navigator.serviceWorker.register("sw.js").catch(()=>{});
  window.__offlineAll=async btn=>{const reg=await navigator.serviceWorker.ready;const list=await (await fetch("files.json")).json();
    btn.disabled=true;navigator.serviceWorker.onmessage=e=>{const m=e.data||{};if(m.t==="prog")btn.textContent="Descargando… "+m.done+" de "+m.total;if(m.t==="done"){btn.textContent="✓ Todo descargado para usar sin señal";btn.disabled=false}};
    reg.active.postMessage({t:"precache",list})};
  navigator.serviceWorker.addEventListener("controllerchange",()=>{try{const t=document.getElementById("toast");if(t){t.textContent="Hay una versión nueva: se verá la próxima vez que abras la app.";t.hidden=false;setTimeout(()=>t.hidden=true,4000)}}catch(e){}})}
window.addEventListener("online",()=>{window.__sync&&window.__sync.run()});
})();
