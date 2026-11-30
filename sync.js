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
async function run(){const c0=cfg();if(!c0||busy||!navigator.onLine)return;busy=true;setStatus("Sincronizando…");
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
window.__syncUI=row=>{const c=cfg();const b=document.createElement("button");b.className="btn";b.textContent=c?"Nube: "+c.email+" · sincronizar ahora":"Sincronizar en la nube (varios aparatos)";
  b.onclick=async()=>{if(cfg()){run();return}const url=prompt("URL de tu proyecto Supabase (https://xxxx.supabase.co):");if(!url)return;const key=prompt("Clave «anon public» de Supabase:");if(!key)return;const em=prompt("Tu correo:");if(!em)return;const pw=prompt("Una contraseña (mínimo 6 caracteres):");if(!pw)return;
    try{await login(url.trim(),key.trim(),em.trim(),pw);b.textContent="Nube: "+em+" · sincronizar ahora";run()}catch(e){alert(e.message)}};
  row.append(b);stEl=document.createElement("span");stEl.className="tiny";stEl.textContent=LSg("pinkas-syncst")||"";row.append(stEl);
  if(c){const o=document.createElement("button");o.className="btn";o.textContent="Salir de la nube";o.onclick=()=>{localStorage.removeItem("pinkas-sync");location.reload()};row.append(o)}};
setInterval(run,5*60*1000);setTimeout(run,2500);
})();
