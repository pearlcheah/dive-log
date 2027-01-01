/* Photos and videos: when and where they were taken, and smaller copies for the log. */
{
window.exif=buf=>{                            // {local:"YYYY-MM-DDTHH:MM:SS", lat, lon} from a JPEG, HEIC or similar
  const u=new Uint8Array(buf),v=new DataView(buf),out={};
  try{
    let t=-1;for(let i=0;i<Math.min(u.length-14,4e5);i++)if(u[i]===0x45&&u[i+1]===0x78&&u[i+2]===0x69&&u[i+3]===0x66&&u[i+4]===0&&u[i+5]===0&&(u[i+6]===0x49&&u[i+7]===0x49||u[i+6]===0x4D&&u[i+7]===0x4D)){t=i+6;break}
    if(t<0)return out;
    const le=u[t]===0x49,S=[0,1,1,2,4,8,1,1,2,4,8];
    const ifd=o=>{const m={},n=v.getUint16(t+o,le);for(let i=0;i<n;i++){const p=t+o+2+i*12,ty=v.getUint16(p+2,le),c=v.getUint32(p+4,le),q=(S[ty]||1)*c>4?t+v.getUint32(p+8,le):p+8;m[v.getUint16(p,le)]={ty,c,q}}return m};
    const str=e=>e&&String.fromCharCode(...u.slice(e.q,e.q+e.c-1)),num=e=>v.getUint32(e.q,le),rat=(e,i)=>v.getUint32(e.q+i*8,le)/(v.getUint32(e.q+i*8+4,le)||1);
    const a=ifd(v.getUint32(t+4,le)),x=a[0x8769]?ifd(num(a[0x8769])):{};
    const s=str(x[0x9003])||str(a[0x132]),m=s&&s.match(/^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d:\d\d)/);if(m&&m[1]>'1990')out.local=`${m[1]}-${m[2]}-${m[3]}T${m[4]}`;
    if(a[0x8825]){const g=ifd(num(a[0x8825]));if(g[2]&&g[4]){const d=e=>rat(e,0)+rat(e,1)/60+rat(e,2)/3600,la=d(g[2])*(str(g[1])==='S'?-1:1),lo=d(g[4])*(str(g[3])==='W'?-1:1);if(la||lo){out.lat=+la.toFixed(5);out.lon=+lo.toFixed(5)}}}
  }catch{}
  return out;
};
window.videoTime=async f=>{                   // creation time in an MP4 or MOV, epoch ms
  try{let p=0;const rd=async(o,n)=>new DataView(await f.slice(o,o+n).arrayBuffer()),nm=d=>String.fromCharCode(...[4,5,6,7].map(i=>d.getUint8(i)));
    let end=f.size;for(let g=0;g<200&&p+16<=end;g++){const d=await rd(p,16),k=nm(d);let n=d.getUint32(0),h=8;if(n===1){n=Number(d.getBigUint64(8));h=16}if(!n)n=end-p;
      if(k==='moov'){end=p+n;p+=h;continue}
      if(k==='mvhd'){const m=await rd(p+h,16),s=m.getUint8(0)?Number(m.getBigUint64(4)):m.getUint32(4);return s>2.9e9?(s-2082844800)*1e3:null}p+=n}}catch{}
  return null;
};
const jpg=(src,w,h,max,q)=>{const k=Math.min(1,max/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);c.getContext('2d').drawImage(src,0,0,c.width,c.height);return new Promise((y,n)=>c.toBlob(b=>b?y(b):n(Error('This picture could not be converted.')),'image/jpeg',q))};
const ev=(el,ok,ms=15000)=>new Promise((y,n)=>{const t=setTimeout(()=>n(Error('timeout')),ms);el.addEventListener(ok,()=>{clearTimeout(t);y()},{once:true});el.addEventListener('error',()=>{clearTimeout(t);n(Error('This file type could not be opened in this browser.'))},{once:true})});
window.shrink=async f=>{const i=new Image(),u=URL.createObjectURL(f);try{const w=ev(i,'load');i.src=u;await w;const W=i.naturalWidth,H=i.naturalHeight;return{full:await jpg(i,W,H,2400,.86),thumb:await jpg(i,W,H,560,.8),w:W,h:H}}finally{URL.revokeObjectURL(u)}};
window.stills=async f=>{const v=document.createElement('video'),u=URL.createObjectURL(f);v.muted=true;v.playsInline=true;v.preload='auto';
  try{const w=ev(v,'loadeddata');v.src=u;v.load();await w;const out=[];for(const k of[.2,.5,.8]){const s=ev(v,'seeked');v.currentTime=(v.duration||1)*k;await s;out.push(await jpg(v,v.videoWidth,v.videoHeight,1600,.85))}
    return{frames:out,thumb:await jpg(v,v.videoWidth,v.videoHeight,560,.8),w:v.videoWidth,h:v.videoHeight}}finally{URL.revokeObjectURL(u)}};
window.toData=async(b,max)=>{const i=new Image(),u=URL.createObjectURL(b);try{const w=ev(i,'load');i.src=u;await w;const j=await jpg(i,i.naturalWidth,i.naturalHeight,max,.8);return await new Promise((y,n)=>{const r=new FileReader;r.onload=()=>y(r.result);r.onerror=n;r.readAsDataURL(j)})}finally{URL.revokeObjectURL(u)}};
window.small=async(f,max)=>{const i=new Image(),u=URL.createObjectURL(f);try{const w=ev(i,'load');i.src=u;await w;const W=i.naturalWidth||max,H=i.naturalHeight||max,k=Math.min(1,max/Math.max(W,H)),c=document.createElement('canvas');c.width=Math.round(W*k);c.height=Math.round(H*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);return await new Promise((y,n)=>c.toBlob(b=>b?y(b):n(Error('This picture could not be converted.')),'image/png'))}finally{URL.revokeObjectURL(u)}}; // keeps transparency
}
