/* Route3D: the dive path in three dimensions, drawn on canvas. Drag to turn, pinch or wheel to zoom.
   pts: [{t,x,y,z}] with x east, y north, z depth, all in metres. */
{
const mix=(a,b,f)=>a.map((v,i)=>Math.round(v+(b[i]-v)*f));
window.Route3D=class{
  constructor(el,{pts,exit,photos=[],onPhoto}){
    Object.assign(this,{el,pts,exit,photos,yaw:-.6,pitch:.55,zoomed:1,stretch:true,cur:null});
    this.cv=document.createElement('canvas');el.replaceChildren(this.cv);
    this.dots=photos.map(p=>{const b=document.createElement('button');b.type='button';b.className='dot sm';b.style.backgroundImage=`url("${p.img}")`;b.setAttribute('aria-label','Photo at '+p.z+' metres');b.onclick=()=>{if(!this.moved)onPhoto(p.id)};el.append(b);return b});
    const X=pts.map(p=>p.x),Y=pts.map(p=>p.y);if(exit){X.push(exit.x);Y.push(exit.y)}
    this.x0=Math.min(...X);this.x1=Math.max(...X);this.y0=Math.min(...Y);this.y1=Math.max(...Y);this.deep=Math.max(...pts.map(p=>p.z),1);
    this.R=Math.max(8,Math.hypot(this.x1-this.x0,this.y1-this.y0)/2);
    this.ex=Math.max(1,Math.min(8,Math.round(this.R*.8/this.deep*2)/2));
    this.ro=new ResizeObserver(()=>this.draw());this.ro.observe(el);this.bind();this.draw();
  }
  destroy(){this.ro.disconnect();this.dead=1}
  view(p){this.pitch=p;this.zoomed=1;if(p<.1)this.yaw=0;if(p>1.4)this.yaw=0;this.draw()}
  at(t){const P=this.pts;if(t<=P[0].t)return P[0];let i=P.findIndex(p=>p.t>=t);if(i<0)return P.at(-1);if(!i)return P[0];const a=P[i-1],b=P[i],f=(t-a.t)/((b.t-a.t)||1);return{t,x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f}}
  draw(){if(this.q||this.dead)return;this.q=requestAnimationFrame(()=>{this.q=0;this.paint()})}
  paint(){
    const W=this.el.clientWidth,H=this.el.clientHeight;if(!W)return;const d=Math.min(devicePixelRatio||1,2.5),cv=this.cv,g=cv.getContext('2d');
    if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d)}
    g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,H);
    const ex=this.stretch?this.ex:1,cx=(this.x0+this.x1)/2,cy=(this.y0+this.y1)/2,hz=this.deep*ex/2,s=Math.sin(this.pitch),c=Math.cos(this.pitch),cs=Math.cos(this.yaw),sn=Math.sin(this.yaw);
    const k=Math.min(W*.41/this.R,H*.4/(this.R*s+hz*c))*this.zoomed;
    const P=(x,y,z)=>{const a=(x-cx)*cs-(y-cy)*sn,b=(x-cx)*sn+(y-cy)*cs,h=hz-z*ex;return[W/2+a*k,H/2-(b*s+h*c)*k,b*c-h*s]};
    const line=(a,b,col,w)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()};
    const nice=[1,2,5,10,20,50,100,200,500].find(n=>n*9>=this.R*2)||1000,gx0=Math.floor(this.x0/nice-.5)*nice,gx1=Math.ceil(this.x1/nice+.5)*nice,gy0=Math.floor(this.y0/nice-.5)*nice,gy1=Math.ceil(this.y1/nice+.5)*nice;
    for(const[z,col]of[[this.deep,'#ffffff1f'],[0,'#7fe0da2e']]){for(let x=gx0;x<=gx1;x+=nice)line(P(x,gy0,z),P(x,gy1,z),col,1);for(let y=gy0;y<=gy1;y+=nice)line(P(gx0,y,z),P(gx1,y,z),col,1)}
    const Q=this.pts.map(p=>P(p.x,p.y,p.z)),T=this.pts.map(p=>P(p.x,p.y,0)),F=this.pts.map(p=>P(p.x,p.y,this.deep));
    g.strokeStyle='#00000059';g.lineWidth=3;g.beginPath();F.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();
    const col=z=>mix([169,246,232],[78,120,255],Math.min(1,z/this.deep)).join(),ord=[];for(let i=1;i<Q.length;i++)ord.push([Q[i-1][2]+Q[i][2],i]);ord.sort((a,b)=>b[0]-a[0]);
    g.lineCap='round';
    for(const[,i]of ord){const a=Q[i-1],b=Q[i],r=col((this.pts[i].z+this.pts[i-1].z)/2);
      g.fillStyle=`rgba(${r},.13)`;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(T[i][0],T[i][1]);g.lineTo(T[i-1][0],T[i-1][1]);g.fill();
      line(a,b,`rgb(${r})`,4)}
    g.font='600 13px Figtree,sans-serif';g.textBaseline='middle';
    const tag=(p,t,c,dx=10)=>{g.fillStyle=c;g.beginPath();g.arc(p[0],p[1],6,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=2;g.stroke();g.textAlign=dx<0?'right':'left';g.lineWidth=4;g.strokeStyle='#021a1fcc';g.strokeText(t,p[0]+dx,p[1]);g.fillStyle='#fff';g.fillText(t,p[0]+dx,p[1])};
    if(this.pitch<1.4){const a=P(gx0,gy0,0),b=P(gx0,gy0,this.deep);line(a,b,'#ffffff66',1);g.textAlign='right';g.fillStyle='#fff';const st=this.deep>30?10:this.deep>12?5:2;let last=-99;for(let z=0;z<=this.deep;z+=st){const q=P(gx0,gy0,z);if(Math.abs(q[1]-last)<15)continue;last=q[1];g.fillText(z+(z?'':' m'),Math.max(26,q[0]-6),q[1])}}
    const e=Q.at(-1),near=Math.hypot(e[0]-Q[0][0],e[1]-Q[0][1])<34;tag(Q[0],near?'In, out':'In','#37c98b',Q[0][0]>W-70?-10:10);if(!near)tag(e,'Out','#ffc65c',e[0]>W-70?-10:10);
    if(this.exit){const q=P(this.exit.x,this.exit.y,0);g.setLineDash([4,4]);line(T.at(-1),q,'#ffffff99',1.5);g.setLineDash([]);tag(q,'GPS exit','#ffffff66',q[0]>W-80?-10:10)}
    {const o=[W-30,H-32],nx=-sn,ny=-cs*Math.max(.35,s),l=Math.hypot(nx,ny)||1;line([o[0]-nx/l*13,o[1]-ny/l*13],[o[0]+nx/l*13,o[1]+ny/l*13],'#fff',2);g.textAlign='center';g.fillStyle='#fff';g.fillText('N',o[0]+nx/l*22,o[1]+ny/l*22)}
    g.textAlign='left';g.fillStyle='#cfe6e4';g.fillText(`Grid ${nice} m${ex>1?`, depth stretched ${ex}×`:''}`,12,H-14);
    this.photos.forEach((p,i)=>{const a=this.at(p.t),q=P(a.x,a.y,a.z),b=this.dots[i];b.style.left=q[0]+'px';b.style.top=q[1]-26+'px';b.hidden=q[0]<8||q[0]>W-8||q[1]<20||q[1]>H;line(q,[q[0],q[1]-12],'#fff',2)});
    if(this.cur!=null){const a=this.at(this.cur),q=P(a.x,a.y,a.z);line(q,P(a.x,a.y,0),'#ff547088',1.5);line(q,P(a.x,a.y,this.deep),'#ff547088',1.5);g.fillStyle='#ff5470';g.beginPath();g.arc(q[0],q[1],8,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=3;g.stroke()}
  }
  bind(){
    const A=new Map,e=this.el;let d0=0;
    e.addEventListener('pointerdown',t=>{if(!A.size)this.moved=false;A.set(t.pointerId,[t.clientX,t.clientY]);d0=0;this.sx=t.clientX;this.sy=t.clientY});
    const mv=t=>{if(this.dead){removeEventListener('pointermove',mv);return}const o=A.get(t.pointerId);if(!o)return;const n=[t.clientX,t.clientY];A.set(t.pointerId,n);
      if(A.size===1){if(!this.moved&&Math.hypot(n[0]-this.sx,n[1]-this.sy)<5)return;this.moved=true;this.yaw-=(n[0]-o[0])*.009;this.pitch=Math.max(0,Math.min(Math.PI/2,this.pitch+(n[1]-o[1])*.008))}
      else{const[a,b]=[...A.values()],q=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d0)this.zoomed=Math.max(.6,Math.min(8,this.zoomed*q/d0));d0=q;this.moved=true}this.draw()};
    const up=t=>{A.delete(t.pointerId);d0=0;if(this.dead){removeEventListener('pointerup',up);removeEventListener('pointercancel',up)}};
    addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);
    e.addEventListener('wheel',t=>{t.preventDefault();this.zoomed=Math.max(.6,Math.min(8,this.zoomed*Math.exp(-t.deltaY*.002)));this.draw()},{passive:false});
  }
};
}
