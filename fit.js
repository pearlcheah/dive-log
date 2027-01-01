/* Reads dive files in the browser: FIT (Suunto, Garmin), Suunto app JSON, and UDDF (Atmos and others). Zip files are opened too.
   readDive(name, ArrayBuffer) -> {start, off, secs, max, avg, temp, pt[], pd[], pc[], lat, lon, o2, barIn, barOut}
   Suunto JSON adds the tank readings pp[] and the underwater route: rt[] seconds, rx[] metres east, ry[] metres north of lat, lon,
   and xlat, xlon, where GPS first placed the diver after surfacing.
   start is epoch ms (UTC); off is the local offset in minutes, or null when the file does not say. */
{
const EPOCH=631065600;                       // FIT time starts 1989-12-31 UTC
const TYPES={0:[1,'Uint8',0xFF],1:[1,'Int8',0x7F],2:[1,'Uint8',0xFF],3:[2,'Int16',0x7FFF],4:[2,'Uint16',0xFFFF],5:[4,'Int32',0x7FFFFFFF],6:[4,'Uint32',0xFFFFFFFF],8:[4,'Float32',NaN],9:[8,'Float64',NaN],10:[1,'Uint8',0],11:[2,'Uint16',0],12:[4,'Uint32',0],13:[1,'Uint8',0xFF]};
function fitMessages(buf){
  const v=new DataView(buf),msgs=[];
  const tag=p=>String.fromCharCode(v.getUint8(p+8),v.getUint8(p+9),v.getUint8(p+10),v.getUint8(p+11));
  if(buf.byteLength<14||tag(0)!=='.FIT')throw Error('This is not a FIT file.');
  let base=0;
  while(base+12<buf.byteLength&&tag(base)==='.FIT'){
    let p=base+v.getUint8(base);const end=Math.min(p+v.getUint32(base+4,true),buf.byteLength),defs={};let last=0;
    while(p<end){
      const h=v.getUint8(p++);
      if(!(h&0x80)&&(h&0x40)){                // definition
        const le=v.getUint8(p+1)===0,num=v.getUint16(p+2,le),n=v.getUint8(p+4);p+=5;
        const f=[];for(let i=0;i<n;i++,p+=3)f.push([v.getUint8(p),v.getUint8(p+1),v.getUint8(p+2)&31]);
        let dev=0;if(h&0x20){const k=v.getUint8(p++);for(let i=0;i<k;i++,p+=3)dev+=v.getUint8(p+1)}
        defs[h&15]={le,num,f,dev};continue;
      }
      const d=defs[h&0x80?(h>>5)&3:h&15];if(!d)throw Error('This FIT file is damaged.');
      const m={num:d.num};
      for(const[id,size,t]of d.f){
        const T=TYPES[t];
        if(T&&size>=T[0]){const x=v['get'+T[1]](p,d.le);if(x!==T[2]&&!Number.isNaN(x))m[id]=x}
        p+=size;
      }
      p+=d.dev;
      if(h&0x80){const o=h&31;last+=(o-(last&31)+32)&31;m[253]=last}else if(m[253]!=null)last=m[253];
      msgs.push(m);
    }
    base=end+2;
  }
  return msgs;
}
function finish(r,raw){                       // raw: [[sec,depth,temp|null],...]
  raw=raw.filter(a=>a[1]!=null&&a[1]>=0&&a[1]<350).sort((a,b)=>a[0]-b[0]);
  if(raw.length<3||Math.max(...raw.map(a=>a[1]))<1)throw Error('No depth readings in this file. Is it a dive?');
  let i=raw.findIndex(a=>a[1]>.5),j=raw.length-1;while(j>i&&raw[j][1]<=.5)j--;
  i=Math.max(0,i-1);j=Math.min(raw.length-1,j+1);
  const t0=raw[i][0];r.shift=t0;r.start+=t0*1000;raw=raw.slice(i,j+1).map(a=>[a[0]-t0,a[1],a[2],a[3]]);
  r.secs=raw.at(-1)[0];
  const M=raw.reduce((a,b)=>b[1]>a[1]?b:a);
  r.max=+M[1].toFixed(1);
  let area=0;for(let k=1;k<raw.length;k++)area+=(raw[k][0]-raw[k-1][0])*(raw[k][1]+raw[k-1][1])/2;
  r.avg=+(area/r.secs).toFixed(1);
  const T=raw.map(a=>a[2]).filter(x=>x!=null);r.temp=T.length?Math.round(Math.min(...T)*10)/10:null;
  const step=Math.ceil(raw.length/420),keep=raw.filter((a,k)=>k%step===0||k===raw.length-1||a===M);
  r.pt=keep.map(a=>Math.round(a[0]));r.pd=keep.map(a=>+a[1].toFixed(1));
  r.pc=T.length?keep.map(a=>a[2]==null?null:a[2]):[];
  if(raw.some(a=>a[3]))r.pp=keep.map(a=>a[3]??null);
  return r;
}
function fit(buf){
  const all=fitMessages(buf),recs=all.filter(m=>m.num===20&&m[253]!=null);
  if(!recs.length)throw Error('No readings in this FIT file.');
  const t0=recs[0][253],r={start:(t0+EPOCH)*1000,off:null,lat:null,lon:null,o2:null,barIn:null,barOut:null};
  const P=recs.map(m=>m[91]).filter(Boolean),p0=P.length?Math.min(...P):0;
  /* Tank transmitters (Garmin): one reading at a time per sensor. The one used most is shown. */
  const tk={};for(const m of all)if(m.num===319&&m[1]&&m[253]!=null)(tk[m[0]??0]??=[]).push([m[253],m[1]/100]);
  const tu=Object.values(tk).sort((a,b)=>(b[0][1]-b.at(-1)[1])-(a[0][1]-a.at(-1)[1]))[0];let q=0;const press=t=>{if(!tu||t<tu[0][0])return null;while(q<tu.length-1&&tu[q+1][0]<=t)q++;return Math.round(tu[q][1])};
  const raw=recs.map(m=>[m[253]-t0,m[92]!=null?m[92]/1000:m[91]&&p0?(m[91]-p0)/10052:null,m[13]??null,press(m[253])]);
  const act=all.find(m=>m.num===34&&m[5]!=null&&m[253]!=null);
  if(act){const o=Math.round((act[5]-act[253])/900)*15;if(Math.abs(o)<=840)r.off=o}
  const deg=s=>s*180/2**31,ok=(a,b)=>a!=null&&b!=null&&(a||b);
  const ses=all.find(m=>m.num===18);
  const pos=ses&&ok(ses[3],ses[4])?[ses[3],ses[4]]:(x=>x&&[x[0],x[1]])(recs.find(m=>ok(m[0],m[1])))||(ses&&ok(ses[38],ses[39])?[ses[38],ses[39]]:null);      // Garmin sometimes has only the exit point
  if(pos){r.lat=+deg(pos[0]).toFixed(5);r.lon=+deg(pos[1]).toFixed(5)}
  const gas=all.filter(m=>m.num===259&&m[1]&&m[2]!==0).sort((a,b)=>(a[254]??0)-(b[254]??0))[0];if(gas)r.o2=gas[1];
  const tank=all.filter(m=>m.num===323&&m[1]).sort((a,b)=>(b[1]-(b[2]||b[1]))-(a[1]-(a[2]||a[1])))[0];if(tank){r.barIn=Math.round(tank[1]/100);if(tank[2])r.barOut=Math.round(tank[2]/100)}
  finish(r,raw);if(r.pp&&r.barIn==null){r.barIn=r.pp.find(Boolean);r.barOut=r.pp.findLast(Boolean)}
  return r;
}
/* UDDF: Atmos, Subsurface, Shearwater, MacDive and others. The standard uses kelvin and pascal, but not every app keeps to it. */
function uddf(text){
  const x=new DOMParser().parseFromString(text.replace(/^\uFEFF/,''),'application/xml');
  if(x.querySelector('parsererror'))throw Error('This UDDF file could not be read.');
  const all=(n,t)=>[...n.getElementsByTagName(t)],val=(n,t)=>{const e=n&&all(n,t)[0];return e?e.textContent.trim():''},num=s=>{const v=parseFloat(String(s).replace(',','.'));return Number.isFinite(v)?v:null};
  const bar=v=>v==null||v<=0?null:Math.round(v>1000?v/1e5:v),deg=v=>v==null?null:+(v>200?v-273.15:v).toFixed(1);
  const ids={};for(const t of['site','mix','buddy'])for(const e of all(x,t)){const id=e.getAttribute('id');if(id)ids[id]=[t,e]}
  const text1=(n,t)=>{const e=n&&all(n,t)[0];if(!e)return'';const p=all(e,'para');return(p.length?p.map(q=>q.textContent.trim()).filter(Boolean).join('\n'):e.textContent.trim())};
  const list=all(x,'dive').map(d=>{
    let s=val(d,'datetime').replace(' ','T');if(!s&&val(d,'date'))s=val(d,'date')+'T'+(val(d,'time')||'00:00:00');
    const z=s.match(/(Z|[+-]\d\d:?\d\d)$/),p=Date.parse(z?s:s+'Z');if(Number.isNaN(p))return null;
    const here=-new Date(p).getTimezoneOffset(),r={start:z?p:p-here*6e4,off:z&&z[1]!=='Z'?(z[1][0]==='-'?-1:1)*(+z[1].slice(1,3)*60+ +z[1].slice(-2)):z?null:here,lat:null,lon:null,o2:null,barIn:null,barOut:null};
    const links=all(d,'link').map(l=>ids[l.getAttribute('ref')]).filter(Boolean),site=links.find(l=>l[0]==='site')?.[1],bud=links.filter(l=>l[0]==='buddy').map(l=>[val(l[1],'firstname'),val(l[1],'lastname')].filter(Boolean).join(' ')).filter(Boolean);
    if(site){const n=[...site.childNodes].find(c=>c.nodeName.split(':').pop()==='name')?.textContent.trim()||'',a=val(site,'location');r.site=n;if(a&&a!==n)r.area=a;r.country=val(site,'country');const la=num(val(site,'latitude')),lo=num(val(site,'longitude'));if(la!=null&&lo!=null&&(la||lo)){r.lat=la;r.lon=lo}}
    if(bud.length)r.buddy=bud.join(', ');
    const after=all(d,'informationafterdive')[0],nt=text1(after,'notes');if(nt)r.notes=nt;const ra=num(val(after,'ratingvalue'));if(ra>0)r.rating=Math.max(1,Math.min(5,Math.round(ra>5?ra/2:ra)));
    const tank=all(d,'tankdata')[0];if(tank){r.barIn=bar(num(val(tank,'tankpressurebegin')));r.barOut=bar(num(val(tank,'tankpressureend')))}
    const mixId=[...(tank?all(tank,'link'):[]),...all(d,'switchmix')].map(l=>ids[l.getAttribute('ref')]).find(l=>l?.[0]==='mix');if(mixId){const o=num(val(mixId[1],'o2'));if(o)r.o2=Math.round(o<=1?o*100:o)}
    let last=null;const raw=all(d,'waypoint').map(w=>{const c=num(val(w,'temperature'));if(c!=null)last=deg(c);const t=num(val(w,'divetime'));return t==null?null:[t,num(val(w,'depth')),last,bar(num(val(w,'tankpressure')))]}).filter(Boolean);
    try{finish(r,raw);if(r.pp){r.barIn??=r.pp.find(Boolean);r.barOut??=r.pp.findLast(Boolean)}}
    catch{const m=num(val(after,'greatestdepth')),t=num(val(after,'diveduration'));if(!m||!t)return null;r.max=+m.toFixed(1);r.avg=num(val(after,'averagedepth'));r.secs=t;r.temp=deg(num(val(after,'lowesttemperature')))}
    return r}).filter(Boolean);
  if(!list.length)throw Error('No dives with depth readings in this file.');
  return list;
}
function suunto(text){
  let j;try{j=JSON.parse(text)}catch{throw Error('This JSON file is damaged or incomplete.')}
  const L=j?.DeviceLog,H=L?.Header,S=L?.Samples;if(!H||!Array.isArray(S))throw Error('This is not a Suunto dive file.');
  const ms=s=>Date.parse(s),t0=ms(H.DateTime);if(Number.isNaN(t0))throw Error('This Suunto file has no start time.');
  const z=String(H.DateTime).match(/([+-])(\d\d):?(\d\d)$/),num=x=>typeof x==='number'&&Number.isFinite(x)?x:null;
  const r={start:t0,off:z?(z[1]==='-'?-1:1)*(+z[2]*60+ +z[3]):0,lat:null,lon:null,o2:null,barIn:null,barOut:null};
  const raw=[],way=[];let temp=null,o=null,exit=null;
  for(const s of S){const t=(ms(s.TimeISO8601)-t0)/1000;if(Number.isNaN(t))continue;
    if(num(s.Temperature))temp=+(s.Temperature-273.15).toFixed(1);                        // kelvin
    if(s.DiveRouteOrigin)o=s.DiveRouteOrigin;
    if(num(s.Depth)!=null){const p=(s.Cylinders||[]).map(c=>num(c?.Pressure)).find(Boolean);raw.push([t,s.Depth,temp,p?Math.round(p/1e5):null])}   // pascal
    const w=s.DiveRoute;if(w&&num(w.X)!=null&&num(w.Y)!=null)way.push([t,w.X,w.Y]);
    if(num(s.Latitude)&&num(s.Longitude)!=null&&!exit)exit=[s.Latitude*180/Math.PI,s.Longitude*180/Math.PI]}        // radians, unlike the origin
  if(raw.length&&raw[0][2]==null)raw.forEach(a=>{a[2]??=raw.find(b=>b[2]!=null)?.[2]??null});
  finish(r,raw);
  if(num(H.Depth?.Max))r.max=Math.max(r.max,+H.Depth.Max.toFixed(1));
  if(r.pp){r.barIn=r.pp.find(Boolean);r.barOut=r.pp.findLast(Boolean)}
  if(o&&num(o.Latitude)!=null&&num(o.Longitude)!=null&&(o.Latitude||o.Longitude)){r.lat=+o.Latitude.toFixed(6);r.lon=+o.Longitude.toFixed(6)}
  else if(exit){r.lat=+exit[0].toFixed(6);r.lon=+exit[1].toFixed(6)}
  const W=way.map(a=>[a[0]-r.shift,a[1],a[2]]).filter(a=>a[0]>=0&&a[0]<=r.secs+5);
  if(o&&W.length>5){const n=Math.ceil(W.length/500),k=W.filter((a,i)=>i%n===0||i===W.length-1);r.rt=k.map(a=>Math.round(a[0]));r.rx=k.map(a=>+a[1].toFixed(1));r.ry=k.map(a=>+a[2].toFixed(1));if(exit){r.xlat=+exit[0].toFixed(6);r.xlon=+exit[1].toFixed(6);const e=way.at(-1);r.xgap=Math.round(Math.hypot((exit[1]-o.Longitude)*111320*Math.cos(exit[0]*Math.PI/180)-e[1],(exit[0]-o.Latitude)*110574-e[2]))}}
  return r;
}
window.readDive=(name,buf)=>{
  const head=new TextDecoder().decode(buf.slice(0,400));
  if(/<uddf/i.test(head)||/\.uddf$/i.test(name))return uddf(new TextDecoder().decode(buf));
  if(/^\s*[\[{]/.test(head.replace(/^\uFEFF/,'')))return[suunto(new TextDecoder().decode(buf))];
  return[fit(buf)];
};
/* Zip files, as Garmin Connect's "Export original" makes: returns the files inside, and any other file as it was. */
window.unpack=async files=>{const out=[];for(const f of files){if(!/\.zip$/i.test(f.name)){out.push(f);continue}
  try{const u=new Uint8Array(await f.arrayBuffer()),v=new DataView(u.buffer);let e=u.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw 0;
    let p=v.getUint32(e+16,true);const n=v.getUint16(e+10,true);
    for(let i=0;i<n&&v.getUint32(p,true)===0x02014b50;i++){const how=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),skip=v.getUint16(p+30,true)+v.getUint16(p+32,true),at=v.getUint32(p+42,true),name=new TextDecoder().decode(u.subarray(p+46,p+46+nl));p+=46+nl+skip;
      if(name.endsWith('/')||/(^|\/)(\.|__MACOSX)/.test(name))continue;const s=at+30+v.getUint16(at+26,true)+v.getUint16(at+28,true),b=new Blob([u.subarray(s,s+size)]);
      const data=how===0?b:how===8?await new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob():null;if(!data)continue;
      const g=new File([data],name.split('/').pop());g.path=f.name.replace(/\.zip$/i,'')+'/'+name;out.push(g)}}
  catch{f.badZip=1;out.push(f)}}return out};
}
