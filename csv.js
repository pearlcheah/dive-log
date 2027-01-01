/* Reads a list of dives from a CSV file, one dive per row. Column names are matched loosely, so files from other apps work.
   readCsv(text, {dmy, ft}) -> {rows, bad, dmy, dmyAsk, ft, ftAsk}. dmyAsk and ftAsk say the file left that open, so the diver should check. */
{
const split=t=>{const head=t.split(/\r?\n/,1)[0],sep=[',',';','\t'].map(c=>[head.split(c).length,c]).sort((a,b)=>b[0]-a[0])[0][1],out=[];let r=[],c='',q=false;
  for(let i=0;i<t.length;i++){const x=t[i];if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"'&&!c.trim()){q=true;c=''}else if(x===sep){r.push(c.trim());c=''}else if(x==='\n'||x==='\r'){if(x==='\r'&&t[i+1]==='\n')i++;r.push(c.trim());out.push(r);r=[];c=''}else c+=x}
  if(c||r.length){r.push(c.trim());out.push(r)}return out};
/* first match wins, so the more particular names come first */
const MAP=[['no',/^(divenumber|diveno|dive|number|no|nr|id|log|logno|lognumber)$/],['skip',/^(timeout|exittime|endtime|surfaceinterval|airtemp.*|temperatureair.*|tempair.*)$/],
['avg',/(avg|average|mean).*depth|depth.*(avg|average|mean)/],['max',/^(max|maximum|greatest)?depth|max.*depth|depthmax/],
['barIn',/(start|begin|initial|in).*(pressure|bar|psi)$|(pressure|bar|psi).*(start|begin|in)$|^(tank|air)start$|^start(bar|psi)/],['barOut',/(end|final|out).*(pressure|bar|psi)$|(pressure|bar|psi).*(end|out)$|^(tank|air)end$|^end(bar|psi)/],
['mins',/duration|bottomtime|divetime|totaltime|^time(min|mins|minutes)$|^(min|mins|minutes)$|runtime/],['temp',/water.*temp|temp.*water|(min|bottom|low).*temp|^temp/],
['date',/date|^day$|^when$/],['time',/^(time|timein|starttime|entrytime|intime|divestart|start)$/],
['lat',/^lat/],['lon',/^(lon|lng)/],['gps',/^(gps|coordinates?|position)$/],
['center',/cent(er|re)$|^(dive)?(shop|operator|school|resort)(name)?$|cent(er|re)name/],
['area',/^(location|divelocation|region|area|destination|place|island|locationname)$/],['site',/site|^(title|divetitle|divename|name|spot)$/],['country',/country/],
['vis',/^vis/],['cur',/^current/],['o2',/^(o2|oxygen|nitrox|ean|eanx|gas|gasmix|gasmixture|mix)/],['buddy',/budd(y|ies)|partner/],['rating',/rating|feeling|stars/],['species',/species|marinelife|wildlife|sightings|^seen$|animals/],['notes',/note|comment|remark|description/]];
const num=s=>{const m=String(s??'').replace(/(\d),(\d{1,2})(?!\d)/,'$1.$2').replace(/(\d),(?=\d{3})/g,'$1').match(/-?\d+(\.\d+)?/);return m?+m[0]:null};
const mon='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const two=n=>String(n).padStart(2,'0');
const ymd=(y,m,d)=>{if(y<100)y+=y<70?2000:1900;const t=new Date(Date.UTC(y,m-1,d));return y>1940&&y<2100&&t.getUTCMonth()===m-1&&t.getUTCDate()===d?`${y}-${two(m)}-${two(d)}`:null};
const hm=s=>{const m=String(s||'').match(/(\d{1,2})[:.h](\d{2})(?::\d{2})?\s*([ap])?\.?m?/i);if(!m)return null;let h=+m[1];if(m[3])h=h%12+(/p/i.test(m[3])?12:0);return h<24&&+m[2]<60?two(h)+':'+m[2]:null};
const slash=/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})(.*)$/;
const day=(s,dmy)=>{s=String(s).replace(/^'/,'').trim();let m;
  if(m=s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(.*)$/))return[ymd(+m[1],+m[2],+m[3]),hm(m[4])];
  if(m=s.match(slash))return[dmy?ymd(+m[3],+m[2],+m[1]):ymd(+m[3],+m[1],+m[2]),hm(m[4])];
  if(m=s.match(/^(?:[a-z]+,?\s+)?(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3})[a-z]*\.?,?[\s-]+(\d{2,4})(.*)$/i))return[ymd(+m[3],mon.indexOf(m[2].toLowerCase())+1,+m[1]),hm(m[4])];
  if(m=s.match(/^(?:[a-z]+,\s+)?([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})(.*)$/i))return[ymd(+m[3],mon.indexOf(m[1].toLowerCase())+1,+m[2]),hm(m[4])];
  if(/^\d{5}(\.\d+)?$/.test(s)){const t=new Date(Math.round((+s-25569)*864e5)).toISOString();return[t.slice(0,10),s.includes('.')?t.slice(11,16):null]}     // spreadsheet day number
  return[null,null]};
const mins=s=>{s=String(s||'');let m=s.match(/^(\d+):(\d{2}):(\d{2})/);if(m)return+m[1]*60+ +m[2]+(+m[3]>=30?1:0);m=s.match(/^(\d+):(\d{2})/);if(m)return+m[1]<=3?+m[1]*60+ +m[2]:+m[1]+(+m[2]>=30?1:0);m=s.match(/(\d+)\s*h\D*(\d+)?/i);if(m)return+m[1]*60+ +(m[2]||0);const n=num(s);return n==null?null:Math.round(n)};
window.readCsv=(text,o={})=>{
  const T=split(text.replace(/^\uFEFF/,'')),hi=T.findIndex(r=>r.filter(Boolean).length>1);if(hi<0)throw Error('This file is empty.');
  const H=T[hi],cols=[],seen=new Set;
  H.forEach((h,i)=>{const k=h.toLowerCase().replace(/[(\[](.*?)[)\]]/g,(_,u)=>/bar|psi/.test(u)?u:'').replace(/[^a-z0-9]/g,''),f=MAP.find(([n,r])=>r.test(k)&&!(seen.has(n)&&n!=='skip'));const n=f?f[0]:'';if(n)seen.add(n);cols.push({n,h,u:h.toLowerCase(),i})});
  if(!seen.has('date'))throw Error('No date column found. The first row must name the columns.');
  const body=T.slice(hi+1),C=n=>cols.find(c=>c.n===n),g=(r,n)=>{const c=C(n);return c?r[c.i]||'':''};
  // day/month order
  let first=0,second=0,sl=0;for(const r of body){const m=g(r,'date').match(slash);if(m){sl++;if(+m[1]>12)first++;if(+m[2]>12)second++}}
  const dmy=o.dmy??!(second&&!first),dmyAsk=sl>0&&!first&&!second;
  // metres or feet
  const dc=C('max')||C('avg'),said=dc&&(/\b(ft|feet)\b|_ft/.test(dc.u)?'ft':/\b(m|metres?|meters?)\b|_m\b/.test(dc.u)?'m':body.some(r=>/\d\s*(ft|feet|')/i.test(r[dc.i]||''))?'ft':body.some(r=>/\d\s*m/i.test(r[dc.i]||''))?'m':'');
  const ds=dc?body.map(r=>num(r[dc.i])).filter(x=>x>0).sort((a,b)=>a-b):[],ft=o.ft??(said?said==='ft':ds.length>0&&ds[ds.length>>1]>45);
  const rows=[],bad=[],per={};
  const metre=(s,c)=>{const n=num(s);if(n==null)return null;const f=/ft|feet|'/i.test(s)||(!/\dm|\d m/i.test(s)&&ft);return+(f?n*.3048:n).toFixed(1)};
  body.forEach((r,k)=>{
    if(!r.some(Boolean))return;const line=hi+k+2,[d,t0]=day(g(r,'date'),dmy);if(!d){bad.push(`Row ${line}: the date “${g(r,'date').slice(0,30)}” could not be read.`);return}
    const t=hm(g(r,'time'))||t0,x={csv:1,line,max:metre(g(r,'max')),avg:metre(g(r,'avg')),mins:mins(g(r,'mins'))};
    if(t)x.date=d+'T'+t+':00';else{per[d]=(per[d]??-1)+1;x.date=d+'T00:'+two(per[d]%60)+':00';x.notime=true}
    if(x.max!=null&&(x.max<=0||x.max>330)){bad.push(`Row ${line}: max depth ${x.max} m looks wrong, so it was left blank.`);x.max=null}
    const tc=C('temp');if(tc){const s=g(r,'temp'),n=num(s);if(n!=null)x.temp=+(/f\b|fahr/i.test(tc.u.replace(/temp\w*/,''))||/\d\s*°?\s*f/i.test(s)||n>45?(n-32)/1.8:n).toFixed(1)}
    for(const p of['barIn','barOut']){const s=g(r,p),n=num(s);if(n)x[p]=Math.round(/psi/.test(C(p).u)||/psi/i.test(s)||n>400?n/14.5038:n)}
    const o2=g(r,'o2');if(o2)x.o2=/^air$/i.test(o2)?21:(n=>n>0&&n<1?Math.round(n*100):n>=18&&n<=100?n:null)(num(o2));
    const v=g(r,'vis');if(v){const n=num(v),w=v.toLowerCase();x.vis=/1\D*4/.test(C('vis').u)?Math.max(1,Math.min(4,Math.round(n||0)))||null:n!=null?(m=>m<5?1:m<10?2:m<=20?3:4)(/ft|feet/.test(w+C('vis').u)||ft&&!/m/.test(w)?n*.3048:n):/excel|great/.test(w)?4:/good|high/.test(w)?3:/fair|average|ok|medium/.test(w)?2:/poor|bad|low/.test(w)?1:null}
    const c=g(r,'cur').toLowerCase();if(c)x.cur=/no|calm|^0/.test(c)?'None':/strong|ripping|heavy/.test(c)?'Strong':/mod|med|some/.test(c)?'Moderate':/mild|light|slight|weak|low/.test(c)?'Mild':'';
    let la=num(g(r,'lat')),lo=num(g(r,'lon'));const gp=g(r,'gps').match(/(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)/);if(gp){la=+gp[1];lo=+gp[2]}if(la!=null&&lo!=null&&(la||lo)&&Math.abs(la)<=90&&Math.abs(lo)<=180){x.lat=la;x.lon=lo}
    const ra=num(g(r,'rating'));if(ra>0&&ra<=5)x.rating=Math.round(ra);
    for(const p of['site','area','country','center','buddy'])x[p]=g(r,p).slice(0,120);
    x.species=g(r,'species').split(/[;|\n]/).map(s=>s.trim().slice(0,120)).filter(Boolean);
    x.notes=[g(r,'notes'),...cols.filter(c=>!c.n&&c.h&&r[c.i]).map(c=>c.h+': '+r[c.i])].filter(Boolean).join('\n').slice(0,8000);      // anything unrecognised is kept as a note
    for(const q in x)if(x[q]===null||x[q]===''||Number.isNaN(x[q]))delete x[q];
    rows.push(x)});
  return{rows,bad,dmy,dmyAsk,ft,ftAsk:!said&&ds.length>0}};
window.CSV_HEAD=['Date','Time in','Dive site','Location','Country','Max depth (m)','Dive time (min)','Water temp (C)','Visibility (1-4)','Current','Oxygen (%)','Start (bar)','End (bar)','Dive center','Buddy','Rating (1-5)','Species','Notes'];
}
