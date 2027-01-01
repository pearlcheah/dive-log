/* Draws share pictures on a canvas. Everything happens on this device; nothing is uploaded.
   drawCard(canvas, c): c.kind 'dive' or 'log', c.w and c.h in pixels, c.pics loaded images, c.fx and c.fy where to centre a cropped photo (0 to 1). */
{
const H='"Familjen Grotesk",system-ui,sans-serif',B='Figtree,system-ui,sans-serif';
const fit=(g,t,max,px,font,min=30)=>{let s=px;do{g.font=font(s)}while(g.measureText(t).width>max&&(s-=2)>min);if(g.measureText(t).width>max){while(t.length>3&&g.measureText(t+'…').width>max)t=t.slice(0,-1);t=t.trimEnd()+'…'}return[t,s]};
const cover=(g,i,x,y,w,h,fx=.5,fy=.5)=>{const W=i.naturalWidth||i.width,Q=i.naturalHeight||i.height,k=Math.max(w/W,h/Q),sw=w/k,sh=h/k;g.drawImage(i,(W-sw)*fx,(Q-sh)*fy,sw,sh,x,y,w,h)};
const shape=d=>d.pt?.length?[d.pt,d.pd]:[[0,.08,.7,.84,.93,1],[0,1,.8,.25,.25,0].map(v=>v*(d.max||10))];
const path=(g,d,x,y,w,h,deep)=>{const[t,p]=shape(d),T=t.at(-1)||1;g.beginPath();g.moveTo(x,y);t.forEach((v,i)=>g.lineTo(x+v/T*w,y+p[i]/deep*h));g.lineTo(x+w,y)};
const sea=(g,c)=>{const q=g.createLinearGradient(0,0,0,c.h);q.addColorStop(0,c.sea);q.addColorStop(1,'#021a22');g.fillStyle=c.sea;g.fillRect(0,0,c.w,c.h);g.fillStyle=q;g.fillRect(0,0,c.w,c.h)};
const shade=(g,c,a,b)=>{let q=g.createLinearGradient(0,0,0,c.h*.36);q.addColorStop(0,`rgba(2,22,28,${a})`);q.addColorStop(1,'rgba(2,22,28,0)');g.fillStyle=q;g.fillRect(0,0,c.w,c.h*.36);q=g.createLinearGradient(0,c.h*.42,0,c.h);q.addColorStop(0,'rgba(2,22,28,0)');q.addColorStop(.55,`rgba(2,22,28,${b})`);q.addColorStop(1,`rgba(2,22,28,${b})`);g.fillStyle=q;g.fillRect(0,c.h*.42,c.w,c.h*.58)};
const figures=(g,l,x,y,w)=>{const n=l.length,cw=w/n;l.forEach(([v,t],i)=>{g.fillStyle='#fff';const[a]=fit(g,v,cw-46,n>3?74:92,s=>`700 ${s}px ${H}`);g.fillText(a,x+i*cw,y);g.fillStyle='rgba(255,255,255,.82)';const[b]=fit(g,t,cw-20,34,s=>`500 ${s}px ${B}`,24);g.fillText(b,x+i*cw,y+48)})};
window.drawCard=(cv,c)=>{
  cv.width=c.w;cv.height=c.h;const g=cv.getContext('2d'),tall=c.h>1500,L=80,W=c.w-160,top=tall?270:104,low=c.h-(tall?300:84);g.textBaseline='alphabetic';g.textAlign='left';g.lineJoin='round';
  sea(g,c);
  if(c.kind==='dive'){
    const d=c.dive,p=c.pics[0];if(p){cover(g,p,0,0,c.w,c.h,c.fx,c.fy);shade(g,c,.62,.84)}
    g.fillStyle='#fff';let[t,s]=fit(g,c.title,W,112,s=>`700 ${s}px ${H}`,54);g.fillText(t,L,top+s*.75);let y=top+s*.75+62;
    if(c.sub){g.fillStyle='rgba(255,255,255,.92)';[t]=fit(g,c.sub,W,42,s=>`500 ${s}px ${B}`,28);g.fillText(t,L,y)}
    y=low;g.fillStyle='rgba(255,255,255,.75)';g.font=`600 32px ${B}`;g.fillText(c.name,L,y);y-=76;
    if(c.seen){g.fillStyle='#fff';[t]=fit(g,c.seen,W,42,s=>`600 ${s}px ${B}`,30);g.fillText(t,L,y);y-=92}else y-=10;
    figures(g,c.figs,L,y-48,W);y-=190;
    const ph=p?(tall?250:190):Math.max(240,y-(top+230)),py=y-ph,deep=Math.max(...shape(d)[1],1);
    path(g,d,L,py,W,ph,deep);const q=g.createLinearGradient(0,py,0,py+ph);q.addColorStop(0,'rgba(140,232,224,.25)');q.addColorStop(1,'rgba(140,232,224,.62)');g.fillStyle=q;g.fill();
    const[tt,pp]=shape(d),T=tt.at(-1)||1;g.beginPath();tt.forEach((v,i)=>g.lineTo(L+v/T*W,py+pp[i]/deep*ph));g.strokeStyle='#fff';g.lineWidth=6;if(!d.pt?.length)g.setLineDash([22,16]);g.stroke();g.setLineDash([]);      // dashed: drawn from depth and time only
    const m=pp.indexOf(Math.max(...pp));g.beginPath();g.arc(L+tt[m]/T*W,py+ph,13,0,7);g.fillStyle=c.coral;g.fill();g.strokeStyle='#fff';g.lineWidth=5;g.stroke();
    return}
  g.fillStyle='rgba(255,255,255,.9)';let[t]=fit(g,c.label,W,54,s=>`600 ${s}px ${B}`,34);g.fillText(t,L,top+40);
  const big=tall?300:210;g.fillStyle='#fff';g.font=`700 ${big}px ${H}`;const n=String(c.count),nw=g.measureText(n).width,by=top+70+big*.74;g.fillText(n,L-8,by);
  g.font=`700 ${tall?104:80}px ${H}`;g.fillText(c.count===1?'dive':'dives',L+nw+16,by);
  let y=low;g.fillStyle='rgba(255,255,255,.75)';g.font=`600 32px ${B}`;g.fillText(c.name,L,y);y-=76;
  if(c.seen){g.fillStyle='#fff';[t]=fit(g,c.seen,W,42,s=>`600 ${s}px ${B}`,30);g.fillText(t,L,y);y-=92}else y-=10;
  const rows=[];for(let i=0;i<c.figs.length;i+=3)rows.push(c.figs.slice(i,i+3));while(rows.length){const r=rows.pop();while(r.length<3&&c.figs.length>3)r.push(['','']);figures(g,r,L,y-48,W);y-=170}
  const ay=by+56,ah=y+10-ay,P=c.pics;
  if(P.length){const G=12,x=0,w=c.w;                 // photos run edge to edge
    const put=(i,a,b,q,z)=>cover(g,P[i],a,b,q,z);
    if(P.length===1)put(0,x,ay,w,ah);
    else if(P.length===2){put(0,x,ay,(w-G)/2,ah);put(1,(w+G)/2,ay,(w-G)/2,ah)}
    else if(P.length===3){const z=ah*.6;put(0,x,ay,w,z);put(1,x,ay+z+G,(w-G)/2,ah-z-G);put(2,(w+G)/2,ay+z+G,(w-G)/2,ah-z-G)}
    else{const z=ah*.58,q=(w-G*(P.length-2))/(P.length-1);put(0,x,ay,w,z);for(let i=1;i<P.length;i++)put(i,(i-1)*(q+G),ay+z+G,q,ah-z-G)}
  }else{const l=c.dives.slice(-60),deep=Math.max(...l.map(d=>Math.max(...shape(d)[1])),1),T=Math.max(...l.map(d=>d.pt?.length?d.pt.at(-1):(d.mins||40)*60));          // every dive laid over the others, to one scale
    for(const d of l){const w=c.w*((d.pt?.length?d.pt.at(-1):(d.mins||40)*60)/T);path(g,d,0,ay,w,ah,deep);g.fillStyle=`rgba(140,232,224,${Math.max(.05,.4/Math.sqrt(l.length))})`;g.fill();g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=2.5;g.stroke()}
    const d=l.reduce((a,b)=>(b.max||0)>(a.max||0)?b:a),[tt,pp]=shape(d),m=pp.indexOf(Math.max(...pp)),w=c.w*((d.pt?.length?d.pt.at(-1):(d.mins||40)*60)/T);g.beginPath();g.arc(tt[m]/(tt.at(-1)||1)*w,ay+pp[m]/deep*ah,13,0,7);g.fillStyle=c.coral;g.fill();g.strokeStyle='#fff';g.lineWidth=5;g.stroke()}
};
}
