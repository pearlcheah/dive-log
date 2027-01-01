/* DiveMap: a small pan-and-zoom map on canvas, drawn from Natural Earth coastlines. */
{
const S=1e6;
window.toXY=(lat,lon)=>[(lon+180)/360,.5-Math.log(Math.tan(Math.PI/4+Math.max(-84,Math.min(84,lat))*Math.PI/360))/(2*Math.PI)];
window.toLL=(x,y)=>[+(Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI).toFixed(5),+(x*360-180).toFixed(5)];
const geo={},cache=new Map;let bad=0;const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch{return null}};
const load=(k,f)=>geo[k]??=fetch(f).then(r=>{if(!r.ok)throw Error(f);return r.json()});
const shapes=(rows,close)=>rows.map(r=>{const p=new Path2D();let x=r[0],y=r[1],a=x,b=y,c=x,d=y;p.moveTo(x,y);
  for(let i=2;i<r.length;i+=2){x+=r[i];y+=r[i+1];p.lineTo(x,y);a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}
  if(close)p.closePath();return{p,a,b,c,d}});
const built={};
const get=(k,f,close)=>built[k]??=load(k,f).then(r=>shapes(r,close));
window.DiveMap=class{
  constructor(el,{view,onPin,onTap,places=[],line=null,exit=null,sat}={}){
    this.line=line;this.exit=exit;this.maxK=line?1.2e8:4e6;this.sat=sat??store('sat')==='1';
    this.el=el;this.onPin=onPin;this.onTap=onTap;this.places=places;this.pins=[];
    this.v=view||{x:.815,y:.49,k:2200};this.cv=document.createElement('canvas');this.layer=document.createElement('div');this.layer.className='pins';
    this.pr=document.createElement('i');el.replaceChildren(this.cv,this.layer,this.pr);
    const z=document.createElement('div');z.className='zoom';z.innerHTML='<button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out">−</button>';
    z.children[0].onclick=()=>this.zoom(1.8);z.children[1].onclick=()=>this.zoom(1/1.8);
    if(window.SATKEY){const b=document.createElement('button');b.type='button';b.className='satb';b.textContent='Sat';b.setAttribute('aria-label','Satellite pictures');const f=()=>b.setAttribute('aria-pressed',this.sat);b.onclick=()=>{this.sat=!this.sat;store('sat',this.sat?'1':'0');bad=0;f();this.draw()};f();z.append(b)}el.append(z);
    this.ro=new ResizeObserver(()=>this.size());this.ro.observe(el);
    get('lo','land-lo.json',1).then(s=>{this.lo=s;this.draw()}).catch(()=>{this.fail=1;this.draw()});
    get('bd','borders.json',0).then(s=>{this.bd=s;this.draw()}).catch(()=>{});
    load('nm','names.json').then(s=>{this.nm=s;this.draw()}).catch(()=>{});
    this.bind();
  }
  destroy(){this.ro.disconnect()}
  size(){const r=this.el.getBoundingClientRect();if(!r.width)return;this.w=r.width;this.h=r.height;const d=this.d=Math.min(devicePixelRatio||1,2.5);this.cv.width=r.width*d;this.cv.height=r.height*d;if(this.wantLine){this.wantLine=0;this.fitLine()}else if(this.want){const f=this.want;this.want=0;this.fit(f)}else this.draw()}
  clamp(){const v=this.v;v.k=Math.max(Math.max(this.w,this.h)*.9,Math.min(this.maxK,v.k));v.x=Math.max(0,Math.min(1,v.x));v.y=Math.max(.05,Math.min(.95,v.y))}
  zoom(f,px=this.w/2,py=this.h/2){const v=this.v,X=v.x+(px-this.w/2)/v.k,Y=v.y+(py-this.h/2)/v.k;v.k*=f;this.clamp();v.x=X-(px-this.w/2)/v.k;v.y=Y-(py-this.h/2)/v.k;this.draw()}
  fit(pts){if(!pts.length)return;if(!this.w){this.want=pts;return}
    const q=pts.map(p=>toXY(p.lat,p.lon)),xs=q.map(a=>a[0]),ys=q.map(a=>a[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys);
    this.v.x=(a+b)/2;this.v.y=(c+d)/2;this.v.k=Math.min(this.w*.52/Math.max(b-a,1e-9),this.h*.5/Math.max(d-c,1e-9),pts.length>1&&b-a+d-c>1e-6?4e5:45e3);this.clamp();this.draw()}
  fitLine(){if(!this.w){this.wantLine=1;return}const q=[...this.line,...(this.exit?[this.exit]:[])].map(p=>toXY(...p)),xs=q.map(a=>a[0]),ys=q.map(a=>a[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys);this.v={x:(a+b)/2,y:(c+d)/2,k:Math.min(this.w*.7/Math.max(b-a,5e-7),this.h*.62/Math.max(d-c,5e-7))};this.clamp();this.draw()}
  setPins(p){this.pins=p;this.draw()}
  draw(){if(!this.w||this.q)return;this.q=requestAnimationFrame(()=>{this.q=0;this.paint()})}
  paint(){
    const{cv,v,w,h,d}=this,g=cv.getContext('2d'),C=n=>{this.pr.style.color=`var(${n})`;return getComputedStyle(this.pr).color};
    g.setTransform(1,0,0,1,0,0);g.fillStyle=C('--mapsea');g.fillRect(0,0,cv.width,cv.height);
    const s=v.k/S*d,ox=(w/2-v.x*v.k)*d,oy=(h/2-v.y*v.k)*d;
    const A=(v.x-w/2/v.k)*S,B=(v.y-h/2/v.k)*S,X=(v.x+w/2/v.k)*S,Y=(v.y+h/2/v.k)*S,see=o=>o.c>A&&o.a<X&&o.d>B&&o.b<Y;
    if(v.k>9000&&!this.hi&&!this.ask){this.ask=1;get('hi','land-hi.json',1).then(r=>{this.hi=r;this.draw()}).catch(()=>{})}
    const inHi=A>583333&&X<1e6&&B>380000&&Y<620000,land=this.hi&&v.k>9000&&inHi?this.hi:this.lo;
    g.setTransform(s,0,0,s,ox,oy);g.lineJoin='round';
    if(land){const vis=land.filter(see);
      g.strokeStyle=C('--shallow');g.lineWidth=9*d/s;g.globalAlpha=.55;for(const o of vis)g.stroke(o.p);g.globalAlpha=1;
      const all=new Path2D();for(const o of vis)all.addPath(o.p);g.fillStyle=C('--land');g.fill(all,'evenodd');
      if(this.bd){g.strokeStyle=C('--border');g.lineWidth=d/s;for(const o of this.bd)if(see(o))g.stroke(o.p)}}
    g.setTransform(d,0,0,d,0,0);const sat=this.sat&&window.SATKEY&&this.tiles(g,d);g.textAlign='center';g.textBaseline='middle';
    if(this.fail){g.fillStyle='#fff';g.font='15px Figtree,sans-serif';g.fillText('The map could not load. Your pins still work.',w/2,h/2)}
    const used=[],put=(t,x,y,f,c)=>{g.font=f;const m=g.measureText(t).width/2+5;if(x<m||x>w-m||y<10||y>h-8||used.some(u=>Math.abs(u[0]-x)<u[2]+m&&Math.abs(u[1]-y)<17))return 0;used.push([x,y,m]);g.fillStyle=c;g.fillText(t,x,y);return 1};
    const sc=(x,y)=>[(x-v.x)*v.k+w/2,(y-v.y)*v.k+h/2];
    for(const p of this.pins){const[a,b]=sc(...toXY(p.lat,p.lon));used.push([a,b-8,34],[a,b+12,34])}
    if(v.k>6500)for(const p of this.places){const[a,b]=sc(...toXY(p[1],p[2]));if(a>0&&a<w&&b>0&&b<h&&put(p[0],a,b+13,'600 13px Figtree,sans-serif',C('--maptext'))){g.beginPath();g.arc(a,b,3,0,7);g.fill()}}
    if(this.nm&&!sat)for(const[n,x,y,a]of this.nm)if(a*v.k>9e4&&v.k<6e4){const q=sc(x/S,y/S);put(n,q[0],q[1],'500 13px Figtree,sans-serif',C('--landtext'))}
    if(this.line){const L=this.line.map(p=>sc(...toXY(...p)));for(const[c,wd]of[['#021a1fb0',8],['#8ff0e4',4]]){g.strokeStyle=c;g.lineWidth=wd;g.lineCap='round';g.beginPath();L.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke()}
      const tag=(p,t,c)=>{g.beginPath();g.arc(p[0],p[1],7,0,7);g.fillStyle=c;g.fill();g.strokeStyle='#fff';g.lineWidth=2;g.stroke();g.font='600 14px Figtree,sans-serif';g.textAlign='left';g.lineWidth=4;g.strokeStyle='#021a1fcc';g.strokeText(t,p[0]+12,p[1]);g.fillStyle='#fff';g.fillText(t,p[0]+12,p[1])},a=L[0],b=L.at(-1),near=Math.hypot(a[0]-b[0],a[1]-b[1])<34;
      if(this.exit){const q=sc(...toXY(...this.exit));g.setLineDash([4,4]);g.strokeStyle='#fff';g.lineWidth=1.5;g.beginPath();g.moveTo(...b);g.lineTo(...q);g.stroke();g.setLineDash([]);tag(q,'GPS exit','#ffffff88')}
      tag(a,near?'In, out':'In','#37c98b');if(!near)tag(b,'Out','#ffc65c');if(this.cur)tag(sc(...toXY(...this.cur)),'','#ff5470');
      const mpp=40075017*Math.cos((1-2*v.y)*Math.PI/2)/v.k,n=[5,10,20,50,100,200,500,1000,5000,20000].find(n=>n/mpp>50)||1e5;g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.moveTo(14,h-14);g.lineTo(14+n/mpp,h-14);g.stroke();g.textAlign='left';g.fillStyle='#fff';g.font='600 13px Figtree,sans-serif';g.fillText(n<1000?n+' m':n/1000+' km',14,h-27)}
    this.place(sc);
    this.note(sat);
  }
  tiles(g,d){                                 // satellite pictures from Esri, drawn over the coastline, which stays as the fallback
    const{v,w,h}=this,z=Math.max(1,Math.min(18,Math.ceil(Math.log2(v.k*d/256)-.35)));let any=0;
    for(const Z of[...new Set([Math.max(1,z-3),z])]){const n=2**Z,px=v.k/n,a=Math.max(0,Math.floor((v.x-w/2/v.k)*n)),b=Math.min(n-1,Math.floor((v.x+w/2/v.k)*n)),c=Math.max(0,Math.floor((v.y-h/2/v.k)*n)),e=Math.min(n-1,Math.floor((v.y+h/2/v.k)*n));
      for(let y=c;y<=e;y++)for(let x=a;x<=b;x++){const k=Z+'/'+y+'/'+x;let t=cache.get(k);
        if(!t){if(bad>12)continue;t=new Image;cache.set(k,t);t.onload=()=>{bad=0;t.ok=1;this.draw()};t.onerror=()=>{bad++;cache.delete(k);if(bad===3)this.draw()};t.src=`https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/${k}?token=${encodeURIComponent(window.SATKEY)}`;if(cache.size>240)cache.delete(cache.keys().next().value)}
        if(t.ok){any=1;g.drawImage(t,(x/n-v.x)*v.k+w/2,(y/n-v.y)*v.k+h/2,px+.6,px+.6)}}}
    return any}
  note(sat){const t=sat?'Powered by Esri. Sources: Esri, Maxar, Earthstar Geographics, and the GIS User Community':this.sat&&window.SATKEY&&bad>2?'Satellite pictures are not loading. Check your connection or the map key.':'';if(!this.nt){this.nt=document.createElement('div');this.nt.className='credit';this.el.append(this.nt)}if(this.nt.textContent!==t)this.nt.textContent=t}
  place(sc){                                  // pins that would overlap become one numbered pin
    const gs=[];
    for(const p of this.pins){const[x,y]=sc(...toXY(p.lat,p.lon));const c=gs.find(c=>Math.hypot(c.x-x,c.y-y)<40);if(c){c.list.push(p);c.n+=p.n||1}else gs.push({x,y,list:[p],n:p.n||1})}
    const key=gs.map(c=>c.list.map(p=>p.id+':'+(p.n||1)+(p.img||'')).join()).join('|');
    if(key!==this.key){this.key=key;this.layer.replaceChildren(...gs.map(c=>{const b=document.createElement('button');b.type='button';b.className='pin';
      const im=c.list.find(p=>p.img);if(im){b.classList.add('ph');b.style.backgroundImage=`url("${im.img}")`}
      if(c.n>1){const s=document.createElement('span');s.textContent=c.n;b.append(s)}
      b.setAttribute('aria-label',c.list.map(p=>p.name||'Dive site').slice(0,3).join(', ')+', '+c.n+(c.n>1?' dives':' dive'));
      b.onclick=()=>{if(this.moved)return;if(c.list.length>1&&this.v.k<2e6)this.fit(c.list);this.onPin?.(c.list)};return b}))}
    gs.forEach((c,i)=>{const b=this.layer.children[i];b.style.transform=`translate(${c.x}px,${c.y}px) translate(-50%,-50%)`;b.hidden=c.x<-30||c.y<-30||c.x>this.w+30||c.y>this.h+30});
  }
  bind(){
    const P=new Map(),e=this.el;let d0=0,sx,sy;const at=t=>{const r=e.getBoundingClientRect();return[t.clientX-r.left,t.clientY-r.top]};
    e.addEventListener('pointerdown',t=>{if(t.target.closest('.zoom'))return;P.set(t.pointerId,at(t));if(P.size===1){[sx,sy]=at(t);this.moved=false}d0=0});
    addEventListener('pointermove',t=>{if(!P.has(t.pointerId))return;const o=P.get(t.pointerId),n=at(t);P.set(t.pointerId,n);
      if(P.size===1){if(!this.moved&&Math.hypot(n[0]-sx,n[1]-sy)<6)return;this.moved=true;this.v.x-=(n[0]-o[0])/this.v.k;this.v.y-=(n[1]-o[1])/this.v.k;this.clamp();this.draw()}
      else if(P.size===2){const[a,b]=[...P.values()],q=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d0)this.zoom(q/d0,(a[0]+b[0])/2,(a[1]+b[1])/2);d0=q;this.moved=true}});
    const up=t=>{if(!P.delete(t.pointerId))return;d0=0;if(!P.size&&!this.moved&&t.type==='pointerup'&&this.onTap&&!t.target.closest('.pin,.zoom')){const[x,y]=at(t);this.onTap(...toLL(this.v.x+(x-this.w/2)/this.v.k,this.v.y+(y-this.h/2)/this.v.k))}};
    addEventListener('pointerup',up);addEventListener('pointercancel',up);
    e.addEventListener('wheel',t=>{t.preventDefault();this.zoom(Math.exp(-t.deltaY*.002),...at(t))},{passive:false});
  }
};
}
