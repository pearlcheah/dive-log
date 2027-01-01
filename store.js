/* Storage for the self-hosted app.
   Everything is saved on this device first (IndexedDB), so it works with no internet.
   When signed in to Google, it copies to a "Dive Log" folder in the person's own Drive:
     dive-log.json   every dive, photo entry, sighting and setting
     Photos/         the pictures and videos
   Each record carries the time it was last changed. When two devices differ, the newer one wins. */
/* Opening a shared link: read that one file, and touch nothing stored on this device. */
{const v=location.hash.match(/^#view-([\w-]{10,})$/),k=(window.DIVELOG?.googleApiKey||'').trim();
if(v)window.VIEWING=async()=>{let r;try{r=await fetch(`https://www.googleapis.com/drive/v3/files/${v[1]}?alt=media&key=${encodeURIComponent(k)}`)}catch{throw{code:'offline'}}if(!r.ok)throw{code:'gone'};return r.json()}}
if(!window.VIEWING){
const API='https://www.googleapis.com/',SCOPE='https://www.googleapis.com/auth/drive.file',CID=(window.DIVELOG?.googleClientId||'').trim(),KEY=(window.DIVELOG?.googleApiKey||'').trim();
const R=new Map,B=new Map,subs=[],urls=new Map,fns=new Set;let back=false,meta={},idb,busy=false,err='',timer,prog='';
const pr=r=>new Promise((y,n)=>{r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)});
const open=()=>{const q=indexedDB.open('divelog',1);q.onupgradeneeded=()=>{for(const s of['rec','info','data','meta'])q.result.createObjectStore(s)};return pr(q)};
const write=(list)=>new Promise((y,n)=>{const t=idb.transaction([...new Set(list.map(l=>l[0]))],'readwrite');for(const[s,k,v]of list)v===undefined?t.objectStore(s).delete(k):t.objectStore(s).put(v,k);t.oncomplete=()=>y();t.onabort=t.onerror=()=>n(t.error?.name==='QuotaExceededError'?{code:'quota_exceeded',message:'This device is out of space.'}:{code:'unavailable',message:'Could not save on this device.'})});
const all=async s=>{const o=idb.transaction(s).objectStore(s),[k,v]=await Promise.all([pr(o.getAllKeys()),pr(o.getAll())]);return k.map((x,i)=>[x,v[i]])};
const ready=(async()=>{idb=await open();for(const[k,v]of await all('rec'))R.set(k,v);for(const[k,v]of await all('info'))B.set(k,v);for(const[k,v]of await all('meta'))meta[k]=v;navigator.storage?.persist?.().catch(()=>{})})();
const setMeta=(k,v)=>{meta[k]=v;return write([['meta',k,v]])};
const fire=c=>{const docs=[];for(const[k,r]of R)if(!r.x&&k.startsWith(c+'/'))docs.push({id:k.slice(c.length+1),data:()=>r.v});for(const s of subs)if(s[0]===c)s[1]({docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false}})};
const tell=()=>fns.forEach(f=>f());
const stamp=k=>Math.max(Date.now(),(R.get(k)?.u||0)+1);
const change=async(k,r)=>{await ready;r.d=1;await write([['rec',k,r]]);R.set(k,r);fire(k.split('/')[0]);tell();soon()};
const db={doc:k=>({set:v=>change(k,{v:JSON.parse(JSON.stringify(v)),u:stamp(k)}),delete:()=>change(k,{x:1,u:stamp(k)})}),
  collection:c=>({onSnapshot:(f,e)=>{subs.push([c,f]);ready.then(()=>fire(c),e)}})};
const id=()=>{const a=crypto.getRandomValues(new Uint8Array(12));return[...a].map(x=>x.toString(16).padStart(2,'0')).join('')};
const assets={
  upload:async b=>{await ready;const k=id(),i={t:b.type||'application/octet-stream',n:b.size};await write([['data',k,b],['info',k,i]]);B.set(k,i);tell();soon();return{id:k}},
  delete:async k=>{const i=B.get(k);if(!i)return;const n=i.up?{...i,x:1,d:1}:undefined;await write([['data',k,undefined],['info',k,n]]);n?B.set(k,n):B.delete(k);const u=urls.get(k);if(u){URL.revokeObjectURL(u);urls.delete(k)}tell();soon()}};
/* Pictures load after the page is drawn: a marker address goes in first, then the real one replaces it. */
const want=new Set;
const url=k=>{if(urls.has(k))return urls.get(k);if(!want.has(k)){want.add(k);fetchBlob(k).then(b=>{if(!b){want.delete(k);return}const u=URL.createObjectURL(b),m='data:,'+k;urls.set(k,u);
  for(const e of document.querySelectorAll(`[src="${m}"],[poster="${m}"]`))for(const a of['src','poster'])if(e.getAttribute(a)===m)e.setAttribute(a,u);
  for(const e of document.querySelectorAll(`[style*="${k}"]`))e.style.backgroundImage=e.style.backgroundImage.replace(m,u);
  const p=document.getElementById('pinst');if(p)p.textContent=p.textContent.replace(m,u)}).catch(()=>want.delete(k))}return'data:,'+k};
async function fetchBlob(k){await ready;const b=await pr(idb.transaction('data').objectStore('data').get(k));if(b)return b;
  const i=B.get(k);if(!i?.g||i.x||!token())return null;const r=await call('drive/v3/files/'+i.g+'?alt=media'),n=new Blob([await r.arrayBuffer()],{type:i.t});await write([['data',k,n]]).catch(()=>{});return n}

/* ---- Google sign-in: a full-page redirect, which also works from a Home Screen icon ---- */
const ss={get:k=>{try{return sessionStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{v==null?sessionStorage.removeItem(k):sessionStorage.setItem(k,v)}catch{}}};
const token=()=>{const t=JSON.parse(ss.get('gt')||'null');return t&&t.e>Date.now()+3e4?t.a:null};
const home=()=>location.origin+location.pathname.replace(/index\.html$/,'');
function signIn(){const st=id();try{localStorage.setItem('gs',st)}catch{}
  location.href='https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:CID,redirect_uri:home(),response_type:'token',scope:SCOPE,state:st,include_granted_scopes:'false',...(meta.who?{login_hint:meta.who}:{})})}
{const h=new URLSearchParams(location.hash.slice(1));
 if(h.has('state')&&(h.has('access_token')||h.has('error'))){let st=null;try{st=localStorage.getItem('gs');localStorage.removeItem('gs')}catch{}
  if(st&&st===h.get('state')){if(h.has('access_token')){if((h.get('scope')||'').includes('drive.file'))back=true,ss.set('gt',JSON.stringify({a:h.get('access_token'),e:Date.now()+(+h.get('expires_in')||3500)*1e3}));else err='Google Drive access was not ticked. Connect again and tick the box.'}else err='Sign-in was cancelled.'}
  history.replaceState(null,'',home()+'#more')}}
async function call(path,o={}){
  const t=token();if(!t)throw{code:'signin'};
  let r;try{r=await fetch(path.startsWith('https:')?path:API+path,{...o,headers:{Authorization:'Bearer '+t,...o.headers}})}catch{throw{code:'offline'}}
  if(r.status===401){ss.set('gt',null);throw{code:'signin'}}
  if(!r.ok&&!(o.ok||[]).includes(r.status)){let m='';try{m=(await r.json()).error?.errors?.[0]?.reason||''}catch{}throw{code:m||'http',status:r.status}}
  return r}
const js=async(p,o)=>(await call(p,o)).json(),J={'Content-Type':'application/json'};
const find=async(kind,body,parent)=>{                // the app's own folders and file, found by a hidden label, not by name
  const q=encodeURIComponent(`appProperties has { key='divelog' and value='${kind}' } and trashed=false`);
  const f=(await js(`drive/v3/files?q=${q}&orderBy=createdTime&fields=files(id)`)).files[0];if(f)return f.id;
  return body?(await js('drive/v3/files?fields=id',{method:'POST',headers:J,body:JSON.stringify({...body,appProperties:{divelog:kind},...(parent?{parents:[parent]}:{})})})).id:null};
const put=async(metaBody,blob,method,path)=>{const r=await call(`upload/drive/v3/files${path}?uploadType=resumable&fields=id`,{method,headers:{...J,'X-Upload-Content-Type':blob.type},body:JSON.stringify(metaBody),ok:[409]});if(r.status===409)return;const u=r.headers.get('Location');if(!u)throw{code:'http'};await call(u,{method:'PUT',body:blob,headers:{'Content-Type':blob.type}})};

async function exchange(file){                         // merge what Drive has with what this device has, then save the result
  let remote={rec:{},files:{}};
  if(file){const r=await call(`drive/v3/files/${file}?alt=media`),t=await r.text();if(t.trim()){try{remote=JSON.parse(t)}catch{throw{code:'damaged'}}if(!remote||typeof remote.rec!=='object'||typeof remote.files!=='object')throw{code:'damaged'};if(remote.version>1)throw{code:'newer'}}}
  const w=[],cols=new Set;
  for(const[k,r]of Object.entries(remote.rec)){const l=R.get(k);if(!/^(dives|media|sightings|prefs)\/[\w.-]+$/.test(k)||!(r.u>0))continue;if(!l||r.u>l.u){const n=r.x?{x:1,u:r.u}:{v:r.v,u:r.u};R.set(k,n);w.push(['rec',k,n]);cols.add(k.split('/')[0])}}
  for(const[k,f]of Object.entries(remote.files)){const l=B.get(k);if(!/^\w+$/.test(k))continue;if(f.x){if(l&&!l.x){B.set(k,{...l,...f,up:1});w.push(['info',k,{...l,...f,up:1}],['data',k,undefined])}else if(!l){B.set(k,{...f,up:1});w.push(['info',k,{...f,up:1}])}}else if(!l){B.set(k,{...f,up:1});w.push(['info',k,{...f,up:1}])}}
  if(w.length)await write(w);cols.forEach(fire);
  const rec={},files={},sent=[];let diff=!file;
  for(const[k,r]of R){rec[k]=r.x?{x:1,u:r.u}:{v:r.v,u:r.u};const o=remote.rec[k];if(!o||o.u<r.u)diff=true;if(r.d)sent.push([k,r.u])}
  for(const[k,i]of B)if(i.up){files[k]=i.x?{g:i.g,t:i.t,n:i.n,x:1}:{g:i.g,t:i.t,n:i.n};const o=remote.files[k];if(!o||!o.x!==!i.x)diff=true}
  if(diff){const b=new Blob([JSON.stringify({app:'dive-log',version:1,saved:new Date().toISOString(),rec,files})],{type:'application/json'});
    if(file)await put({},b,'PATCH','/'+file);else await put({name:'dive-log.json',parents:[await root()],appProperties:{divelog:'data'}},b,'POST','')}
  const c=[];for(const[k,u]of sent){const r=R.get(k);if(r.u===u){delete r.d;c.push(['rec',k,r])}}if(c.length)await write(c)}
const root=()=>find('root',{name:'Dive Log',mimeType:'application/vnd.google-apps.folder'});
const pending=()=>[...B].filter(([,i])=>!i.up&&!i.x);
async function sync(asked){
  await ready;if(!CID)return;if(busy)return;
  if(!token()){if(asked)signIn();return}
  busy=true;err='';prog='';tell();
  try{
    const who=(await js('drive/v3/about?fields=user(emailAddress,permissionId)')).user;
    if(meta.acct&&meta.acct!==who.permissionId){ss.set('gt',null);throw{code:'account'}}
    if(!meta.acct){await setMeta('acct',who.permissionId);await setMeta('who',who.emailAddress)}
    await exchange(await find('data'));
    const todo=pending();
    if(todo.length){const dir=await find('photos',{name:'Photos',mimeType:'application/vnd.google-apps.folder'},await root());let n=0;
      for(const[k,i]of todo){prog=`Copying picture ${++n} of ${todo.length}`;tell();
        const b=await pr(idb.transaction('data').objectStore('data').get(k));if(!b||!B.has(k))continue;
        if(!i.g){i.g=(await js('drive/v3/files/generateIds?count=1')).ids[0];await write([['info',k,i]])}   // fixed id first, so a broken upload never makes a second copy
        await put({id:i.g,name:k+({'image/jpeg':'.jpg','image/png':'.png','video/mp4':'.mp4','video/quicktime':'.mov','video/webm':'.webm'}[i.t]||''),parents:[dir]},b,'POST','');
        const now=B.get(k);if(now){now.up=1;await write([['info',k,now]])}else await call('drive/v3/files/'+i.g,{method:'PATCH',headers:J,body:'{"trashed":true}',ok:[404]})}}
    for(const[k,i]of B)if(i.x&&i.d&&i.g){await call('drive/v3/files/'+i.g,{method:'PATCH',headers:J,body:'{"trashed":true}',ok:[404]});delete i.d;await write([['info',k,i]]);prog='x'}
    if(todo.length||prog==='x')await exchange(await find('data'));
    await setMeta('last',Date.now());
  }catch(e){err={signin:'Google needs you to sign in again.',offline:'No connection. Everything is safe on this device.',account:'That is a different Google account from the one this log uses. Sign in with '+meta.who+'.',storageQuotaExceeded:'Your Google storage is full.',damaged:'The backup file in Drive could not be read, so it was left untouched. Restore an earlier version of dive-log.json in Drive.',newer:'This backup was made by a newer version of the app. Update the app first.',accessNotConfigured:'The Google Drive API is not switched on yet. See step 2 of the setup guide.'}[e.code]||'The backup did not finish. Nothing was lost; try again later.'}
  finally{busy=false;prog='';tell()}
}
const soon=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(token()&&navigator.onLine!==false)sync()},5000)};
/* A shared dive is its own file in Drive that anyone with the link may read. The log itself is never shared. */
async function share(blob,old,name){
  await ready;const pub=g=>call(`drive/v3/files/${g}/permissions`,{method:'POST',headers:J,body:'{"role":"reader","type":"anyone"}'});
  if(old){const r=await call('drive/v3/files/'+old+'?fields=id,trashed',{ok:[404]});if(r.ok&&!(await r.json()).trashed){await put({name:name+'.json'},blob,'PATCH','/'+old);await pub(old);return old}}
  const dir=await find('shared',{name:'Shared dives',mimeType:'application/vnd.google-apps.folder'},await root()),g=(await js('drive/v3/files/generateIds?count=1')).ids[0];
  await put({id:g,name:name+'.json',parents:[dir]},blob,'POST','');await pub(g);return g}
const unshare=g=>call('drive/v3/files/'+g,{method:'DELETE',ok:[404]});      // deleted outright: a file in the trash could still be opened
addEventListener('online',soon);
function state(){const n=[...R.values()].filter(r=>r.d).length+pending().length,signed=!!token();
  return{can:!!CID,canShare:!!CID&&!!KEY,signed,busy,last:meta.last,who:meta.who,left:n,short:busy?'Backing up…':n?n+' not backed up':meta.last?'Backed up':'Back up',
  text:!CID?'Not set up yet. Everything is saved on this device only. Add your Google client ID to config.js to switch backup on.':busy?prog||'Backing up…':err||(n?`${n} ${n>1?'changes are':'change is'} only on this device.`:meta.last?'Everything is backed up.':'Connect once, and your log copies itself to your own Drive.')}}
window.Store={blob:fetchBlob,share,unshare,link:g=>home()+'#view-'+g,url,sync,state,on:f=>fns.add(f)};
window.claude={use:async n=>{await ready;return{db,assets,downloads:{save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)}}}[n]||null}};
ready.then(()=>{tell();back?sync():soon()});
if('serviceWorker'in navigator&&window.isSecureContext){const sw=navigator.serviceWorker;let had=!!sw.controller;      // say so when a newer version has been fetched, and let the diver choose when to reload
  sw.addEventListener('controllerchange',()=>{if(had)dispatchEvent(new Event('newversion'));had=true});
  sw.register('sw.js').then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden&&navigator.onLine)r.update().catch(()=>{})})).catch(()=>{})}
}
