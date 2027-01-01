{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const main=$('#main'),sheet=$('#sheet');
let kept=null;
const D={dives:new Map,media:new Map,sightings:new Map,prefs:new Map};
const S={db:null,assets:null,user:null,dl:null,me:'me',owner:false,write:true,names:{},who:'all',demo:false,ready:false,group:'All',q:'',site:null,cam:null};
const GROUPS=['Nudibranchs and slugs','Fish','Sharks and rays','Crustaceans','Octopus, squid and cuttlefish','Turtles and sea snakes','Corals and anemones','Mammals','Other'];
const VIS=['','Poor, under 5 m','Fair, 5 to 10 m','Good, 10 to 20 m','Excellent, over 20 m'],CUR=['None','Mild','Moderate','Strong'];
/* Costasiella kuroshimae, carried over from the printed log's rating row */
const art=(on=1)=>`<svg class="slug${on?'':' off'}" viewBox="0 0 96 62" aria-hidden="true"><path d="M8 48c-3-9 3-15 11-15 10 0 16 9 30 11l25 6c-16 5-60 6-66-2z" fill="#f4f3dc" stroke="#244b32" stroke-width="2"/>${[[30,40,-38],[41,42,-16],[52,44,8],[63,47,34]].map(([x,y,r])=>`<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 4C-12-8-11-25 0-36 11-25 12-8 0 4z" fill="#58b05a" stroke="#244b32" stroke-width="2"/><path d="M-4-28Q0-38 4-28z" fill="#ff5e92"/><path d="M0-3v-20" stroke="#bfe6a4" stroke-width="2.5"/></g>`).join('')}<path d="M13 35C12 26 9 22 5 20M20 33c1-9 0-13-3-17" fill="none" stroke="#244b32" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="41" r="2.2" fill="#10241a"/><circle cx="20" cy="41" r="2.2" fill="#10241a"/></svg>`;
const look=()=>(kept||D).prefs.get('look')||{};
const slug=(on=1)=>look().rate?`<img class="slug pic${on?'':' off'}" src="${esc(blob(look().rate))}" alt="">`:on?'<img class="slug pic" src="rate-on.png" alt="">':'<span class="slug line"></span>';
const rate=(n,sm=1)=>n?`<span class="slugs ${sm?'sm':''}" role="img" aria-label="${n} out of 5">${[1,2,3,4,5].map(i=>slug(i<=n)).join('')}</span>`:'';
const toast=(t,ms=4200)=>{const e=$('#toast');e.textContent=t;clearTimeout(toast.t);toast.t=setTimeout(()=>e.textContent='',ms)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const day=s=>{const d=new Date(s+(s.length<11?'T00:00':''));return isNaN(d)?'':d.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})};
const asUTC=s=>s?Date.parse(s.slice(0,16).padEnd(16)+(s.length>16?s.slice(16):':00')+'Z'):NaN;
const local=ms=>new Date(ms).toISOString().slice(0,19);
const clock=s=>{s=Math.round(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const blob=id=>id?(/^(data|blob):/.test(id)||Lookup.ok(id)?id:window.Store?Store.url(id):'/_blob/'+encodeURIComponent(id)):'';
const bg=id=>id?`style="background-image:url('${esc(blob(id))}')"`:'';
const nameOf=id=>id===S.me?'You':S.names[id]?.name||(S.demo?'Sample buddy':'Buddy');
const vals=m=>[...m.values()];
const dives=(all)=>vals(D.dives).filter(d=>all||S.who==='all'||d.by===S.who).sort((a,b)=>b.date<a.date?-1:1);
const pics=id=>vals(D.media).filter(m=>m.dive===id).sort((a,b)=>(a.t??1e9)-(b.t??1e9)||(a.at-b.at));
const seen=id=>vals(D.sightings).filter(s=>s.dive===id);
const heroOf=d=>D.media.get(d.hero)||pics(d.id)[0];
const mine=o=>S.demo||o.by===S.me||S.owner;
const canWrite=()=>S.demo||(S.db&&S.write);
const secsIn=(d,m)=>m.t==null?null:m.t+(m.fix?0:(d.cam||0)*60);

/* ---- saving ---- */
const plain=o=>JSON.parse(JSON.stringify(o));
async function put(col,o){
  const body=plain({...o});delete body.id;
  if(S.demo){D[col].set(o.id,{...body,id:o.id});later();return true}
  if(!canWrite()){toast('This log cannot be changed from here.');return false}
  try{await S.db.doc(col+'/'+o.id).set(body);D[col].set(o.id,{...body,id:o.id});return true}
  catch(e){toast(e.code==='quota_exceeded'?'The log is full, so this was not saved.':e.code==='invalid_argument'?'Not saved. You may not have editing access.':'Not saved. Check your connection and try again.');return false}
}
async function drop(col,id){if(!S.demo){try{await S.db.doc(col+'/'+id).delete()}catch{toast('Could not delete. Try again.');return false}}D[col].delete(id);later();return true}
async function dropMedia(m){if(!await drop('media',m.id))return false;if(!S.demo&&S.assets)for(const a of[m.img,m.thumb,m.video,...(m.frames||[])])if(a)S.assets.delete(a).catch(()=>{});for(const s of vals(D.sightings))if(s.media===m.id)await put('sightings',{...s,media:null});return true}

/* ---- drawing ---- */
const sil=(d,c='#8fdcd8')=>{const t=d.pt?.length?d.pt:[0,.1,.72,.84,.93,1],p=d.pt?.length?d.pd:[0,1,.85,.25,.25,0],T=t.at(-1)||1,M=Math.max(...p)||1;return`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 12${t.map((x,i)=>`L${(x/T*100).toFixed(1)} ${(12+p[i]/M*70).toFixed(1)}`).join('')}V12z" fill="${c}" opacity=".45"/></svg>`};
const thumb=d=>{const m=heroOf(d);return`<div class="pic" ${m?bg(m.thumb||m.img):''}>${m?'':sil(d)}</div>`};
const facts=d=>[d.max&&`${d.max} m`,d.mins&&`${d.mins} min`,d.temp!=null&&d.temp!==''&&`${d.temp}°C`].filter(Boolean).join(', ');
/* site: the local name, typed by the diver. area: the location it belongs to, from the lookup. */
const isPlace=n=>PLACES.some(p=>p[0]===n);
const areaOf=d=>d.area||(isPlace(d.site)?d.site:'');            // older entries kept the location in the site field
const siteOf=d=>d.area||!isPlace(d.site)?d.site||'':'';
const title=d=>siteOf(d)||areaOf(d)||'Site not named';
const where=d=>[siteOf(d)&&areaOf(d),d.country].filter(Boolean).join(', ');
/* The lookup: known dive areas, plus every location already used in this log. */
function areas(){const m=new Map;for(const p of PLACES)m.set(p[0],{lat:p[1],lon:p[2],country:p[3]});for(const d of dives(1).reverse()){const a=areaOf(d);if(!a)continue;const o=m.get(a);if(!o)m.set(a,{lat:d.lat??null,lon:d.lon??null,country:d.country||'',own:1});else if(o.own){if(o.lat==null&&d.lat!=null){o.lat=d.lat;o.lon=d.lon}o.country=o.country||d.country||''}}return m}
function nearArea(lat,lon){let b=null;for(const[n,a]of areas()){if(a.lat==null)continue;const q=km(lat,lon,a.lat,a.lon);if(q<(a.own?15:30)&&(!b||q-(a.own?5:0)<b.w))b={n,q,w:q-(a.own?5:0),country:a.country}}return b}
/* Where to draw a dive: its own pin, else one already set for that site, else the middle of its location. */
const pins=()=>{const A=areas(),S1=new Map;for(const d of dives(1))if(d.lat!=null&&!d.pin&&siteOf(d)){const k=siteOf(d)+'|'+areaOf(d);if(!S1.has(k))S1.set(k,d)}return d=>{if(d.lat!=null&&!d.pin)return d;const s=siteOf(d)&&S1.get(siteOf(d)+'|'+areaOf(d)),a=A.get(areaOf(d));return s||(d.lat!=null?d:a?.lat!=null?a:null)}};
/* Dive centers used so far, those at this location first. */
const centersIn=a=>{const l=dives(1).filter(d=>d.center);return[...new Set([...l.filter(d=>a&&areaOf(d)===a),...l].map(d=>d.center))]};
const sitesIn=a=>[...new Set(dives(1).filter(d=>siteOf(d)&&(!a||areaOf(d)===a)).map(siteOf))].sort();
const opts=l=>l.map(x=>`<option value="${esc(x)}">`).join('');
let map=null,picker=null,three=null,rmap=null,play=0;
function quit(){map?.destroy();picker?.destroy();three?.destroy();rmap?.destroy();cancelAnimationFrame(play);play=0;map=picker=three=rmap=null}
function later(){clearTimeout(later.t);later.t=setTimeout(()=>{
  const a=document.activeElement,r=route();
  if(r==='log'||r==='import'||r==='more'&&main.contains(a)&&a.type==='color'||r.startsWith('edit-')||!sheet.hidden){later.due=1;return}
  if(main.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)){later.due=1;return}
  render(true)},60)}
main.addEventListener('focusout',()=>{if(later.due){later.due=0;later()}});
const route=()=>S.viewing?'dive-v':location.hash.slice(1)||'map';
function render(keep){
  const r=route(),y=main.scrollTop;if(!S.ready)return;
  $$('#nav a').forEach(a=>{const h=a.hash.slice(1);a.toggleAttribute('aria-current',h===r||(h==='dives'&&/^(dive|edit)-/.test(r)));if(a.hasAttribute('aria-current'))a.setAttribute('aria-current','page')});
  $('#banner').hidden=!S.demo&&!S.fresh;if(!S.demo&&S.fresh)$('#banner').innerHTML='<span>A new version is ready. Save what you are typing first.</span><button type="button" data-do="reload">Reload</button>';if(S.demo)$('#banner').innerHTML='<span>Sample dives. Nothing here is saved.</span><button type="button" data-do="demo-off">Close sample</button>';
  who();
  if(!(keep&&r==='map'&&map))quit();
  if(r==='dives')pgDives();else if(r==='species')pgSpecies();else if(r==='stats')pgStats();else if(r==='log')pgLog();else if(r==='more')pgMore();else if(r==='import')pgImport();
  else if(r.startsWith('edit-')&&D.dives.has(r.slice(5)))pgLog(D.dives.get(r.slice(5)));
  else if(r.startsWith('dive-')&&D.dives.has(r.slice(5)))pgDive(D.dives.get(r.slice(5)));
  else pgMap();
  main.scrollTop=keep?y:0;
}
function who(){
  const ids=[...new Set(vals(D.dives).map(d=>d.by))],s=$('#who');s.hidden=ids.length<2;if(s.hidden){S.who='all';return}
  if(!ids.includes(S.who))S.who='all';
  s.replaceChildren(new Option('Everyone','all'),...ids.map(i=>new Option(i===S.me?'My dives':nameOf(i),i)));s.value=S.who;
}
const card=d=>`<a class="card" href="#dive-${esc(d.id)}">${thumb(d)}<div><b>${esc(title(d))}</b><small>${esc(day(d.date))}<br>${esc(facts(d))}</small></div></a>`;
function pgMap(){
  const ds=dives(),by=new Map;
  const pin=pins();for(const d of ds){const g=pin(d);if(!g)continue;const k=(+g.lat).toFixed(3)+','+(+g.lon).toFixed(3);if(!by.has(k))by.set(k,{id:k,lat:+g.lat,lon:+g.lon,name:title(d),n:0,ids:[],img:''});const p=by.get(k);p.n++;p.ids.push(d.id);const m=heroOf(d);if(!p.img&&m)p.img=blob(m.thumb||m.img)}
  if(!map){
    main.innerHTML='<div class="home"><div class="map" aria-label="Map of dive sites"></div><div id="under"></div></div>';
    map=new DiveMap($('.map',main),{places:PLACES,view:S.view,onPin:l=>{S.site=l.flatMap(p=>p.ids);under()},onTap:()=>{if(S.site){S.site=null;under()}}});
    if(!S.view&&by.size)map.fit([...by.values()]);S.view=map.v;
  }
  map.setPins([...by.values()]);
  function under(){const u=$('#under');if(!u)return;
    const list=S.site?ds.filter(d=>S.site.includes(d.id)):ds;
    u.innerHTML=ds.length?`<div class="strip" aria-label="Dives">${(list.length?list:ds).slice(0,40).map(card).join('')}</div>`
    :`<div class="start"><h1>Your dives, on one map</h1><p>Read a file from your dive computer, add photos, and each picture finds its place on the depth profile.</p><div class="row"><a class="btn hot" href="#log">Log a dive</a><button class="btn alt" type="button" data-do="demo-on">Look at a sample first</button></div></div>`}
  under();
}
function pgDives(){
  main.innerHTML=`<div class="page"><div class="row"><h1 class="grow">Dives</h1><a class="btn hot" href="#log">Log a dive</a></div><label>Search<input id="q" type="search" placeholder="Site, dive center, buddy, species or note" value="${esc(S.q)}"></label><div id="list"></div></div>`;
  const fill=()=>{const q=S.q.trim().toLowerCase(),l=dives().filter(d=>!q||[d.site,d.area,d.country,d.center,d.buddy,d.notes,day(d.date),...seen(d.id).flatMap(s=>[s.common,s.sci])].join(' ').toLowerCase().includes(q));
    $('#list').innerHTML=l.map(d=>`<a class="item" href="#dive-${esc(d.id)}">${thumb(d)}<div><b>${esc(title(d))}</b><span class="soft">${esc([where(d),day(d.date)].filter(Boolean).join(', '))}</span><br>${esc(facts(d))}</div></a>`).join('')||`<p class="soft">${q?'No dives match that search.':'No dives yet. Log one from a dive computer file, or type it in.'}</p>`};
  fill();$('#q').oninput=e=>{S.q=e.target.value;fill()};
}
const key=s=>(s.sci||s.common||'').trim().toLowerCase();
function life(list){const m=new Map;for(const s of list){const k=key(s);if(!k)continue;if(!m.has(k))m.set(k,{k,common:s.common,sci:s.sci,group:s.group,all:[]});const e=m.get(k);e.all.push(s);if(!e.common)e.common=s.common}
  for(const e of m.values()){e.all.sort((a,b)=>(D.dives.get(a.dive)?.date||'')<(D.dives.get(b.dive)?.date||'')?-1:1);const p=e.all.map(s=>D.media.get(s.media)).find(Boolean);e.pic=p&&(p.thumb||p.img);if(!e.pic){const r=e.all.map(s=>s.ref).find(r=>Lookup.ok(r?.url));if(r){e.pic=r.url;e.ref=r}}}
  return[...m.values()].sort((a,b)=>(a.common||a.sci).localeCompare(b.common||b.sci))}
function pgSpecies(){
  const ok=new Set(dives().map(d=>d.id)),un=vals(D.sightings).filter(s=>ok.has(s.dive)&&!named(s)),l=life(vals(D.sightings).filter(s=>ok.has(s.dive))),gs=['All',...GROUPS.filter(g=>l.some(e=>e.group===g))];if(!gs.includes(S.group))S.group='All';
  const show=l.filter(e=>S.group==='All'||e.group===S.group);
  main.innerHTML=`<div class="page"><h1>${l.length?l.length+' species':'Species'}</h1>${un.length?`<section><h2>To identify</h2><div class="seen">${un.map(s=>{const m=D.media.get(s.media),d=D.dives.get(s.dive);return`<div>${m?`<button class="mini" type="button" data-do="photo" data-id="${esc(m.id)}" aria-label="Open photo" ${bg(m.thumb||m.img)}></button>`:''}<span class="grow"><b>${esc(s.note||'Unknown')}</b><em>${esc(title(d))}, ${esc(day(d.date))}${s.depth!=null?`, ${esc(s.depth)} m`:''}</em></span><button class="btn alt small" type="button" data-do="editsp" data-id="${esc(s.id)}">Name it</button></div>`}).join('')}</div></section>`:''}${l.length?`${window.Store&&canWrite()&&!S.demo&&l.some(e=>!e.pic)?`<div><button class="btn alt" type="button" data-do="refall">Find reference photos for ${l.filter(e=>!e.pic).length} species</button><p class="small soft" id="rf" role="status" style="margin-top:6px">For species you have no photo of. Needs internet.</p></div>`:''}<div class="chips">${gs.map(g=>`<button type="button" data-do="group" data-id="${esc(g)}" aria-pressed="${g===S.group}">${esc(g)}</button>`).join('')}</div><div class="life">${show.map(e=>`<button type="button" data-do="species" data-id="${esc(e.k)}"><div class="pic" ${bg(e.pic)}>${e.pic?e.ref?'<i class="tag">Reference</i>':'':'No photo yet'}</div><b>${esc(e.common||e.sci)}</b><span class="small soft"><i>${esc(e.sci)}</i><br>${e.all.length} ${e.all.length>1?'sightings':'sighting'}</span></button>`).join('')}</div>`:`<p class="soft">Your life list builds up as you log what you saw. Open a dive and add a species. If you don’t know the name yet, leave it empty and it waits here.</p>`}</div>`;
}
const checks=n=>{const q=encodeURIComponent(n);return`<a href="https://www.inaturalist.org/taxa/search?q=${q}" target="_blank" rel="noopener">iNaturalist</a> <a href="https://www.marinespecies.org/aphia.php?p=taxlist&tName=${q}" target="_blank" rel="noopener">WoRMS</a>`};
function openSheet(t,html){sheet.innerHTML=`<div class="bar"><b>${esc(t)}</b><button class="x" type="button" data-do="close" aria-label="Close">×</button></div>${html}`;sheet.hidden=false;sheet.scrollTop=0;sheet.focus()}
function closeSheet(){if(sheet.hidden)return;sheet.hidden=true;sheet.innerHTML='';later.due=0;render(true)}
const credit=r=>`<p class="small soft">Reference photo, not yours${r.sci?', of <i>'+esc(r.sci)+'</i>':''}. ${esc(r.by)}${r.id?`, via <a href="https://www.inaturalist.org/taxa/${+r.id}" target="_blank" rel="noopener">iNaturalist</a>`:''}</p>`;
function spSheet(k){const e=life(vals(D.sightings)).find(e=>e.k===k);if(!e)return;const ds=e.all.map(s=>D.dives.get(s.dive)).filter(Boolean),dep=e.all.map(s=>s.depth).filter(x=>x!=null);
  openSheet(e.common||e.sci,`${e.pic?`<div class="big"><img src="${esc(blob(e.pic))}" alt="${esc(e.common)}"></div>`:''}<div class="page">${e.ref?credit(e.ref):''}<div><h1>${esc(e.common||e.sci)}</h1><p class="soft"><i>${esc(e.sci)}</i>${e.sci?', ':''}${esc(e.group)}</p></div><p>${dep.length?`Photographed between ${Math.min(...dep)} and ${Math.max(...dep)} m. `:''}${ds[0]?`First logged ${esc(day(ds[0].date))} at ${esc(title(ds[0]))}.`:''}</p>${canWrite()&&(!e.pic||e.ref)?`<p><button class="btn alt" type="button" data-do="refsp" data-id="${esc(e.k)}">${e.ref?'Change reference photo':'Add a reference photo'}</button></p>`:''}<p class="cand">Compare with reference records: ${checks(e.sci||e.common)}</p><h2>Where you saw it</h2><div>${[...new Set(ds)].map(d=>`<a class="item" href="#dive-${esc(d.id)}">${thumb(d)}<div><b>${esc(title(d))}</b><span class="soft">${esc(day(d.date))}</span></div></a>`).join('')}</div></div>`)}

/* ---- one dive ---- */
const named=s=>!!(s.common||s.sci);
const row=(s,w)=>`<div><span><b>${esc(s.common||s.sci||'Unknown')}</b><em><i>${esc(s.sci)}</i>${s.depth!=null?` at ${esc(s.depth)} m`:''}</em>${s.note?`<em>${esc(s.note)}</em>`:''}</span>${w?`<button class="btn ${named(s)?'bare':'alt'} small" type="button" data-do="editsp" data-id="${esc(s.id)}">${named(s)?'Edit':'Name it'}</button>`:''}</div>`;
function pgDive(d){
  const P=pics(d.id),h=heroOf(d),sp=seen(d.id),w=canWrite();
  const f=[[d.max,' m','Max depth'],[d.avg,' m','Average'],[d.mins,' min','Dive time'],[d.temp,'°C','Lowest temp'],[d.o2&&d.o2!=21?d.o2:null,'%','Oxygen'],[d.barIn&&d.barOut?d.barIn-d.barOut:null,' bar','Gas used']].filter(x=>x[0]!=null&&x[0]!=='');
  const placed=P.filter(m=>m.t!=null),miss=P.length-placed.length;
  main.innerHTML=`<div class="hero${h?' pic':''}" ${h?bg(h.img):''}><div><div class="in"><h1>${esc(title(d))}</h1><p>${esc([where(d),day(d.date),!d.notime&&d.date?.slice(11,16)].filter(Boolean).join(', '))}</p></div></div></div>
  <div class="page"><div class="figs">${f.map(([v,u,l])=>`<div><b>${esc(v)}${u}</b><span>${l}</span></div>`).join('')}</div>
  <section class="prof">${d.rt?.length?`<div class="tabs" role="group" aria-label="View">${[['profile','Profile'],['3d','3D route'],['map','Map']].map(([k,n])=>`<button type="button" data-do="pv" data-id="${k}" aria-pressed="${pv(d)===k}">${n}</button>`).join('')}</div>`:''}<div class="read"><span id="rd">${pv(d)==='profile'?'Drag across the dive':'Slide to follow the dive'}</span><span id="rt"></span></div>${pv(d)==='profile'?'<div class="plot" id="plot"><svg></svg></div>':`<div id="stage" class="${pv(d)==='map'?'map stage':'stage three'}"></div><div class="scrub"><button type="button" id="ply" aria-label="Play">▶</button><input type="range" id="scr" min="0" max="${d.pt.at(-1)}" value="0" aria-label="Time into the dive"></div>${pv(d)==='3d'?'<div class="tabs two-"><button type="button" data-do="v3" data-id="a">Angled</button><button type="button" data-do="v3" data-id="s">Side</button><button type="button" data-do="v3" data-id="t">Top</button><button type="button" data-do="v3" data-id="x">Stretch</button></div>':''}`}<p class="note">${pv(d)!=='profile'?routeNote(d):d.pt?.length?(placed.length?'Photos sit where the camera clock says they were taken.':'Photos you add will appear here at the depth they were taken.'):'Drawn from max depth and time. Add the dive computer file to see the real profile.'}</p></section>
  <section class="page" style="padding:0"><div class="row"><h2 class="grow">Photos and video</h2>${w&&(S.assets||S.demo)?`<label class="btn" style="display:inline-flex">Add<input id="files" type="file" accept="image/*,video/*" multiple hidden></label>`:''}</div>
  <p id="up" class="soft" role="status"></p>
  ${P.length?`<div class="film">${P.map(m=>{const t=secsIn(d,m),z=depthAt(d,t);return`<button type="button" data-do="photo" data-id="${esc(m.id)}" aria-label="Open ${m.kind==='video'?'video':'photo'}" ${bg(m.thumb||m.img)}>${z!=null?`<i>${z} m</i>`:m.kind==='video'?'<i>Video</i>':''}</button>`}).join('')}</div>`:`<p class="soft">${S.assets||S.demo?'Nothing added yet.':S.viewing?'No photos shared.':'Uploading needs editing access to this log.'}</p>`}
  ${P.length&&w&&d.pt?.length?`<details><summary>Photos at the wrong depth?</summary><div class="page" style="padding:12px 0 0"><p class="small soft">Move them all by the minutes your camera clock was off.${miss?` ${miss} ${miss>1?'have':'has'} no usable time and can be placed by hand from the photo.`:''}</p><div class="row"><button class="btn alt" type="button" data-do="cam" data-n="-60">−1 h</button><button class="btn alt" type="button" data-do="cam" data-n="-1">−1 min</button><b>${d.cam||0} min</b><button class="btn alt" type="button" data-do="cam" data-n="1">+1 min</button><button class="btn alt" type="button" data-do="cam" data-n="60">+1 h</button></div></div></details>`:''}</section>
  <div class="two"><section><h2>Seen on this dive</h2><div class="seen">${sp.map(s=>row(s,w)).join('')||'<p class="soft">No species logged yet.</p>'}</div>${w?'<p><button class="btn bare" type="button" data-do="addsp">Add a species</button></p>':''}</section>
  <section><h2>Log notes</h2><p style="white-space:pre-wrap;margin-block:8px">${esc(d.notes)||'<span class="soft">No notes.</span>'}</p>${rate(d.rating)}<p class="soft">${esc([d.center&&'Dive center: '+d.center,d.buddy&&'Buddy: '+d.buddy,d.vis&&'Visibility: '+VIS[d.vis],d.cur&&'Current: '+d.cur,d.barIn&&d.barOut&&`Tank: ${d.barIn} to ${d.barOut} bar`].filter(Boolean).join('. '))}</p></section></div>
  ${S.viewing?'<p class="soft small">A dive shared from a personal dive log. View only.</p>':''}${!S.viewing?`<div class="row"><button class="btn hot" type="button" data-do="pic">Share as a picture</button>${w&&mine(d)&&!S.demo?'<button class="btn alt" type="button" data-do="share">Share a link</button>':''}</div>`:''}${w&&mine(d)?`<div class="row"><a class="btn alt" href="#edit-${esc(d.id)}">Edit dive</a><button class="btn bare" type="button" data-do="del">Delete dive</button></div>`:''}</div>`;
  if(pv(d)==='profile')plot(d);else stage(d);
  const fi=$('#files');if(fi)fi.onchange=()=>addFiles(d.id,[...fi.files]);
}
const at=(d,s,a)=>{const t=d.pt;if(!t?.length||s==null||s<0||s>t.at(-1))return null;let i=t.findIndex(x=>x>=s);if(i<=0)return a[0];const p=a[i-1],q=a[i];if(p==null||q==null)return q??p;return p+(q-p)*(s-t[i-1])/((t[i]-t[i-1])||1)};
const depthAt=(d,s)=>{const z=at(d,s,d.pd||[]);return z==null?null:+z.toFixed(1)};
/* ---- the underwater route ---- */
const pv=d=>d.rt?.length?S.pv||'profile':'profile';
const toGeo=(d,x,y)=>[+d.lat+y/110574,+d.lon+x/(111320*Math.cos(d.lat*Math.PI/180))];
const exitOf=d=>{if(d.xlat==null||d.lat==null)return null;const x=(d.xlon-d.lon)*111320*Math.cos(d.lat*Math.PI/180),y=(d.xlat-d.lat)*110574,gap=d.xgap??Math.hypot(x-d.rx.at(-1),y-d.ry.at(-1));return gap>25&&gap<5000?{x,y,gap:Math.round(gap)}:null};
const routeNote=d=>{const e=exitOf(d);let n=0;for(let i=1;i<d.rt.length;i++)n+=Math.hypot(d.rx[i]-d.rx[i-1],d.ry[i]-d.ry[i-1]);return`About ${Math.round(n/10)*10} m swum. Your watch estimates this path from motion and compass, as GPS does not work underwater.${e?` Here the path ends ${e.gap} m from where GPS placed you after surfacing, so treat its direction with care.`:''}`};
function read(d,s){S.cur={dive:d.id,s};const c=d.pc?.length?at(d,s,d.pc):null,p=d.pp?.length?at(d,s,d.pp):null;$('#rd').textContent=clock(s)+' into the dive';$('#rt').textContent=[(depthAt(d,s)??0).toFixed(1)+' m',c!=null&&Math.round(c)+'°C',p&&Math.round(p)+' bar'].filter(Boolean).join(', ')}
function stage(d){
  const el=$('#stage'),T=d.pt.at(-1),pts=d.rt.map((t,i)=>({t,x:d.rx[i],y:d.ry[i],z:depthAt(d,Math.min(t,T))??0})),e=exitOf(d);
  const ph=pics(d.id).map(m=>{const t=secsIn(d,m),z=depthAt(d,t);return z==null?null:{id:m.id,t,z,img:blob(m.thumb||m.img)}}).filter(Boolean);
  three?.destroy();rmap?.destroy();three=rmap=null;let where;
  if(pv(d)==='3d'){three=new Route3D(el,{pts,exit:e,photos:ph,onPhoto:photo});where=s=>{three.cur=s;three.draw()}}
  else{const near=t=>pts.reduce((a,b)=>Math.abs(b.t-t)<Math.abs(a.t-t)?b:a);
    rmap=new DiveMap(el,{places:PLACES,line:pts.map(p=>toGeo(d,p.x,p.y)),exit:e&&toGeo(d,e.x,e.y),sat:true,onPin:l=>photo(l[0].id)});rmap.setPins(ph.map(p=>{const q=near(p.t),g=toGeo(d,q.x,q.y);return{id:p.id,lat:g[0],lon:g[1],name:'Photo at '+p.z+' m',n:1,img:p.img}}));rmap.fitLine();
    where=s=>{const q=near(s);rmap.cur=toGeo(d,q.x,q.y);rmap.draw()}}
  const sl=$('#scr'),go=s=>{sl.value=s;read(d,s);where(s)},stop=()=>{cancelAnimationFrame(play);play=0;$('#ply').textContent='▶';$('#ply').setAttribute('aria-label','Play')};
  sl.oninput=()=>{stop();go(+sl.value)};
  $('#ply').onclick=()=>{if(play)return stop();let s=+sl.value>=T-1?0:+sl.value,t0=performance.now();$('#ply').textContent='❚❚';$('#ply').setAttribute('aria-label','Pause');const f=t=>{if(!sl.isConnected)return;s+=(t-t0)/1e3*T/40;t0=t;if(s>=T){go(T);return stop()}go(s);play=requestAnimationFrame(f)};play=requestAnimationFrame(f)};
  if(S.cur?.dive===d.id)go(S.cur.s);
}
function plot(d){
  const el=$('#plot');if(!el)return;const real=d.pt?.length,T=real?d.pt.at(-1):(d.mins||40)*60,M=d.max||10;
  const t=real?d.pt:[0,.08,.7,.84,.93,1].map(x=>x*T),p=real?d.pd:M<8?[0,M,M*.9,M*.6,M*.5,0]:[0,M,M*.8,5,5,0];let cur=null;
  const go=()=>{const W=el.clientWidth,H=270,L=40,R=14,B=28,top=8;if(!W)return;
    const step=M>40?10:M>16?5:M>6?2:1,X=s=>L+s/T*(W-L-R),Y=z=>top+z/(M*1.08)*(H-top-B),ms=T>4200?20:T>1500?10:5;
    let g='';for(let z=0;z<=M;z+=step)g+=`<path d="M${L} ${Y(z)}H${W-R}" stroke="#ffffff26"/><text x="${L-7}" y="${Y(z)+4}" text-anchor="end">${z}</text>`;
    for(let m=0;m*60<=T;m+=ms)g+=`<text x="${X(m*60)}" y="${H-8}" text-anchor="middle">${m}${m?'':' min'}</text>`;
    const line=t.map((x,i)=>(i?'L':'M')+X(x).toFixed(1)+' '+Y(p[i]).toFixed(1)).join('');
    el.firstElementChild.innerHTML=`<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#62d3cd"/><stop offset="1" stop-color="#0b5a78"/></linearGradient></defs><path d="${line}V${Y(0)}H${X(0)}z" fill="url(#w)" opacity=".75"/>${g}<path d="${line}" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round" ${real?'':'stroke-dasharray="6 5"'}/><path id="cur" stroke="#ff5470" stroke-width="2"/>`;
    $$('.dot',el).forEach(n=>n.remove());
    if(real){let last=-99;for(const m of pics(d.id)){const s=secsIn(d,m),z=depthAt(d,s);if(z==null)continue;let x=X(s),y=Y(z);if(x-last<14)y+=y<H/2?30:-30;last=x;const b=document.createElement('button');b.type='button';b.className='dot';b.dataset.do='photo';b.dataset.id=m.id;b.setAttribute('aria-label','Photo at '+z+' metres');b.style.cssText=`left:${x}px;top:${Math.max(24,Math.min(H-50,y))}px`;b.style.backgroundImage=`url("${blob(m.thumb||m.img)}")`;el.append(b)}}
    if(cur!=null)mark();
    function mark(){$('#cur',el).setAttribute('d',`M${X(cur)} ${Y(0)}V${H-B}`)}
    el.onpointerdown=el.onpointermove=e=>{if(e.target.closest('.dot')||e.type==='pointermove'&&e.pointerType!=='mouse'&&!e.buttons)return;cur=Math.max(0,Math.min(T,(e.clientX-el.getBoundingClientRect().left-L)/(W-L-R)*T));mark();
      if(!real)return;read(d,cur)};
  };
  plot.ro?.disconnect();plot.ro=new ResizeObserver(go);plot.ro.observe(el);go();
}

/* ---- photos and video ---- */
async function addOne(id,f,bad,hours=0){            // one picture or video onto one dive; hours corrects the camera clock
  const d=D.dives.get(id),start=asUTC(d.date)-hours*36e5,dur=(d.mins||60)*60,near=s=>s>-900&&s<dur+900;
  const m={id:uid(),dive:id,by:S.me,at:Date.now(),name:f.name.slice(0,120),size:f.size,t:null,cap:''};
  const up=async b=>S.demo?URL.createObjectURL(b):(await S.assets.upload(b)).id;let gps=null;
  if(kindOf(f)==='video'){
    m.kind='video';const v=await stills(f);m.w=v.w;m.h=v.h;
    const c=await videoTime(f);if(c){const o=clip(c,d.off).map(x=>(x-start)/1e3).find(near);if(o!=null)m.t=Math.round(o)}
    m.frames=[];for(const b of v.frames)m.frames.push(await up(b));m.img=m.frames[1];m.thumb=await up(v.thumb);
    if(f.size<=32*2**20){try{m.video=await up(f)}catch(e){bad.push(f.name+': '+(e.message||'the video was not accepted')+' Stills were kept.')}}else bad.push(f.name+' is over 32 MB, so only stills were kept.');
  }else{
    m.kind='photo';const x=exif(await f.slice(0,6e5).arrayBuffer()),s=await shrink(f);m.w=s.w;m.h=s.h;
    if(x.local){m.taken=x.local;const o=(asUTC(x.local)-start)/1e3;if(Math.abs(o)<864e2&&!d.notime)m.t=Math.round(o)}
    if(x.lat!=null)gps=x;m.img=await up(s.full);m.thumb=await up(s.thumb);
  }
  if(!await put('media',m))throw{message:'could not be saved.',stop:1};
  if(gps&&(d.lat==null||d.pin)&&mine(d)){const o={...D.dives.get(id),lat:gps.lat,lon:gps.lon};delete o.pin;await put('dives',o)}
}
const clip=(c,off)=>[c+(off??-new Date(c).getTimezoneOffset())*6e4,c];      // video clocks may be UTC or local time
async function addFiles(id,files){
  const say=t=>{const e=$('#up');if(e)e.textContent=t};let n=0;const bad=[];
  for(const f of files){say(`Adding ${n+1} of ${files.length}…`);try{await addOne(id,f,bad);n++}catch(e){bad.push(f.name+': '+(e.message||'could not be added.'));if(e.stop)break}}
  if(route()==='dive-'+id)render(true);say(bad.join(' '));if(n)toast(n+(n>1?' files added':' file added'));
}
function photo(id){
  const m=D.media.get(id);if(!m)return;const d=D.dives.get(m.dive),t=secsIn(d,m),z=depthAt(d,t),all=pics(m.dive),i=all.findIndex(x=>x.id===id),w=canWrite(),sp=vals(D.sightings).filter(s=>s.media===id);S.open=id;
  const cur=S.cur?.dive===d.id?S.cur.s:null;
  openSheet(`${i+1} of ${all.length}`,`<div class="big">${m.video?`<video src="${esc(blob(m.video))}" poster="${esc(blob(m.img))}" controls playsinline></video>`:`<img src="${esc(blob(m.img))}" alt="${esc(m.cap||sp[0]?.common||'Dive photo')}">`}</div>
  <div class="page"><div class="row"><button class="btn alt" type="button" data-do="photo" data-id="${esc(all[i-1]?.id)}" ${i?'':'disabled'}>Previous</button><button class="btn alt" type="button" data-do="photo" data-id="${esc(all[i+1]?.id)}" ${all[i+1]?'':'disabled'}>Next</button></div>
  <h2>${z!=null?`${z} m, ${clock(t)} into the dive`:esc(title(d))}</h2>
  ${sp.length?`<div class="seen">${sp.map(s=>row(s,w)).join('')}</div>`:''}
  ${w?`<p><button class="btn hot" type="button" data-do="addsp">Log a species</button></p>`:''}
  ${w&&mine(m)?`<label>Caption<input id="cap" maxlength="300" value="${esc(m.cap)}"></label><div class="row"><button class="btn alt" type="button" data-do="hero">Use as cover</button>${d.pt?.length&&cur!=null?`<button class="btn alt" type="button" data-do="pinhere">Place at ${clock(cur)}</button>`:''}<button class="btn bare" type="button" data-do="delpic">Delete</button></div>`:m.cap?`<p>${esc(m.cap)}</p>`:''}</div>`);
  const c=$('#cap');if(c)c.onchange=()=>put('media',{...D.media.get(id),cap:c.value.trim()});
}
function spForm(o,media,dive){                 // new sighting, or editing one; no name means Unknown
  const known=life(vals(D.sightings)),e=o||{};
  openSheet(o?'Edit sighting':'Log a species',`<div id="lk" class="page" hidden></div><form class="page" id="spf"><p><button class="btn" type="button" id="lkb">Look it up with photos</button></p><div id="rfp"></div><label>Name<input id="spc" list="spl" maxlength="120" autocomplete="off" value="${esc(e.common)}" placeholder="Leave empty if you don’t know yet"></label><datalist id="spl">${known.map(k=>`<option value="${esc(k.common)}">`).join('')}</datalist><label>Scientific name<input id="sps" maxlength="120" autocomplete="off" value="${esc(e.sci)}"></label><label>Group<select id="spg">${GROUPS.map(g=>`<option ${g===e.group?'selected':''}>${esc(g)}</option>`).join('')}</select></label><label>Note<textarea id="spn" maxlength="600" placeholder="Size, colour, behaviour, where it was">${esc(e.note)}</textarea></label><div class="row"><button class="btn hot">${o?'Save':'Add to this dive'}</button>${o?'<button class="btn bare" type="button" data-do="unsee" data-id="'+esc(o.id)+'">Delete</button>':''}</div><p class="small soft">Look names up: <a href="https://www.marinespecies.org/aphia.php?p=search" target="_blank" rel="noopener">WoRMS</a>, <a href="https://www.inaturalist.org/taxa" target="_blank" rel="noopener">iNaturalist</a></p></form>`);
  let ref=Lookup.ok(e.ref?.url)?e.ref:null;const show=()=>{$('#rfp').innerHTML=ref?`<div class="lk"><img class="rim" src="${esc(ref.url)}" alt="Reference photo"><div class="grow">${credit(ref)}<button class="btn bare small" type="button" id="rfx">Remove photo</button></div></div>`:'';const x=$('#rfx');if(x)x.onclick=()=>{ref=null;show()}};show();
  $('#lkb').onclick=()=>finder($('#sps').value||$('#spc').value,D.dives.get(dive),t=>{$('#spc').value=t.common||t.sci;$('#sps').value=t.sci;$('#spg').value=t.group;ref=t.ref;show()});
  $('#spc').onchange=()=>{const k=known.find(k=>k.common===$('#spc').value);if(k){if(!$('#sps').value)$('#sps').value=k.sci;$('#spg').value=k.group}};
  $('#spf').onsubmit=async ev=>{ev.preventDefault();const v={common:$('#spc').value.trim(),sci:$('#sps').value.trim(),group:$('#spg').value,note:$('#spn').value.trim(),ref},d=D.dives.get(dive),m=D.media.get(media);
    if(await put('sightings',o?{...D.sightings.get(o.id),...v}:{id:uid(),dive,media:media||null,...v,by:S.me,at:Date.now(),depth:m?depthAt(d,secsIn(d,m)):null}))closeSheet()};
}
/* ---- species finder: search by name, or browse what has been recorded near the dive ---- */
const WHY={offline:'This needs internet. You can type the name, or leave it empty and look it up later.',busy:'iNaturalist is busy. Wait a minute and try again.'};
function finder(q,d,done){
  const box=$('#lk'),form=$('#spf');
  if(!window.Store){toast('The species lookup works in your own hosted version, not here in Claude.',6000);return}
  const at=d&&pins()(d);let run=0,tm;form.hidden=true;box.hidden=false;
  const back=()=>{box.hidden=true;box.innerHTML='';form.hidden=false;sheet.scrollTop=0};
  const list=(l,empty)=>l.length?`<div class="life">${l.map((t,i)=>`<button type="button" data-i="${i}"><div class="pic" ${t.pic?bg(t.pic.small.replace('/square.','/small.')):''}>${t.pic?'':'No open photo'}</div><b>${esc(t.common||t.sci)}</b><span class="small soft"><i>${esc(t.sci)}</i>${t.n?`<br>${t.n} ${t.n===1?'record':'records'} nearby`:t.rank&&t.rank!=='species'?'<br>'+esc(t.rank):''}</span></button>`).join('')}</div>`:`<p class="soft">${empty}</p>`;
  const fill=async(ask,empty)=>{const me=++run,r=$('#lkr');r.innerHTML='<p class="soft">Looking…</p>';try{const l=await ask();if(me!==run||!r.isConnected)return;r.innerHTML=list(l,empty);$$('[data-i]',r).forEach(b=>b.onclick=()=>one(l[+b.dataset.i]))}catch(e){if(me===run&&r.isConnected)r.innerHTML=`<p>${WHY[e.code]||'The lookup did not work. Try again later.'}</p>`}};
  const start=()=>{box.innerHTML=`<div class="row"><button class="btn alt" type="button" id="lkx">Back</button><h2 class="grow">Find a species</h2></div><label>Search by name<input id="lkq" type="search" autocomplete="off" value="${esc(q||'')}" placeholder="Common or scientific name"></label>${at?`<div><p style="margin-bottom:8px"><b>Or browse what others have recorded near ${esc(areaOf(d)||'this dive')}</b></p><div class="chips">${Lookup.groups.map(g=>`<button type="button" data-g="${esc(g)}" aria-pressed="false">${esc(g)}</button>`).join('')}</div></div>`:''}<div id="lkr"></div><p class="small soft">Names and photos from iNaturalist. A reference photo shows one animal: colour and shape can vary.</p>`;
    $('#lkx').onclick=back;const i=$('#lkq'),go=()=>{const v=i.value.trim();if(v.length>2)fill(()=>Lookup.search(v),'Nothing found. Try part of the name, or the scientific name.')};
    i.oninput=()=>{q=i.value;clearTimeout(tm);tm=setTimeout(go,600)};if(i.value)go();else i.focus();
    $$('[data-g]',box).forEach(b=>b.onclick=()=>{$$('[data-g]',box).forEach(x=>x.setAttribute('aria-pressed',x===b));i.value=q='';fill(()=>Lookup.near(b.dataset.g,at.lat,at.lon),'Nothing recorded within 100 km yet. Try searching by name.')})};
  const one=async t=>{run++;const keep=sheet.scrollTop,old=[...box.childNodes];let sel=t.pic;sheet.scrollTop=0;
    const draw=(P,wait)=>{box.innerHTML=`<div class="row"><button class="btn alt" type="button" id="lkx">Back to list</button></div><div>${sel?`<img class="rbig" src="${esc(sel.url)}" alt="${esc(t.common||t.sci)}"><p class="small soft">${esc(sel.by)}</p>`:'<p class="soft">No openly licensed photo for this one.</p>'}</div><div><h2>${esc(t.common||t.sci)}</h2><p class="soft"><i>${esc(t.sci)}</i>, ${esc(t.group)}</p></div>${P.length>1?`<div class="film">${P.map((p,i)=>`<button type="button" data-p="${i}" aria-label="Photo ${i+1}" aria-pressed="${p.url===sel?.url}" ${bg(p.small)}></button>`).join('')}</div>`:wait?'<p class="soft">Loading more photos…</p>':''}<div class="row"><button class="btn hot" type="button" id="lku">Use this</button><a href="https://www.inaturalist.org/taxa/${t.id}" target="_blank" rel="noopener">Read more on iNaturalist</a></div>`;
      $('#lkx').onclick=()=>{box.replaceChildren(...old);sheet.scrollTop=keep};$('#lku').onclick=()=>{done({...t,ref:sel?{url:sel.url,by:sel.by,id:t.id,sci:t.sci}:null});back()};$$('[data-p]',box).forEach(b=>b.onclick=()=>{sel=P[+b.dataset.p];draw(P)})};
    draw(t.pic?[t.pic]:[],true);const mark=$('#lku');try{const P=await Lookup.photos(t.id);if(mark.isConnected){sel??=P[0]||null;draw(P)}}catch{if(mark.isConnected)draw(t.pic?[t.pic]:[])}};
  start();sheet.scrollTop=0;
}
async function refAll(b){                            // only exact, unambiguous names are matched; the rest are left for the diver
  const l=life(vals(D.sightings)).filter(e=>!e.pic),say=t=>{const e=$('#rf');if(e)e.textContent=t};b.disabled=true;let n=0,i=0;
  for(const e of l){if(route()!=='species')break;say(`Checking ${++i} of ${l.length}…`);const want=(e.sci||e.common).trim().toLowerCase();
    try{const m=(await Lookup.search(want)).filter(t=>t.pic&&(e.sci?t.sci:t.common).toLowerCase()===want&&/species/.test(t.rank));if(m.length===1){const s=D.sightings.get(e.all[0].id);if(s&&await put('sightings',{...s,ref:{url:m[0].pic.url,by:m[0].pic.by,id:m[0].id,sci:m[0].sci}}))n++}}
    catch(x){if(x.code){toast(WHY[x.code]||'The lookup stopped. Try again later.',6000);break}}}
  toast(`${n} of ${l.length} found.${n<l.length?' Open the others to choose one yourself.':''}`,7000);if(route()==='species')render(true);
}
function addSpecies(){const m=!sheet.hidden&&D.media.get(S.open);spForm(null,m?m.id:null,m?m.dive:route().slice(5))}

/* ---- share pictures, sized for stories and posts ---- */
const loadPic=async m=>{const id=m.img||m.thumb;let u=id,own=false;if(window.Store&&!/^(data|blob):/.test(id)){const b=await Store.blob(id);if(!b)return null;u=URL.createObjectURL(b);own=true}else u=blob(id);const i=new Image;try{i.src=u;await i.decode();return i}catch{return null}finally{if(own)setTimeout(()=>URL.revokeObjectURL(u),0)}};
/* A trip: two or more dives at one location with no gap over ten days. */
function trips(l){const o=[];for(const d of [...l].reverse()){const a=areaOf(d),t=o.at(-1);if(!a)continue;if(t&&t.a===a&&Date.parse(d.date.slice(0,10))-Date.parse(t.l.at(-1).date.slice(0,10))<=864e6)t.l.push(d);else o.push({a,l:[d]})}return o.filter(t=>t.l.length>1).reverse()}
function picSheet(){
  const r=route(),d=r.startsWith('dive-')?D.dives.get(r.slice(5)):null,all=dives(),T=trips(all),ys=[...new Set(all.map(x=>x.date.slice(0,4)))];
  const O={tall:true,area:true,sp:true,when:d?'':'all',pick:new Set(d?[heroOf(d)?.id].filter(Boolean):[]),fx:.5,fy:.5,auto:!d};let file=null,turn=0;const cache=new Map;
  const mon=x=>new Date(x+'T00:00').toLocaleDateString(undefined,{month:'long',year:'numeric'});
  const set=()=>d?[d]:O.when==='all'?all:O.when[0]==='t'?T[+O.when.slice(1)].l:all.filter(x=>x.date.startsWith(O.when));
  const photos=()=>set().flatMap(x=>pics(x.id).filter(m=>m.img||m.thumb));
  const best=()=>{const a=[...set()].sort((p,q)=>(q.rating||0)-(p.rating||0)).map(x=>heroOf(x)).filter(Boolean);return new Set(a.slice(0,4).map(m=>m.id))};
  if(!d)O.pick=best();
  openSheet('Share as a picture',`<div class="page"><div class="cardbox"><canvas id="cv" role="img" aria-label="Preview of the picture"></canvas></div><p class="small soft" id="cvn" style="text-align:center"></p>
  <div class="row" style="justify-content:center"><button class="btn hot" type="button" id="cgo" disabled>${navigator.canShare?'Share':'Save picture'}</button>${navigator.canShare&&S.dl?'<button class="btn alt" type="button" id="csv2" disabled>Save</button>':''}</div>
  ${d?'':`<label>Dives<select id="cw"><option value="all">All dives</option>${ys.length>1||ys.length?`<optgroup label="Year">${ys.map(y=>`<option>${esc(y)}</option>`).join('')}</optgroup>`:''}${T.length?`<optgroup label="Trip">${T.map((t,i)=>`<option value="t${i}">${esc(t.a)}, ${esc(mon(t.l[0].date.slice(0,10)))}</option>`).join('')}</optgroup>`:''}</select></label>`}
  <div class="chips"><button type="button" data-z="1" aria-pressed="true">Story</button><button type="button" data-z="0" aria-pressed="false">Post</button></div>
  <div><label class="ck"><input type="checkbox" id="ca" checked> Show ${d?'site and location':'locations'}</label><label class="ck"><input type="checkbox" id="cs" checked> Show species</label></div>
  <section id="cps"></section></div>`);
  const cv=$('#cv');
  const strip=()=>{const l=photos().slice(0,60);$('#cps').innerHTML=l.length?`<h2>Photos</h2><p class="small soft" style="margin-block:4px 10px">${d?'Tap one to use it. Tap it again for none.':'Choose up to four, or none to show your dive profiles instead.'}</p><div class="film">${l.map(m=>`<button type="button" data-m="${esc(m.id)}" aria-pressed="${O.pick.has(m.id)}" aria-label="Use this photo" ${bg(m.thumb||m.img)}></button>`).join('')}</div>`:'<p class="soft small">Add photos to your dives to use one as the background.</p>';
    $$('[data-m]',sheet).forEach(b=>b.onclick=()=>{const i=b.dataset.m;if(O.pick.has(i))O.pick.delete(i);else{if(d)O.pick.clear();else if(O.pick.size>3){toast('Four photos at most. Tap one to remove it.');return}O.pick.add(i)}O.fx=O.fy=.5;$$('[data-m]',sheet).forEach(x=>x.setAttribute('aria-pressed',O.pick.has(x.dataset.m)));draw()})};
  async function draw(){
    const me=++turn;file=null;for(const q of['#cgo','#csv2'])if($(q))$(q).disabled=true;
    await Promise.all(['700 80px "Familjen Grotesk"','500 30px Figtree','600 30px Figtree'].map(f=>document.fonts.load(f).catch(()=>{})));
    const P=[];for(const i of O.pick){if(!cache.has(i))cache.set(i,await loadPic(D.media.get(i)).catch(()=>null));const x=cache.get(i);if(x)P.push(x)}
    if(me!==turn||!cv.isConnected)return;
    const l=set(),k=look(),css=getComputedStyle(document.documentElement),ok=(c,f)=>/^#[0-9a-f]{6}$/i.test(c||'')?c:f,ids=new Set(l.map(x=>x.id)),sp=life(vals(D.sightings).filter(s=>ids.has(s.dive)));
    const c={w:1080,h:O.tall?1920:1350,pics:P,fx:O.fx,fy:O.fy,sea:ok(k.sea,'#0b6b75'),coral:ok(k.coral,'#ff5470'),name:k.name||'Dive log'};
    const names=sp.map(e=>e.common||e.sci);
    if(d){Object.assign(c,{kind:'dive',dive:d,title:O.area?title(d):day(d.date),sub:O.area?[where(d),day(d.date)].filter(Boolean).join(' · '):'',figs:[[`${d.max??'–'} m`,'max depth'],d.mins&&[`${d.mins} min`,'dive time'],d.temp!=null&&d.temp!==''&&[`${Math.round(d.temp)}°C`,'water']].filter(Boolean),seen:O.sp&&names.length?'Seen: '+names.slice(0,3).join(', ')+(names.length>3?` and ${names.length-3} more`:''):''});if(c.title==='Site not named'){c.title=day(d.date);c.sub=''}}
    else{const min=l.reduce((a,x)=>a+(x.mins||0),0),h=min/60,ar=new Set(l.map(areaOf).filter(Boolean)),co=new Set(l.map(x=>x.country).filter(Boolean)),trip=O.when[0]==='t'?T[+O.when.slice(1)]:null;
      const f=[[h<10?(Math.round(h*10)/10)+'':Math.round(h)+'','hours under'],[Math.max(0,...l.map(x=>x.max||0))+' m','deepest']];if(O.sp&&sp.length)f.push([sp.length+'','species']);if(!trip&&O.area&&ar.size)f.push([ar.size+'',ar.size>1?'locations':'location']);if(!trip&&O.area&&co.size>1)f.push([co.size+'','countries']);const ph=photos().length;if(ph&&f.length%3)f.push([ph+'',ph>1?'photos':'photo']);
      Object.assign(c,{kind:'log',dives:[...l].reverse(),count:l.length,label:trip?(O.area?`${trip.a}, ${mon(trip.l[0].date.slice(0,10))}`:mon(trip.l[0].date.slice(0,10))):O.when==='all'?'My dives so far':O.when+' under water',figs:f.slice(0,6),seen:''})}
    drawCard(cv,c);$('#cvn').textContent=d&&P.length?'Drag the picture to move the photo.':'';
    cv.toBlob(b=>{if(me!==turn||!b)return;file=new File([b],`dive-${d?d.date.slice(0,10):O.when==='all'?'log':O.when[0]==='t'?'trip':O.when}-${O.tall?'story':'post'}.jpg`,{type:'image/jpeg'});for(const q of['#cgo','#csv2'])if($(q))$(q).disabled=false},'image/jpeg',.92);
  }
  const save=async()=>{try{await S.dl.save({filename:file.name,data:file})}catch{toast('The picture was not saved.')}};
  $('#cgo').onclick=async()=>{if(!file)return;if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError'&&S.dl)save()}}else if(S.dl)save();else toast('Press and hold the picture to save it.')};if($('#csv2'))$('#csv2').onclick=()=>file&&save();
  $$('[data-z]',sheet).forEach(b=>b.onclick=()=>{O.tall=b.dataset.z==='1';$$('[data-z]',sheet).forEach(x=>x.setAttribute('aria-pressed',x===b));draw()});
  $('#ca').onchange=e=>{O.area=e.target.checked;draw()};$('#cs').onchange=e=>{O.sp=e.target.checked;draw()};
  const cw=$('#cw');if(cw)cw.onchange=()=>{O.when=cw.value;O.pick=best();strip();draw()};
  if(d){let a=null;cv.onpointerdown=e=>{if(O.pick.size){a=[e.clientX,e.clientY,O.fx,O.fy];cv.setPointerCapture(e.pointerId)}};cv.onpointermove=e=>{if(!a)return;const q=cv.getBoundingClientRect(),z=v=>Math.max(0,Math.min(1,v));O.fx=z(a[2]-(e.clientX-a[0])/q.width*1.4);O.fy=z(a[3]-(e.clientY-a[1])/q.height*1.4);if(!draw.q){draw.q=1;requestAnimationFrame(()=>{draw.q=0;draw()})}};cv.onpointerup=cv.onpointercancel=()=>a=null}
  strip();draw();
}

/* ---- share one dive: a separate, view-only copy ---- */
const safeImg=u=>typeof u==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u)?u:'';
function shareSheet(){
  const d=D.dives.get(route().slice(5)),st=window.Store?.state(),l=d.share?Store.link(d.share):'';
  if(!st){openSheet('Share a link','<div class="page"><p>Links to a single dive work in your own hosted version. Here, use the Share button around this app and choose view access. That shows your whole log, and people may need to sign in to Claude to see it.</p></div>');return}
  if(!st.canShare){openSheet('Share a link','<div class="page"><p>Sharing needs one more setup step: a Google API key in config.js. See “Share links” in the setup guide.</p></div>');return}
  const P=pics(d.id);
  openSheet('Share a link',`<div class="page"><p>${l?'This dive has a link. Anyone who has it can look, without signing in. They cannot change anything or see your other dives.':'This makes a view-only copy of this dive. Anyone with the link can open it without signing in. They cannot see your other dives.'}</p>
  ${l?`<label>Link<input id="lnk" readonly value="${esc(l)}"></label><div class="row">${navigator.share?'<button class="btn hot" type="button" data-do="sendl">Send link</button>':''}<button class="btn ${navigator.share?'alt':'hot'}" type="button" data-do="copyl">Copy link</button></div>`:''}
  <h2>${l?'Update what it shows':'What to include'}</h2><label class="ck"><input type="checkbox" id="s-pic" ${P.length?'checked':'disabled'}> Photos${P.length>30?', first 30':P.length?`, ${P.length}`:' (none yet)'}</label><label class="ck"><input type="checkbox" id="s-loc" checked> Exact location, map and route</label><label class="ck"><input type="checkbox" id="s-note"> My notes, buddy’s name and dive center</label>
  <p class="small soft">Videos are shared as still pictures. Later changes to your log don’t appear until you press Update.</p>
  <div class="row"><button class="btn ${l?'alt':'hot'}" type="button" data-do="mkl">${l?'Update link':'Create link'}</button>${l?'<button class="btn bare" type="button" data-do="rml">Stop sharing</button>':''}</div><p id="shm" role="status"></p></div>`);
}
async function makeLink(b){
  const d=D.dives.get(route().slice(5)),say=t=>{const e=$('#shm');if(e)e.textContent=t},on=i=>$(i).checked,loc=on('#s-loc'),note=on('#s-note'),withPics=on('#s-pic');
  if(!Store.state().signed){say('Sign in to Google first, then come back and share.');setTimeout(()=>Store.sync(true),900);return}
  b.disabled=true;
  try{
    const o={};for(const k of['date','off','site','area','country','max','avg','mins','temp','vis','cur','o2','barIn','barOut','rating','pt','pd','pc','pp','cam'])if(d[k]!=null)o[k]=d[k];
    if(loc)for(const k of['lat','lon','rt','rx','ry','xlat','xlon','xgap'])if(d[k]!=null)o[k]=d[k];
    if(note){o.notes=d.notes;o.buddy=d.buddy;if(d.center)o.center=d.center}
    const M=[],ix={},P=withPics?pics(d.id).slice(0,30):[];const h=heroOf(d);
    for(const m of P){say(`Preparing photo ${M.length+1} of ${P.length}…`);const u=await Store.blob(m.img).catch(()=>null);if(!u)continue;ix[m.id]=M.length;M.push({img:await toData(u,1400),t:m.t,fix:m.fix,cap:m.cap,hero:m.id===h?.id})}
    const Z=seen(d.id).map(s=>({common:s.common,sci:s.sci,group:s.group,depth:s.depth,note:note?s.note:'',m:ix[s.media]}));
    say('Creating the link…');
    const id=await Store.share(new Blob([JSON.stringify({app:'dive-log-view',version:1,dive:o,media:M,seen:Z})],{type:'application/json'}),d.share,`${siteOf(d)||areaOf(d)||'Dive'} ${d.date.slice(0,10)}`);
    if(!await put('dives',{...D.dives.get(d.id),share:id}))return;shareSheet();toast(d.share?'Link updated':'Link ready');
  }catch(e){b.disabled=false;say({signin:'Google needs you to sign in again.',offline:'You need internet to share.'}[e.code]||'The link could not be made. Try again later.')}
}
/* A shared file is someone else's data: keep only known fields, of known kinds. */
function readShared(j){
  if(j?.app!=='dive-log-view'||!j.dive)throw Error('bad');
  const n=x=>typeof x==='number'&&Number.isFinite(x)?x:null,t=(x,l=300)=>typeof x==='string'?x.slice(0,l):'',a=x=>Array.isArray(x)?x.slice(0,2000).map(n):undefined,i=j.dive,d={id:'v',by:'v'};
  for(const k of['off','max','avg','mins','temp','vis','o2','barIn','barOut','rating','cam','lat','lon','xlat','xlon','xgap'])d[k]=n(i[k]);
  for(const k of['date','site','area','country','cur','buddy','center'])d[k]=t(i[k],120);d.notes=t(i.notes,8000);d.rating=Math.max(0,Math.min(5,Math.round(d.rating||0)));
  for(const k of['pt','pd','pc','pp','rt','rx','ry'])d[k]=a(i[k]);
  if(!d.pt||!d.pd||d.pt.length!==d.pd.length||d.pt.includes(null))d.pt=d.pd=undefined;
  if(!d.pt||!d.rt||!d.rx||!d.ry||d.lat==null||d.lon==null||d.rt.length!==d.rx.length||d.rt.length!==d.ry.length||[d.rt,d.rx,d.ry].some(x=>x.includes(null)))d.rt=undefined;
  D.dives.set('v',d);
  (Array.isArray(j.media)?j.media:[]).slice(0,40).forEach((m,k)=>{const img=safeImg(m?.img);if(!img)return;D.media.set('m'+k,{id:'m'+k,dive:'v',by:'v',at:k,kind:'photo',img,thumb:img,t:n(m.t),fix:!!m.fix,cap:t(m.cap)});if(m.hero)d.hero='m'+k});
  (Array.isArray(j.seen)?j.seen:[]).slice(0,200).forEach((s,k)=>D.sightings.set('s'+k,{id:'s'+k,dive:'v',by:'v',media:n(s?.m)!=null?'m'+s.m:null,common:t(s?.common),sci:t(s?.sci),group:GROUPS.includes(s?.group)?s.group:'Other',depth:n(s?.depth),note:t(s?.note,600)}));
}

/* ---- add a whole folder of older dives ---- */
const kindOf=f=>{const e=f.name.split('.').pop().toLowerCase();return f.name.startsWith('.')?'skip':/^(fit|json|uddf)$/.test(e)?'log':/^(csv|tsv)$/.test(e)?'csv':e==='zip'?'zip':/^(jpe?g|png|webp|heic|heif)$/.test(e)||/^image\/(jpeg|png|webp|hei[cf])$/.test(f.type)?'photo':/^(mp4|mov|m4v|webm)$/.test(e)||f.type.startsWith('video/')?'video':/^(cr[23]|nef|arw|raf|orf|rw2|dng|tiff?)$/.test(e)?'raw':'skip'};
const dirOf=f=>(f.path||f.webkitRelativePath||'').split('/').slice(0,-1);
const km=(a,b,c,d)=>Math.hypot((a-c)*110.6,(b-d)*111.3*Math.cos(a*Math.PI/180));
let batch=null;
/* Dives already in the log that this import would add something to. */
const gains=x=>{if(x.fresh||!D.dives.has(x.id))return false;const o=D.dives.get(x.id),had=seen(x.id).map(s=>(s.common||'').toLowerCase());return!!x.more&&Object.keys(x.more).some(k=>x.more[k]!==o[k])||(x.typed||[]).some(t=>!had.includes(t.toLowerCase()))};
/* A typed dive and a computer dive on one day whose numbers differ too much to join without asking. */
const maybe=x=>x.fresh?batch.dives.filter(y=>y!==x&&!x.r.start!==!y.r.start&&y.r.date?.slice(0,10)===x.r.date?.slice(0,10)&&!(y.r.start&&y.typed)&&(!x.r.start||!y.fresh)):[];
function joinTo(x,y){
  y.r=fuse(y.r,{...x.r,site:x.site.trim(),area:x.area.trim(),country:x.country.trim(),center:(x.center||'').trim()});y.typed=[...(y.typed||[]),...(x.typed||[])];
  if(y.fresh){for(const k of['site','area','country','center'])if(!y[k]?.trim())y[k]=x[k]}else y.more=y.r;
  batch.dives=batch.dives.filter(q=>q!==x);match(batch);const t=main.scrollTop;pgImport();main.scrollTop=t;toast('Joined into one dive. Nothing is saved yet.')}
function pgImport(){
  if(!batch){
    main.innerHTML=`<div class="page"><h1>Add older dives</h1><p>Put your dive computer files and photos in one folder. Subfolders are fine. The app matches each photo to a dive by the time it was taken, then shows you the result before saving anything.</p>
    <div class="drop" id="dz"><b>Choose the folder, or drop it here</b><span class="soft">Suunto JSON and FIT, Garmin FIT or zip, Atmos UDDF, a CSV list of dives, photos (JPEG, PNG, HEIC) and videos.</span><div class="row"><label class="btn hot">Choose folder<input id="fd" type="file" webkitdirectory multiple></label><label class="btn alt">Choose files<input id="fm2" type="file" multiple></label></div></div><p id="im" role="status"></p>
    <p class="small soft">A computer is the easiest place to do this, especially with many photos. If a dive has its own subfolder, its name is suggested as the dive site. Nothing in your folder is changed.</p>
    <section><h2>No dive computer file?</h2><p style="margin-block:6px 12px">List those dives in a spreadsheet, one per row, save it as CSV, and choose it here. Only the date is needed. Other column names and apps’ CSV files usually work too.</p>${S.dl?'<button class="btn alt" type="button" data-do="tpl">Get the CSV template</button>':''}</section></div>`;
    const go=fs=>sortFiles(fs);$('#fd').onchange=e=>go([...e.target.files]);$('#fm2').onchange=e=>go([...e.target.files]);
    const z=$('#dz');z.ondragover=e=>{e.preventDefault();z.classList.add('over')};z.ondragleave=()=>z.classList.remove('over');
    z.ondrop=async e=>{e.preventDefault();z.classList.remove('over');const en=[...e.dataTransfer.items].map(i=>i.webkitGetAsEntry?.()).filter(Boolean),out=[];
      const walk=async(n,p)=>{if(n.isFile){const f=await new Promise((y,x)=>n.file(y,x)).catch(()=>null);if(f){f.path=p+n.name;out.push(f)}}else{const r=n.createReader();for(;;){const l=await new Promise((y,x)=>r.readEntries(y,x)).catch(()=>[]);if(!l.length)break;for(const c of l)await walk(c,p+n.name+'/')}}};
      $('#im').textContent='Looking through the folder…';for(const n of en)await walk(n,'');go(out)};
    return}
  const B=batch,cnt=i=>B.pics.filter(p=>p.to===i).length,nw=B.dives.filter(x=>x.fresh),out=B.pics.filter(p=>!p.to&&!p.have),have=B.pics.filter(p=>p.have).length,gn=B.dives.filter(gains).length,add=B.pics.length-out.length-have;
  main.innerHTML=`<div class="page"><h1>${nw.length} new ${nw.length===1?'dive':'dives'}, ${add} ${add===1?'picture':'pictures'}</h1>
  <p class="soft">${[B.dives.length-nw.length&&`${B.dives.length-nw.length} already in your log.`,gn&&`${gn} of them will get missing details.`,have&&`${have} pictures already added.`].filter(Boolean).join(' ')} Nothing is saved until you press Add.</p>
  ${B.csv?.dmyAsk||B.csv?.ftAsk?`<div class="cand2"><p>Check how your list was read:</p>${B.csv.dmyAsk?`<label class="ck"><input type="checkbox" id="c-dmy" ${B.csv.dmy?'checked':''}> Dates are day first, as in 31/12/2025</label>`:''}${B.csv.ftAsk?`<label class="ck"><input type="checkbox" id="c-ft" ${B.csv.ft?'checked':''}> Depths are in feet</label>`:''}</div>`:''}
  ${B.hint?`<div class="cand2"><label class="ck"><input type="checkbox" id="hr" ${B.hours?'checked':''}> Correct the camera clock by ${B.hint.h>0?'+':'−'}${Math.abs(B.hint.h)} h. ${B.hint.n} unmatched pictures would then fit a dive.</label></div>`:''}
  ${nw.length>1?`<div class="cand2"><label>Same dive center for all of these?<input id="allc" list="bc" maxlength="120" autocomplete="off" placeholder="Fills the empty ones"></label></div>`:''}
  <div>${B.dives.filter(x=>x.fresh||cnt(x.id)||gains(x)).map(x=>`<div class="imp">${x.fresh?`<label class="ck"><input type="checkbox" data-use="${x.id}" ${x.use?'checked':''} aria-label="Add this dive"></label>`:''}<div class="grow"><b>${esc(day(x.r.date))}${x.r.notime?'':', '+esc(x.r.date.slice(11,16))}</b><span class="soft"> ${esc(facts(x.r))}${x.r.rt?.length?', with route':''}</span>${x.fresh?`<div class="grid trio"><label>Dive site<input data-k="site" data-x="${x.id}" list="bs" value="${esc(x.site)}" placeholder="Local name" maxlength="120" autocomplete="off"></label><label>Location<input data-k="area" data-x="${x.id}" list="ba" value="${esc(x.area)}" placeholder="Island, bay or region" maxlength="120" autocomplete="off"></label><label>Country<input data-k="country" data-x="${x.id}" value="${esc(x.country)}" maxlength="60" autocomplete="off"></label><label>Dive center<input data-k="center" data-x="${x.id}" list="bc" value="${esc(x.center||'')}" maxlength="120" autocomplete="off"></label></div>${x.why?`<span class="small soft">${esc(x.why)}</span>`:''}${maybe(x).length?`<label>Is this the same dive?<select data-join="${x.id}"><option value="">No, keep it separate</option>${maybe(x).map(y=>`<option value="${y.id}">Yes, same as ${esc([y.r.notime?'':y.r.date.slice(11,16),y.site||y.r.site,facts(y.r)].filter(Boolean).join(', '))}</option>`).join('')}</select></label>`:''}`:`<br>${esc(title(x.r))}`}<div class="small">${cnt(x.id)} ${cnt(x.id)===1?'picture':'pictures'}${x.typed&&x.r.start?', details added from your list':!x.fresh&&gains(x)?', missing details added':''}${x.typed?.length?`, ${x.typed.length} species`:''}</div></div></div>`).join('')||'<p>No new dives found in this folder.</p>'}</div>
  <datalist id="bs">${opts(sitesIn())}</datalist><datalist id="bc">${opts(centersIn())}</datalist><datalist id="ba">${opts([...areas().keys()].sort())}</datalist>
  ${out.length?`<details><summary>${out.length} ${out.length>1?'pictures do':'picture does'} not match a dive</summary><p class="small soft" style="margin-block:8px">These are left out. You can add them by hand from a dive’s page.</p><ul class="small">${out.slice(0,60).map(p=>`<li>${esc(p.f.name)}: ${p.local!=null?'taken '+esc(day(local(p.local)))+' '+esc(local(p.local).slice(11,16)):'no time in the file'}</li>`).join('')}${out.length>60?`<li>and ${out.length-60} more</li>`:''}</ul></details>`:''}
  ${B.bad.length||B.raw?`<details><summary>${B.bad.length+B.raw} files not used</summary><ul class="small">${B.raw?`<li>${B.raw} camera raw files. Export these as JPEG to add them.</li>`:''}${B.bad.slice(0,60).map(t=>`<li>${esc(t)}</li>`).join('')}</ul></details>`:''}
  <div class="row"><button class="btn hot" type="button" data-do="impgo" ${nw.length||add||gn?'':'disabled'}>Add to my log</button><button class="btn bare" type="button" data-do="impno">Start over</button></div><p id="im" role="status"></p></div>`;
  $$('[data-use]',main).forEach(e=>e.onchange=()=>{B.dives.find(x=>x.id===e.dataset.use).use=e.checked});
  const ac=$('#allc');if(ac)ac.onchange=()=>{const t=ac.value.trim();if(!t)return;let n=0;for(const x of nw)if(!x.center?.trim()){x.center=t;n++}$$('[data-k=center]',main).forEach(e=>e.value=B.dives.find(x=>x.id===e.dataset.x).center||'');toast(`Filled in for ${n} ${n===1?'dive':'dives'}`)};
  $$('[data-join]',main).forEach(e=>e.onchange=()=>{const f=i=>B.dives.find(x=>x.id===i);if(e.value)joinTo(f(e.dataset.join),f(e.value))});
  $$('[data-k]',main).forEach(e=>{const x=B.dives.find(x=>x.id===e.dataset.x);e.oninput=()=>{x[e.dataset.k]=e.value};if(e.dataset.k==='area')e.onchange=()=>{const a=areas().get(x.area);if(a?.country){x.country=a.country;$(`[data-k=country][data-x="${x.id}"]`,main).value=a.country}}});
  for(const[i,k]of[['#c-dmy','dmy'],['#c-ft','ft']]){const e=$(i);if(e)e.onchange=()=>sortFiles(B.files,{...B.opt,[k]:e.checked})}
  const h=$('#hr');if(h)h.onchange=()=>{B.hours=h.checked?B.hint.h:0;match(B);pgImport()};
}
function match(B){                                   // a picture belongs to the dive it was taken during, give or take 20 minutes
  const fit=(ms,h)=>{let best=null,q=1e9;for(const x of B.dives){if(x.r.notime){const k=local(ms+h*36e5).slice(0,10);if(!h&&x.r.date.slice(0,10)===k&&B.dives.filter(y=>y.r.date.slice(0,10)===k).length===1)return x.id;continue}const s=(ms+h*36e5-asUTC(x.r.date))/1e3,e=(x.r.mins||60)*60,far=s<0?-s:s>e?s-e:0;if(far<=1200&&far<q){q=far;best=x.id}}return best};
  for(const p of B.pics){if(p.have)continue;p.to=null;p.h=0;
    for(const c of p.times){const a=fit(c,0);if(a){p.to=a;break}}
    if(!p.to&&B.hours)for(const c of p.times){const a=fit(c,B.hours);if(a){p.to=a;p.h=B.hours;break}}
    if(!p.to&&!p.times.length&&p.dir){const own=B.dives.filter(x=>x.dir===p.dir);if(own.length===1)p.to=own[0].id}}
  if(!B.hours){const left=B.pics.filter(p=>!p.to&&!p.have&&p.times.length);B.hint=null;if(left.length>2){let b=null;for(let h=-14;h<=14;h++){if(!h)continue;const n=left.filter(p=>p.times.some(c=>fit(c,h))).length;if(n&&(!b||n>b.n||n===b.n&&Math.abs(h)<Math.abs(b.h)))b={h,n}}if(b&&b.n>2&&b.n>=left.length*.5)B.hint=b}}
}
async function sortFiles(files,opt={}){
  if(S.demo){toast('Close the sample first.');return}if(!canWrite()){toast('This log cannot be changed from here.');return}
  const say=t=>{const e=$('#im');if(e)e.textContent=t},B={dives:[],pics:[],bad:[],raw:0,hours:0,hint:null},by={log:[],csv:[],photo:[],video:[],raw:[],zip:[],skip:[]};files=await unpack(files);B.files=files;B.opt=opt;B.csv=null;
  for(const f of files)by[kindOf(f)].push(f);B.raw=by.raw.length;for(const f of by.zip)B.bad.push(f.name+': this zip file could not be opened.');
  let n=0;const rs=[];for(const f of by.log){say(`Reading dive file ${++n} of ${by.log.length}…`);try{for(const r of readDive(f.name,await f.arrayBuffer()))rs.push([fromFile(r),dirOf(f),r.off==null])}catch(e){B.bad.push(f.name+': '+e.message)}}
  rs.sort((a,b)=>a[2]-b[2]);
  for(const f of by.csv)try{const c=readCsv(await f.text(),opt);B.bad.push(...c.bad.map(t=>f.name+', '+t));B.csv={dmy:c.dmy,ft:c.ft,dmyAsk:c.dmyAsk||B.csv?.dmyAsk,ftAsk:c.ftAsk||B.csv?.ftAsk,n:(B.csv?.n||0)+c.rows.length};
    const a0=areas();for(const r of c.rows){if(!r.site&&r.area&&!a0.has(r.area)&&!c.rows.some(q=>q.site)){r.site=r.area;delete r.area}rs.push([r,dirOf(f)])}}catch(e){B.bad.push(f.name+': '+e.message)}
  for(const[r,dir]of rs){if(r.csv){const x=pair(r,B.dives.filter(x=>x.r.start&&!x.typed).map(x=>x.r)),y=x&&B.dives.find(q=>q.r===x);const sp=r.species,q={...r};for(const k of['csv','line','species'])delete q[k];if(y){y.r=fuse(y.r,q);y.typed=sp||[]}else B.dives.push({id:uid(),r:q,typed:sp||[],dir:null,name:'',fresh:true,use:true});continue}
    const x=B.dives.find(x=>Math.abs(x.r.start-r.start)<6e4);if(x)x.r=x.r.rt?.length||!r.rt?.length?fuse(x.r,r):fuse(r,x.r);else B.dives.push({id:uid(),r,dir:dir.join('/'),name:dir.length>1?dir.at(-1):'',fresh:true,use:true})}
  const perDir=k=>B.dives.filter(x=>x.dir===k).length;
  for(const x of B.dives){const mineL=dives(1).filter(d=>d.by===S.me&&!B.dives.some(q=>q!==x&&q.id===d.id)),o=x.r.start&&same(x.r.start)||pair(x.r,mineL);if(o){x.fresh=false;x.id=o.id;x.more=fuse(o,x.r);x.r=x.more;continue}
    const r=x.r,a=spot(r),lk=r.area&&areas().get(r.area);x.site=r.site||'';x.center=r.center||'';x.why='';x.area=r.area||a.area;x.country=r.country||lk?.country||a.country;
    if(!x.site&&x.name&&perDir(x.dir)===1&&!/^[\d\s._-]*$/.test(x.name)){const n=x.name.replace(/^[\d\s._-]+/,'').replace(/_/g,' ').slice(0,120);if(n!==x.area){x.site=n;x.why='Site taken from the folder name'}}
    if(r.lat==null&&(x.area||x.site)&&areas().get(x.area)?.lat==null)x.why=(x.why?x.why+'. ':'')+'Not on the map yet. Open one dive at this location later and tap the map, and the rest will follow.'}
  for(const d of dives(1))if(!B.dives.some(x=>x.id===d.id))B.dives.push({id:d.id,r:d,fresh:false,dir:null});   // photos may belong to dives logged earlier
  n=0;const all=[...by.photo,...by.video];
  for(const f of all){if(n++%10===0)say(`Checking picture ${n} of ${all.length}…`);let times=[];
    try{if(kindOf(f)==='video'){const c=await videoTime(f);if(c)times=clip(c,null)}else{const x=exif(await f.slice(0,6e5).arrayBuffer());if(x.local)times=[asUTC(x.local)]}}catch{}
    const have=vals(D.media).some(m=>m.name===f.name.slice(0,120)&&(m.size==null||m.size===f.size));
    B.pics.push({f,times,local:times[0]??null,dir:dirOf(f).join('/'),have,to:null,h:0})}
  B.dives.sort((a,b)=>a.r.date<b.r.date?-1:1);match(B);batch=B;if(route()==='import'){pgImport();main.scrollTop=0}
}
async function runImport(b){
  const B=batch,say=t=>{const e=$('#im');if(e)e.textContent=t},bad=[];b.disabled=true;$$('input',main).forEach(i=>i.disabled=true);B.run=1;
  const use=B.dives.filter(x=>x.fresh&&x.use),up=B.dives.filter(gains).length;let n=0,k=0;
  for(const x of B.dives)if(x.more&&!x.fresh){const o=D.dives.get(x.id);if(Object.keys(x.more).some(q=>x.more[q]!==o[q]))await put('dives',x.more)}
  for(const x of use){say(`Adding dive ${n+1} of ${use.length}…`);if(!await put('dives',{id:x.id,by:S.me,at:Date.now(),rating:0,notes:'',...x.r,site:x.site.trim(),area:x.area.trim(),country:x.country.trim(),center:(x.center||'').trim(),...(x.r.lat==null&&areas().get(x.area.trim())?.lat!=null?{lat:areas().get(x.area.trim()).lat,lon:areas().get(x.area.trim()).lon,pin:'area'}:{})})){b.disabled=false;return}n++}
  for(const x of B.dives)if(x.typed?.length&&D.dives.has(x.id))for(const t of x.typed){if(seen(x.id).some(s=>s.common.toLowerCase()===t.toLowerCase()))continue;const k=life(vals(D.sightings)).find(e=>e.common.toLowerCase()===t.toLowerCase());if(!await put('sightings',{id:uid(),dive:x.id,media:null,common:k?k.common:t,sci:k?.sci||'',group:k?.group||'Other',note:'',by:S.me,at:Date.now(),depth:null}))break}
  const ps=S.assets?B.pics.filter(p=>p.to&&!p.have&&D.dives.has(p.to)):[];
  for(const p of ps){say(`Adding picture ${k+1} of ${ps.length}. Keep this page open.`);try{await addOne(p.to,p.f,bad,p.h);k++}catch(e){bad.push(p.f.name+': '+(e.message||'could not be added.'));if(e.stop)break}}
  batch=null;toast(`${n} ${n===1?'dive':'dives'} and ${k} ${k===1?'picture':'pictures'} added${up?`, ${up} updated`:''}`,7000);
  if(route()!=='import')return;if(bad.length){main.innerHTML=`<div class="page"><h1>Added, with a few gaps</h1><p>${n} dives and ${k} pictures were added.</p><ul class="small">${bad.slice(0,100).map(t=>`<li>${esc(t)}</li>`).join('')}</ul><p class="soft">You can choose the same folder again. Anything already added is skipped.</p><p><a class="btn" href="#dives">See dives</a></p></div>`}else location.hash='dives';
}

/* ---- logging ---- */
const FIELDS=['date','site','area','country','max','avg','mins','temp','vis','cur','o2','barIn','barOut','center','buddy','notes'],NUM=new Set(['max','avg','mins','temp','vis','o2','barIn','barOut']);
const fromFile=r=>{const off=r.off??-new Date(r.start).getTimezoneOffset();return{date:local(r.start+off*6e4),off,start:r.start,max:r.max,avg:r.avg,mins:Math.round(r.secs/60),temp:r.temp,o2:r.o2,barIn:r.barIn,barOut:r.barOut,lat:r.lat,lon:r.lon,pt:r.pt,pd:r.pd,pc:r.pc,pp:r.pp,rt:r.rt,rx:r.rx,ry:r.ry,xlat:r.xlat,xlon:r.xlon,xgap:r.xgap,...Object.fromEntries(['site','area','country','buddy','notes','rating'].filter(k=>r[k]).map(k=>[k,r[k]]))}};
const LINES=['pt','pd','pc','pp','rt','rx','ry','xlat','xlon','xgap'],blank=x=>x==null||x==='';
/* Two files of one dive (JSON and FIT) become one: the one with the route leads, the other fills its gaps. */
const fuse=(a,b)=>{const o={...a};if(!a.start&&b.start){for(const k of['date','off','start','max','avg','mins',...LINES])if(!blank(b[k]))o[k]=b[k];delete o.notime;if(blank(o.area)&&b.lat!=null){const p=spot(b);o.area=p.area;if(blank(o.country))o.country=p.country}}if(!o.rating&&b.rating)o.rating=b.rating;if(b.rt?.length&&!a.rt?.length)for(const k of[...LINES,'max','avg','mins'])if(!blank(b[k]))o[k]=b[k];if(o.pin&&b.lat!=null){o.lat=b.lat;o.lon=b.lon;delete o.pin}for(const k in b)if(blank(o[k])&&!blank(b[k]))o[k]=b[k];if(o.start)delete o.notime;return o};
/* A typed entry has no exact start time, so it is matched to a dive on the same day with close to the same depth and length. */
const alike=(a,b)=>{if(a.start&&b.start||a.date?.slice(0,10)!==b.date?.slice(0,10)||!a.max||!b.max)return 99;if(!a.start&&!b.start&&(a.date!==b.date||(a.site||'')!==(b.site||'')))return 99;const z=Math.abs(a.max-b.max),t=a.mins&&b.mins?Math.abs(a.mins-b.mins):4;return z<=1.6&&t<=12?z*3+t/3:99};
const pair=(r,l)=>{const q=l.map(d=>[alike(r,d),d]).sort((a,b)=>a[0]-b[0])[0];return q&&q[0]<99?q[1]:null};
const same=s=>vals(D.dives).find(d=>d.by===S.me&&d.start&&Math.abs(d.start-s)<6e4);
const spot=r=>{const n=r.lat!=null&&nearArea(r.lat,r.lon);return n?{area:n.n,country:n.country||''}:{area:'',country:''}};
let draft=null;
function pgLog(d){
  const ed=!!d;if(ed){if(draft?.id!==d.id)draft=plain(d)}else if(!draft||D.dives.has(draft.id))draft={id:uid(),date:'',rating:0};
  const v=draft,inp=(k,l,a='')=>`<label>${l}<input id="f-${k}" ${NUM.has(k)?'type="number" inputmode="decimal" step="any"':''} value="${esc(v[k])}" ${a}></label>`,sel=(k,l,o)=>`<label>${l}<select id="f-${k}">${o.map(([a,b])=>`<option value="${esc(a)}" ${String(v[k]??'')===String(a)?'selected':''}>${esc(b)}</option>`).join('')}</select></label>`;
  const look=areas();if(!v.area&&isPlace(v.site)){v.area=v.site;v.site=''}
  const guess=()=>{if(v.area||v.lat==null||v.pin)return;const n=nearArea(v.lat,v.lon);if(n){v.area=n.n;if(!v.country)v.country=n.country}};guess();
  main.innerHTML=`<form class="page" id="lf" novalidate><h1>${ed?'Edit dive':'Log a dive'}</h1>
  <label class="drop"><b>${v.pt?.length?'Dive computer file read: '+esc(v.max)+' m, '+esc(v.mins)+' min':'Start with your dive computer file'}</b><span class="soft">${ed?'Choose a file to add or replace the profile.':'In the Suunto app, open the dive and export the JSON file, which holds the route and tank pressure. The FIT file adds your oxygen mix. Choose both, for as many dives as you like. Garmin files (FIT, or the zip from Garmin Connect) and Atmos files (UDDF) work too.'}</span><span class="btn">Choose file${ed?'':'s'}</span><input id="ff" type="file" ${ed?'':'multiple'}></label><p id="fm" role="status"></p>${ed?'':'<p><a class="btn alt" href="#import">Add older dives: folder or CSV</a></p>'}
  <fieldset><legend>Where and when</legend><div class="grid"><label>Dive site<input id="f-site" list="sites" autocomplete="off" maxlength="120" value="${esc(v.site)}" placeholder="Local name"></label><label>Location<input id="f-area" list="areas" autocomplete="off" maxlength="120" value="${esc(v.area)}" placeholder="Island, bay or region"></label>${inp('country','Country','maxlength="60"')}<label>Dive center<input id="f-center" list="centers" autocomplete="off" maxlength="120" value="${esc(v.center)}" placeholder="Who you dived with"></label><label>Date and time in<input id="f-date" type="datetime-local" value="${esc((v.date||'').slice(0,16))}"></label></div><datalist id="sites">${opts(sitesIn(v.area))}</datalist><datalist id="centers">${opts(centersIn(v.area))}</datalist><datalist id="areas">${opts([...look.keys()].sort())}</datalist><div><div class="map pick" id="pick"></div><p class="small soft" id="pos" style="margin-top:6px"></p></div></fieldset>
  <fieldset><legend>The dive</legend><div class="grid">${inp('max','Max depth, m')}${inp('mins','Dive time, min')}${inp('temp','Lowest temp, °C')}${inp('o2','Oxygen, %','placeholder="21"')}${inp('barIn','Start, bar')}${inp('barOut','End, bar')}${sel('vis','Visibility',[['','Not noted'],...[1,2,3,4].map(i=>[i,VIS[i]])])}${sel('cur','Current',[['','Not noted'],...CUR.map(c=>[c,c])])}</div></fieldset>
  <fieldset><legend>The memory</legend><label>Buddy<input id="f-buddy" maxlength="120" value="${esc(v.buddy)}"></label><label>Notes<textarea id="f-notes" maxlength="8000">${esc(v.notes)}</textarea></label><div><b class="small">Rating</b><br><span class="slugs" id="rt5"></span></div></fieldset>
  <div class="row"><button class="btn hot" id="save">${ed?'Save changes':'Save dive'}</button><button class="btn bare" type="button" data-do="cancel">${ed?'Cancel':'Clear'}</button></div></form>`;
  const stars=()=>{$('#rt5').innerHTML=[1,2,3,4,5].map(i=>`<button type="button" aria-label="${i} out of 5" aria-pressed="${i===v.rating}">${slug(i<=v.rating)}</button>`).join('');[...$('#rt5').children].forEach((b,i)=>b.onclick=()=>{v.rating=v.rating===i+1?0:i+1;stars()})};stars();
  const pos=()=>{const has=v.lat!=null;picker.setPins(has?[{id:'p',lat:v.lat,lon:v.lon,name:v.site}]:[]);$('#pos').textContent=has?`${(+v.lat).toFixed(4)}, ${(+v.lon).toFixed(4)}. ${v.pin?'This is the middle of the location. Tap the map to mark the exact site.':'Tap the map to move the pin.'}`:'Tap the map to drop a pin, or pick a known location above.'};
  picker?.destroy();picker=new DiveMap($('#pick'),{places:PLACES,onTap:(a,b)=>{v.lat=a;v.lon=b;delete v.pin;if(!v.area){guess();$('#f-area').value=v.area||'';$('#f-country').value=v.country||''}pos()}});if(v.lat!=null)picker.fit([v]);pos();
  for(const k of FIELDS){const e=$('#f-'+k);if(e)e.oninput=()=>{if(k==='date')delete v.notime;v[k]=e.value===''?(NUM.has(k)?null:''):NUM.has(k)?+e.value:e.value}}
  const loose=()=>v.lat==null||v.pin;                  // never move a pin that came from GPS or the diver
  $('#f-area').addEventListener('change',()=>{const a=look.get(v.area);$('#sites').innerHTML=opts(sitesIn(v.area));$('#centers').innerHTML=opts(centersIn(v.area));if(!a)return;if(a.country){v.country=a.country;$('#f-country').value=a.country}if(a.lat!=null&&loose()){v.lat=a.lat;v.lon=a.lon;v.pin='area';picker.fit([v]);pos()}});
  $('#f-site').addEventListener('change',()=>{const o=dives(1).find(d=>siteOf(d)===v.site&&v.site&&(!v.area||areaOf(d)===v.area));if(!o)return;if(!v.area&&areaOf(o)){v.area=areaOf(o);$('#f-area').value=v.area;v.country=o.country||v.country||'';$('#f-country').value=v.country}if(o.lat!=null&&!o.pin&&loose()){v.lat=o.lat;v.lon=o.lon;delete v.pin;picker.fit([v]);pos()}});
  $('#ff').onchange=async e=>{const fs=await unpack([...e.target.files]);if(!fs.length)return;if(!ed&&fs.some(f=>kindOf(f)==='csv')){batch=null;location.hash='import';setTimeout(()=>sortFiles(fs),80);return}const m=$('#fm');m.textContent='Reading…';const got=[],bad=[];
    for(const f of fs)try{got.push(...readDive(f.name,await f.arrayBuffer()))}catch(x){bad.push(f.name+': '+x.message)}
    const one=[];for(const r of got.sort((a,b)=>(a.off==null)-(b.off==null)).map(fromFile)){const i=one.findIndex(x=>Math.abs(x.start-r.start)<6e4);if(i<0)one.push(r);else one[i]=one[i].rt?.length||!r.rt?.length?fuse(one[i],r):fuse(r,one[i])}
    const fresh=[];let dup=0,upd=0;for(const r of one){const o=!ed&&(same(r.start)||pair(r,dives(1).filter(d=>d.by===S.me&&!d.start)));if(!o){fresh.push(r);continue}const n=fuse(o,r);if(Object.keys(n).some(k=>n[k]!==o[k])){if(await put('dives',n))upd++}else dup++}
    if(fresh.length===1){const r=fresh[0];for(const k in r)if(r[k]!=null)v[k]=r[k];if(r.lat!=null)delete v.pin;pgLog(ed?D.dives.get(v.id):undefined)}
    else if(fresh.length>1){let n=0;for(const r of fresh){m.textContent=`Saving ${n+1} of ${fresh.length}…`;if(!await put('dives',{id:uid(),by:S.me,at:Date.now(),site:'',...spot(r),rating:0,notes:'',...r}))break;n++}
      if(n===fresh.length&&!bad.length&&!dup&&!upd){toast(n+' dives added. Open each one to name its site.',6000);location.hash='dives';return}m.textContent=`${n} dives added. `}
    else m.textContent='';
    const o=$('#fm');o.textContent=(fresh.length>1?o.textContent:'')+(upd?`${upd} ${upd>1?'dives':'dive'} already in your log got the missing details. `:'')+(dup?`${dup} already in your log. `:'')+bad.join(' ')};
  $('#lf').onsubmit=async e=>{e.preventDefault();const m=$('#fm');if(!v.date){m.textContent='Add the date and time in first.';$('#f-date').focus();return}if(!v.max){m.textContent='Add the max depth.';$('#f-max').focus();return}
    const b=$('#save');b.disabled=true;const o={...v,by:v.by||S.me,at:v.at||Date.now()};if(await put('dives',o)){draft=null;toast('Dive saved');location.hash='dive-'+o.id}else b.disabled=false};
}

/* ---- stats ---- */
function pgStats(){
  const ds=dives();if(!ds.length){main.innerHTML='<div class="page"><h1>Stats</h1><p class="soft">Log a dive and your totals, depths and seasons appear here.</p></div>';return}
  const sum=ds.reduce((a,d)=>a+(d.mins||0),0),deep=ds.reduce((a,b)=>(b.max||0)>(a.max||0)?b:a),ids=new Set(ds.map(d=>d.id)),l=life(vals(D.sightings).filter(s=>ids.has(s.dive)));
  const count=f=>{const m=new Map;for(const d of ds){const k=f(d);if(k)m.set(k,(m.get(k)||0)+1)}return[...m].sort((a,b)=>b[1]-a[1])};
  const bars=(r)=>{const M=Math.max(...r.map(x=>x[1]),1);return`<div class="bars">${r.map(([k,n])=>`<div><span>${esc(k)}</span><i class="${n===M?'top':''}" style="width:${n/M*100}%"></i><span>${n}</span></div>`).join('')}</div>`};
  const mon=Array(12).fill(0);for(const d of ds)if(d.date)mon[+d.date.slice(5,7)-1]++;const MM=Math.max(...mon);
  const bins=[[0,10],[10,18],[18,30],[30,40],[40,999]].map(([a,b])=>[b>99?'Over 40 m':`${a} to ${b} m`,ds.filter(d=>d.max>a&&d.max<=b).length]).filter((x,i)=>i<3||x[1]);
  const cen=count(d=>d.center).map(([c,n])=>{const l=ds.filter(d=>d.center===c);return[c,n,[...new Set(l.map(areaOf).filter(Boolean))],l.map(d=>d.date).sort().at(-1)]});
  const vis=ds.filter(d=>d.vis),hrs=sum/60;
  main.innerHTML=`<div class="page"><h1>${ds.length} ${ds.length>1?'dives':'dive'}, ${hrs<10?hrs.toFixed(1):Math.round(hrs)} hours under</h1><p><button class="btn hot" type="button" data-do="pic">Share as a picture</button></p><div class="figs"><div><b>${deep.max||0} m</b><span>Deepest, ${esc(title(deep))}</span></div><div><b>${new Set(ds.filter(siteOf).map(d=>siteOf(d)+'|'+areaOf(d))).size}</b><span>Sites</span></div><div><b>${new Set(ds.map(areaOf).filter(Boolean)).size}</b><span>Locations</span></div><div><b>${l.length}</b><span>Species</span></div><div><b>${vals(D.media).filter(m=>ids.has(m.dive)).length}</b><span>Photos and videos</span></div>${vis.length?`<div><b>${(vis.reduce((a,d)=>a+d.vis,0)/vis.length).toFixed(1)}</b><span>Average visibility, out of 4</span></div>`:''}</div>
  <section><h2 style="margin-bottom:12px">When you dive</h2><div class="cols">${mon.map((n,i)=>`<div>${n||''}<i style="height:${n/MM*100}px"></i>${'JFMAMJJASOND'[i]}</div>`).join('')}</div></section>
  <div class="two"><section><h2 style="margin-bottom:12px">How deep you go</h2>${bars(bins)}</section><section><h2 style="margin-bottom:12px">Where you return to</h2>${bars(count(areaOf).slice(0,6))||''}${count(siteOf).length?`<h3 style="margin:20px 0 10px">Favourite sites</h3>${bars(count(siteOf).slice(0,6))}`:''}</section></div>
  ${cen.length?`<section><h2>Dive centers</h2><p class="soft small" style="margin-block:4px 6px">Tap one to see its dives.</p>${cen.map(([c,n,a,t])=>`<button class="cen" type="button" data-do="cen" data-id="${esc(c)}"><b>${esc(c)}</b><span class="soft">${esc([a.join(', '),`${n} ${n>1?'dives':'dive'}`,'last '+day(t)].filter(Boolean).join(' · '))}</span></button>`).join('')}</section>`:''}
</div>`;
}
async function csv(){const q=s=>{s=String(s??'');if(/^[=+\-@]/.test(s)&&isNaN(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'},c=['date','site','area','country','lat','lon','max','avg','mins','temp','o2','barIn','barOut','vis','cur','center','buddy','rating','notes'];
  const rows=[['date','site','location','country','latitude','longitude','max_depth_m','avg_depth_m','time_min','min_temp_c','oxygen_pct','start_bar','end_bar','visibility_1to4','current','dive_center','buddy','rating','notes','species'].join()].concat(dives().map(d=>[...c.map(k=>q(k==='site'?siteOf(d):k==='area'?areaOf(d):d[k])),q(seen(d.id).filter(named).map(s=>s.common||s.sci).join('; '))].join()));
  try{await S.dl.save({filename:'dive-log.csv',data:'\ufeff'+rows.join('\n')})}catch{toast('The download was cancelled.')}}

/* ---- backup and look ---- */
const LOOK=[['rate','Rating icon','Replaces the leaf sheep. Points not given show faded. A picture with a transparent background works best.'],['pin','Map pin','Shown for sites without a photo.'],['head','Header picture','Sits behind the title, darkened so the text stays readable.']];
const COL=[['sea','Main colour','#0b6b75'],['coral','Accent colour','#ff5470']];
function pgMore(){
  const k=look(),b=window.Store?.state();
  main.innerHTML=`<div class="page"><h1>Backup and look</h1>${b?`<section class="page" style="padding:0"><h2>Backup to Google Drive</h2><p>${esc(b.text)}</p>${b.last?`<p class="soft small">Last backup ${esc(new Date(b.last).toLocaleString())}${b.who?', '+esc(b.who):''}</p>`:''}<div class="row">${b.can?`<button class="btn hot" type="button" data-do="sync" ${b.busy?'disabled':''}>${b.signed?'Back up now':b.last?'Sign in and back up':'Connect Google Drive'}</button>`:''}</div><p class="soft small">Your log lives on this device and copies to a folder called “Dive Log” in your Drive. Keep your original photos: the log holds smaller copies.</p></section>`:''}
  <section class="page" style="padding:0"><h2>Make it yours</h2><label>Title<input id="l-name" maxlength="30" value="${esc(k.name||'')}" placeholder="Dive log"></label>
  ${LOOK.map(([id,n,t])=>`<div class="lk"><div class="sw${id==='head'?' wide':''}" ${k[id]?bg(k[id]):''}>${k[id]?'':id==='rate'?slug():''}</div><div class="grow"><b>${n}</b><p class="soft small">${t}</p><div class="row"><label class="btn alt small">${k[id]?'Change':'Choose picture'}<input type="file" accept="image/*" data-look="${id}" hidden></label>${k[id]?`<button class="btn bare small" type="button" data-do="unlook" data-id="${id}">Remove</button>`:''}</div></div></div>`).join('')}
  ${b?`<label>Satellite map key<input id="l-sat" autocomplete="off" spellcheck="false" maxlength="2000" value="${esc(k.sat||'')}" placeholder="From your free Esri account"><span class="soft small" style="font-weight:400">Optional. Adds satellite pictures to the maps when you are online. Saved with your log, not in the public app files.</span></label>`:''}
  <div class="grid">${COL.map(([id,n,c])=>`<label>${n}<input type="color" id="l-${id}" value="${esc(k[id]||c)}"></label>`).join('')}</div>${k.sea||k.coral?'<p><button class="btn bare" type="button" data-do="unlook" data-id="colours">Use the original colours</button></p>':''}</section>
  ${S.dl&&!S.demo?'<section><h2>Spreadsheet copy</h2><p class="soft" style="margin-block:6px 12px">Every dive as a CSV file.</p><button class="btn alt" type="button" data-do="csv">Download CSV</button></section>':''}${b?'<p class="small"><a href="privacy.html">Privacy policy</a> · <a href="terms.html">Terms of use</a></p>':''}</div>`;
  const save=async o=>{if(await put('prefs',{...look(),...o,id:'look'})){applyLook();render(true)}};
  $('#l-name').onchange=e=>save({name:e.target.value.trim()});
  const sk=$('#l-sat');if(sk)sk.onchange=()=>save({sat:sk.value.trim()});
  for(const[id]of COL)$('#l-'+id).onchange=e=>save({[id]:e.target.value});
  $$('[data-look]',main).forEach(i=>i.onchange=async()=>{const f=i.files[0];if(!f)return;if(S.demo){toast('Close the sample first.');return}if(!S.assets){toast('Pictures cannot be saved from here.');return}
    try{const old=look()[i.dataset.look],{id}=await S.assets.upload(await small(f,i.dataset.look==='head'?1600:256));await save({[i.dataset.look]:id});if(old)S.assets.delete(old).catch(()=>{})}catch(e){toast(e.message||'That picture could not be used.')}});
}
function applyLook(){
  const k=look(),r=document.documentElement.style,ok=c=>/^#[0-9a-f]{6}$/i.test(c||''),ink=c=>{const[a,b,d]=[1,3,5].map(i=>{const x=parseInt(c.slice(i,i+2),16)/255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4}),l=.2126*a+.7152*b+.0722*d;return l>.19?'#10191a':'#fff'};
  const set=(n,v)=>v?r.setProperty(n,v):r.removeProperty(n);
  for(const[id,on]of[['sea','--onsea'],['coral','--oncoral']]){const c=ok(k[id])?k[id]:'';set('--'+id,c);set(on,c&&ink(c))}
  set('--mapsea',ok(k.sea)?`color-mix(in srgb, ${k.sea} 82%, white)`:'');set('--shallow',ok(k.sea)?`color-mix(in srgb, ${k.sea} 50%, white)`:'');set('--coralink',ok(k.coral)?`color-mix(in srgb, ${k.coral} 55%, var(--ink))`:'');
  window.SATKEY=window.Store&&k.sat||'';
  $('#brand').textContent=k.name||'Dive log';
  const t=$('#top');t.style.backgroundImage=k.head?`linear-gradient(#021216a6,#021216a6),url("${blob(k.head)}")`:'';
  let p=$('#pinst');if(!p){p=document.createElement('style');p.id='pinst';document.head.append(p)}p.textContent=k.pin?`.pin:not(.ph){background-image:url("${blob(k.pin)}");background-color:#fff}`:'';
}

/* ---- sample dives, never saved ---- */
function demo(on){
  if(on){kept={};for(const k in D){kept[k]=D[k];D[k]=new Map}S.demo=true;S.view=null;
    const prof=(mins,M,sea)=>{const pt=[],pd=[],pc=[];for(let s=0;s<=mins*60;s+=20){const u=s/(mins*60),b=u<.09?u/.09:u<.55?1-(u-.09)*.55:u<.82?.747-(u-.55)*1.85:u<.94?5/M:5/M*(1-(u-.94)/.06),z=Math.max(0,M*b*(1+(u>.1&&u<.8?Math.sin(s/130)*.05:0)));pt.push(s);pd.push(+Math.min(M,z).toFixed(1));pc.push(Math.round(sea-z/12))}pd[6]=pd[6];return{pt,pd,pc}};
    const pic=(a,b,g)=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path fill="url(#a)" d="M0 0h800v600H0z"/>${g}</svg>`).replace(/'/g,'%27');
    const nudi=art().replace('<svg class="slug"','<svg x="130" y="90" width="560" height="420"'),turtle='<path d="M0 520q200-90 420-30t380-50v160H0z" fill="#0a4a57"/><path d="M250 300q50-120 200-110 130 15 160 110-60 80-180 80-130 0-180-80z" fill="#6d7f3a"/><path d="M250 300q180 60 360 0-60 80-180 80-130 0-180-80z" fill="#d9cf97"/><path d="M600 290q60-50 110-10 10 40-100 40zM330 360q-60 110-150 120 20-90 80-150zM500 375q50 90 130 90-20-70-70-110z" fill="#8c9a4c"/><path d="M330 230l60 50 80-60 70 60M390 280l20 60M470 220l-20-25" stroke="#4d5b28" stroke-width="7" fill="none"/><circle cx="680" cy="282" r="7" fill="#10241a"/>',
      fish=Array.from({length:26},(_,i)=>{const x=90+(i*137)%640,y=90+(i*89)%400;return`<path d="M${x} ${y}q32-24 66 0l20-14v28l-20-14q-34 24-66 0z" fill="${i%3?'#cfe9ec':'#f4d35e'}"/>`}).join('');
    const add=(id,o,ms)=>{const p=prof(o.mins,o.max,o.sea);D.dives.set(id,{id,by:S.me,at:1,...o,...p,avg:+(p.pd.reduce((a,b)=>a+b)/p.pd.length).toFixed(1),temp:Math.min(...p.pc)});ms.forEach(([t,img,c,s,g],i)=>{const m=id+i;D.media.set(m,{id:m,dive:id,by:S.me,at:i,kind:'photo',t,img,thumb:img,cap:''});D.sightings.set(m,{id:m,dive:id,media:m,common:c,sci:s,group:g,by:S.me,at:i,depth:depthAt(D.dives.get(id),t)})})};
    add('s1',{date:'2026-08-14T09:12:00',site:'Seraya Secrets',center:'Sample Dive Center',area:'Tulamben',country:'Indonesia',lat:-8.274,lon:115.593,max:22.4,mins:58,sea:29,vis:3,cur:'Mild',barIn:200,barOut:60,buddy:'Sample buddy',rating:5,notes:'Slow drift down the sand. Spent twenty minutes on one patch of algae looking for the sheep.'},[[700,pic('#0d8f8a','#07434f',nudi),'Leaf sheep','Costasiella kuroshimae','Nudibranchs and slugs']]);
    add('s2',{date:'2026-05-02T08:05:00',site:'Barracuda Point',area:'Sipadan',country:'Malaysia',lat:4.115,lon:118.629,max:28.6,mins:51,sea:30,vis:4,cur:'Moderate',barIn:210,barOut:70,buddy:'Sample buddy',rating:5,notes:'Turtles on every ledge.'},[[620,pic('#4cc3cf','#0b5f83',turtle),'Green turtle','Chelonia mydas','Turtles and sea snakes'],[1500,pic('#3aa7cf','#0a3f72',fish),'Bigeye trevally','Caranx sexfasciatus','Fish']]);
    add('s3',{date:'2026-03-21T14:30:00',site:'Pulau Tioman',country:'Malaysia',lat:2.815,lon:104.14,max:16.2,mins:62,sea:30,vis:2,cur:'None',buddy:'',rating:3,notes:'Green water, but relaxed.'},[]);
    D.sightings.set('u',{id:'u',dive:'s1',media:null,common:'',sci:'',group:'Nudibranchs and slugs',note:'Tiny, white with orange tips, on a hydroid at the wreck.',by:S.me,at:9,depth:12});
  }else{for(const k in D)D[k]=kept[k];kept=null;S.demo=false;S.view=null;draft=null}
  S.site=null;closeSheet();quit();if(route()!=='map')location.hash='map';render();
}

/* ---- buttons ---- */
const twice=(b,t)=>{if(b.dataset.sure)return true;b.dataset.sure=1;const o=b.textContent;b.textContent=t;setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent=o}},4000);return false};
const act={
  'demo-on':()=>demo(true),'demo-off':()=>demo(false),close:closeSheet,
  pv:b=>{S.pv=b.dataset.id;render(true)},v3:b=>{const k=b.dataset.id;if(!three)return;if(k==='x'){three.stretch=!three.stretch;three.draw()}else{if(k==='a')three.yaw=-.6;three.view({a:.55,s:.06,t:Math.PI/2}[k])}},
  group:b=>{S.group=b.dataset.id;render(true)},species:b=>spSheet(b.dataset.id),photo:b=>photo(b.dataset.id),editsp:b=>{const s=D.sightings.get(b.dataset.id);if(s)spForm(s,s.media,s.dive)},addsp:()=>addSpecies(),csv,
  refall:refAll,refsp:b=>{const e=life(vals(D.sightings)).find(e=>e.k===b.dataset.id);if(!e)return;const s=D.sightings.get(e.all[0].id);openSheet(e.common||e.sci,'<div id="lk" class="page"></div><div id="spf" class="page" hidden><p>No change made.</p></div>');finder(e.sci||e.common,D.dives.get(s.dive),async t=>{if(t.ref&&await put('sightings',{...s,ref:t.ref})){toast('Reference photo added');setTimeout(()=>spSheet(e.k),0)}})},
  unsee:async b=>{if(twice(b,'Tap again to delete')&&await drop('sightings',b.dataset.id))closeSheet()},
  cam:async b=>{const d=D.dives.get(route().slice(5));if(await put('dives',{...d,cam:(d.cam||0)+ +b.dataset.n}))render(true)},
  hero:async()=>{const m=D.media.get(S.open);if(await put('dives',{...D.dives.get(m.dive),hero:m.id}))toast('Cover updated')},
  pinhere:async()=>{const m=D.media.get(S.open);if(await put('media',{...m,t:Math.round(S.cur.s),fix:true}))photo(m.id)},
  delpic:async b=>{if(twice(b,'Tap again to delete')&&await dropMedia(D.media.get(S.open)))closeSheet()},
  pic:picSheet,share:shareSheet,mkl:makeLink,copyl:async()=>{const i=$('#lnk');try{await navigator.clipboard.writeText(i.value);toast('Link copied')}catch{i.select();toast('Press and hold the link to copy it')}},sendl:()=>navigator.share({title:title(D.dives.get(route().slice(5))),url:$('#lnk').value}).catch(()=>{}),
  rml:async b=>{if(!twice(b,'Tap again to stop sharing'))return;const d=D.dives.get(route().slice(5));try{await Store.unshare(d.share);const o={...D.dives.get(d.id)};delete o.share;if(await put('dives',o)){shareSheet();toast('The link no longer works')}}catch(e){$('#shm').textContent=e.code==='signin'?'Sign in to Google first: press the backup button at the top.':'That did not work, so the link is still active. Try again with internet.'}},
  reload:()=>location.reload(),
  cen:b=>{S.q=b.dataset.id;location.hash='dives'},
  tpl:async()=>{try{await S.dl.save({filename:'dive-list-template.csv',data:'\ufeff'+CSV_HEAD.join(',')+'\n'})}catch{toast('The download was cancelled.')}},
  impgo:runImport,impno:()=>{batch=null;pgImport()},
  sync:()=>Store.sync(true),unlook:async b=>{const k={...look()},id=b.dataset.id;if(id==='colours'){delete k.sea;delete k.coral}else{const o=k[id];delete k[id];if(o&&S.assets)S.assets.delete(o).catch(()=>{})}if(await put('prefs',{...k,id:'look'})){applyLook();render(true)}},
  cancel:()=>{const e=route().startsWith('edit-');const id=draft?.id;draft=null;if(e)location.hash='dive-'+id;else pgLog()},
  del:async b=>{if(!twice(b,'Tap again to delete this dive'))return;const id=route().slice(5),sh=D.dives.get(id).share;if(sh)try{await Store.unshare(sh)}catch{toast('This dive has a shared link. Go online and sign in to Google first, so the link can be removed too.',7000);return}for(const m of pics(id))if(!await dropMedia(m))return;for(const s of seen(id))await drop('sightings',s.id);if(await drop('dives',id)){toast('Dive deleted');location.hash='dives'}}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b&&!b.disabled)act[b.dataset.do]?.(b);else if(e.target.closest('#sheet a[href^="#"]'))closeSheet()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
$('#who').onchange=e=>{S.who=e.target.value;S.site=null;quit();render()};
addEventListener('hashchange',()=>{if(/^#view-/.test(location.hash)||S.viewing){location.reload();return}later.due=0;if(!sheet.hidden){sheet.hidden=true;sheet.innerHTML=''}render()});
new MutationObserver(()=>{map?.draw();picker?.draw()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});

/* ---- start ---- */
async function people(){if(!S.user)return;const ids=[...new Set([...vals(D.dives)].map(o=>o.by))].filter(i=>i&&!S.names[i]);if(!ids.length)return;try{Object.assign(S.names,await S.user.profiles(ids));later()}catch{}}
addEventListener('newversion',()=>{S.fresh=true;const b=$('#banner');if(S.demo||!b)return;b.hidden=false;b.innerHTML='<span>A new version is ready. Save what you are typing first.</span><button type="button" data-do="reload">Reload</button>'});
async function boot(saved){
  if(window.VIEWING){S.viewing=true;document.body.classList.add('viewing');S.write=false;try{readShared(await VIEWING());S.ready=true;document.title=title(D.dives.get('v'));render()}catch(e){main.innerHTML=`<p class="wait">${e.code==='offline'?'You need internet to open a shared dive.':'This dive is no longer shared, or the link is incomplete.'}</p>`}return}
  if(window.Store){const c=$('#sync'),f=()=>{const s=Store.state();c.hidden=!s.can;c.textContent=s.short;if(route()==='more')later()};Store.on(f);f()}
  if(saved?.draft)draft=saved.draft;
  const use=n=>window.claude?.use?window.claude.use(n).catch(()=>null):Promise.resolve(null);
  const slow=setTimeout(()=>{if(!S.ready)main.innerHTML='<p class="wait">Your log is taking a while to answer. It will open by itself once the connection is back.</p>'},10000);
  const[db,user]=await Promise.all([use('db'),use('user')]);S.db=db;S.user=user;
  if(user){S.me=await user.id()||'me';S.owner=await user.isOwner()??false;S.write=await user.can('data.write')!==false}
  const go=()=>{clearTimeout(slow);if(!S.ready){S.ready=true;render()}else later()};
  if(db){const got=new Set;for(const c in D){const store=D[c];db.collection(c).onSnapshot(s=>{store.clear();for(const d of s.docs)store.set(d.id,{...d.data(),id:d.id});got.add(c);if(c==='dives')people();if(c==='prefs')applyLook();if(got.size===4||(c==='dives'&&s.size))go();else if(S.ready)later()},()=>{toast('The log lost its connection. Reopen it to carry on.',8000);go()})}}
  else go();
  use('assets').then(a=>{S.assets=a;if(a)later()});use('downloads').then(a=>{S.dl=a;if(a)later()});
}
const hot=window.claude?.hot;hot?.snapshot?.(()=>({draft}));
if(hot?.ready)hot.ready(boot);else boot(hot?.data);
}
