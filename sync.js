/* Sincronización opcional con Supabase (gratis). Todo funciona sin esto; con esto, se sincroniza al conectarse. */
(function(){
const LSg=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};const LSs=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const I=()=>window.__idb;let busy=false;
function cfg(){return LSg("pinkas-sync")}
async function auth(c,force){if(!force&&c.token&&c.exp>Date.now()+60000)return c;
  const r=await fetch(c.url+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:{apikey:c.key,"content-type":"application/json"},body:JSON.stringify({refresh_token:c.refresh})});
  if(!r.ok)throw new Error("auth");const j=await r.json();Object.assign(c,{token:j.access_token,refresh:j.refresh_token,exp:Date.now()+j.expires_in*1000});LSs("pinkas-sync",c);return c}
async function login(url,key,email,pass){url=url.replace(/\/+$/,"");
  let r=await fetch(url+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:key,"content-type":"application/json"},body:JSON.stringify({email,password:pass})});
  if(!r.ok){const s=await fetch(url+"/auth/v1/signup",{method:"POST",headers:{apikey:key,"content-type":"application/json"},body:JSON.stringify({email,password:pass})});
    if(!s.ok)throw new Error("No pude entrar ni crear la cuenta. Revisa el correo y la contraseña.");
    r=await fetch(url+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:key,"content-type":"application/json"},body:JSON.stringify({email,password:pass})});
    if(!r.ok)throw new Error("Cuenta creada. Si Supabase pide confirmar el correo, confírmalo y vuelve a entrar.")}
  const j=await r.json();const c={url,key,email,token:j.access_token,refresh:j.refresh_token,exp:Date.now()+j.expires_in*1000,uid:j.user.id,last:0};LSs("pinkas-sync",c);
  LSs("pinkas-syncq",(await I().all("docs")).map(([k])=>k));LSs("pinkas-syncb",(await I().all("blobs")).map(([k])=>k));return c}
const H=c=>({apikey:c.key,Authorization:"Bearer "+c.token});
async function runGH(c){const h={Authorization:"token "+c.token,Accept:"application/vnd.github+json"};const api="https://api.github.com";
  if(!c.gist){const r=await fetch(api+"/gists?per_page=100",{headers:h});if(r.status===401||r.status===403)throw new Error("la clave de GitHub no sirve o venció");if(!r.ok)throw new Error("GitHub "+r.status);const L=await r.json();const g=L.find(x=>x.description==="alken-sync");
    if(g)c.gist=g.id;else{const cr=await fetch(api+"/gists",{method:"POST",headers:Object.assign({"content-type":"application/json"},h),body:JSON.stringify({description:"alken-sync",public:false,files:{"alken.json":{content:JSON.stringify({v:1,docs:{}})}}})});if(!cr.ok)throw new Error("no pude crear el respaldo ("+cr.status+")");c.gist=(await cr.json()).id}
    LSs("pinkas-sync",c)}
  const gr=await fetch(api+"/gists/"+c.gist,{headers:h,cache:"no-store"});if(gr.status===401||gr.status===403)throw new Error("la clave de GitHub no sirve o venció");if(gr.status===404){c.gist=null;LSs("pinkas-sync",c);throw new Error("respaldo no encontrado; vuelve a intentar")}if(!gr.ok)throw new Error("GitHub "+gr.status);const gj=await gr.json();const f=gj.files&&gj.files["alken.json"];
  let txt=f?f.content:"{}";if(f&&f.truncated){txt=await (await fetch(f.raw_url,{cache:"no-store"})).text()}let Rm={};try{Rm=(JSON.parse(txt||"{}").docs)||{}}catch(e){Rm={}}
  const loc=new Map(await I().all("docs"));let ch=0,up=false;
  for(const id in Rm){const l=loc.get(id),r=Rm[id];if(!l||(l.__u||0)<(r.__u||0)){await I().put("docs",id,r);loc.set(id,r);ch++}}
  for(const [id,v] of loc){const r=Rm[id];if(!r||(v.__u||0)>(r.__u||0)){Rm[id]=v;up=true}}
  if(up){const pr=await fetch(api+"/gists/"+c.gist,{method:"PATCH",headers:Object.assign({"content-type":"application/json"},h),body:JSON.stringify({files:{"alken.json":{content:JSON.stringify({v:1,at:Date.now(),docs:Rm})}}})});if(!pr.ok)throw new Error("no pude subir ("+pr.status+")")}
  LSs("pinkas-syncq",[]);if(ch)window.__emit();return ch}
async function run(){const c0=cfg();if(!c0||busy||!navigator.onLine)return;busy=true;setStatus("Sincronizando…");
  if(c0.kind==="gh"){try{const n=await runGH(c0);setStatus("✓ Sincronizado "+new Date().toLocaleTimeString().slice(0,5)+(n?" · "+n+" cambios recibidos":""))}catch(e){setStatus("Sin sincronizar ("+(e.message||"error")+")")}finally{busy=false}return}
  try{const c=await auth(c0);
    // subir archivos pendientes
    let qb=LSg("pinkas-syncb")||[];for(const id of [...qb]){const b=await I().get("blobs",id);if(b){const r=await fetch(c.url+"/storage/v1/object/blobs/"+c.uid+"/"+id,{method:"POST",headers:Object.assign(H(c),{"x-upsert":"true","content-type":b.type||"application/octet-stream"}),body:b});if(!r.ok&&r.status!==409)continue}qb=qb.filter(x=>x!==id);LSs("pinkas-syncb",qb)}
    // subir documentos pendientes
    const q=[...new Set(LSg("pinkas-syncq")||[])];if(q.length){const rows=[];for(const id of q){const v=await I().get("docs",id);if(v)rows.push({id,data:v,updated:v.__u||Date.now(),deleted:!!v.__del})}
      for(let i=0;i<rows.length;i+=200){const r=await fetch(c.url+"/rest/v1/docs?on_conflict=user_id,id",{method:"POST",headers:Object.assign(H(c),{"content-type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"}),body:JSON.stringify(rows.slice(i,i+200))});if(!r.ok)throw new Error("push "+r.status)}
      LSs("pinkas-syncq",[])}
    // bajar cambios
    const r=await fetch(c.url+"/rest/v1/docs?select=id,data,updated,deleted&updated=gt."+(c.last||0)+"&order=updated.asc",{headers:H(c)});if(!r.ok)throw new Error("pull "+r.status);
    const rows=await r.json();let max=c.last||0,ch=0;
    for(const x of rows){max=Math.max(max,x.updated);const loc=await I().get("docs",x.id);if(loc&&(loc.__u||0)>=x.updated)continue;await I().put("docs",x.id,x.data);ch++;
      const aid=x.data&&(x.data.asset||x.data.pdf);if(aid&&!(await I().get("blobs",aid))){try{const br=await fetch(c.url+"/storage/v1/object/authenticated/blobs/"+c.uid+"/"+aid,{headers:H(c)});if(br.ok)await I().put("blobs",aid,await br.blob())}catch(e){}}}
    c.last=max;LSs("pinkas-sync",Object.assign(cfg()||{},{last:max}));if(ch)window.__emit();setStatus("✓ Sincronizado "+new Date().toLocaleTimeString().slice(0,5))}
  catch(e){setStatus("Sin sincronizar ("+(e.message||"error")+")")}finally{busy=false}}
let stEl=null;function setStatus(t){LSs("pinkas-syncst",t);if(stEl)stEl.textContent=t}
let tq=null;window.__sync={queue(id){const q=LSg("pinkas-syncq")||[];q.push(id);LSs("pinkas-syncq",q);clearTimeout(tq);tq=setTimeout(run,3000)},queueBlob(id){const q=LSg("pinkas-syncb")||[];q.push(id);LSs("pinkas-syncb",q)},run};
window.__syncUI=row=>{const c=cfg();const b=document.createElement("button");b.className="btn";b.textContent=c?(c.kind==="gh"?"Sincronizado con GitHub · sincronizar ahora":"Nube: "+c.email+" · sincronizar ahora"):"Sincronizar celular y compu (con GitHub)";
  const bad=c&&c.kind==="gh"&&/no sirve|venci/.test(LSg("pinkas-syncst")||"");if(bad)b.textContent="⚠ La clave de GitHub venció · poner una clave nueva";
  b.onclick=async()=>{if(cfg()&&!/no sirve|venci/.test(LSg("pinkas-syncst")||"")){run();return}
    if(confirm("¿Ya tienes la sincronización en otro aparato? Entonces toca «Cancelar» y pega aquí la clave que copiaste allá con «📱 Conectar otro aparato».\n\nSi es la primera vez: se usa tu cuenta de GitHub (gratis). Se abrirá GitHub para crear una clave: en «Expiration» elige «No expiration» (así no se vence), deja marcado «gist», baja y toca «Generate token», y copia la clave (empieza con ghp_).\n\n¿Abrir GitHub ahora?"))window.open("https://github.com/settings/tokens/new?scopes=gist&description=Alkenekave%20sync&default_expires_at=none","_blank");
    const t=prompt("Pega aquí la clave de GitHub (ghp_…). Pon la misma clave en el celular y en la compu:");if(!t)return;const old=cfg()||{};const cc={kind:"gh",token:t.trim(),gist:old.kind==="gh"?old.gist:undefined};LSs("pinkas-sync",cc);b.textContent="Sincronizado con GitHub · sincronizar ahora";await run();if(stEl&&/Sin sincronizar/.test(stEl.textContent)){alert(stEl.textContent);localStorage.removeItem("pinkas-sync")}return;const url=prompt("URL de tu proyecto Supabase (https://xxxx.supabase.co):");if(!url)return;const key=prompt("Clave «anon public» de Supabase:");if(!key)return;const em=prompt("Tu correo:");if(!em)return;const pw=prompt("Una contraseña (mínimo 6 caracteres):");if(!pw)return;
    try{await login(url.trim(),key.trim(),em.trim(),pw);b.textContent="Nube: "+em+" · sincronizar ahora";run()}catch(e){alert(e.message)}};
  row.append(b);stEl=document.createElement("span");stEl.className="tiny";stEl.textContent=LSg("pinkas-syncst")||"";row.append(stEl);
  if(c&&c.kind==="gh"&&c.token){const cp=document.createElement("button");cp.className="btn";cp.textContent="📱 Conectar otro aparato (iPad, celular, compu)";cp.onclick=async()=>{let ok=false;try{await navigator.clipboard.writeText(c.token);ok=true}catch(e){}
      if(ok)alert("Copié tu clave de sincronización.\n\nEn el otro aparato (con el mismo Apple ID se pega directo):\n1. Abre velnecave.github.io/Alkenekave\n2. Inicio → «Sincronizar celular y compu (con GitHub)»\n3. Cuando pregunte si abrir GitHub, toca «Cancelar»\n4. Pega la clave y listo.\n\nNo la compartas con nadie.");
      else prompt("Copia esta clave y pégala en el otro aparato (Inicio → «Sincronizar…» → Cancelar → pegar). No la compartas con nadie:",c.token)};row.append(cp)}
  if(c){const o=document.createElement("button");o.className="btn";o.textContent="Salir de la nube";o.onclick=()=>{localStorage.removeItem("pinkas-sync");location.reload()};row.append(o)}};
setInterval(run,2*60*1000);setTimeout(run,2500);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")setTimeout(run,500)});
})();
