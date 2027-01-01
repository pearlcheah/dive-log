/* Species lookup with reference photos, from iNaturalist (api.inaturalist.org). Needs internet.
   iNaturalist asks for about one request a second, so requests wait their turn. Only openly licensed photos are used, always with credit. */
{
const API='https://api.inaturalist.org/v1/',cache=new Map;let turn=Promise.resolve(),last=0;
const get=(path,p)=>{const u=API+path+'?'+new URLSearchParams(p);if(cache.has(u))return cache.get(u);
  const r=turn.then(async()=>{const w=last+1100-Date.now();if(w>0)await new Promise(y=>setTimeout(y,w));last=Date.now();let a;try{a=await fetch(u)}catch{throw{code:'offline'}}if(a.status===429)throw{code:'busy'};if(!a.ok)throw{code:'http'};return a.json()});
  turn=r.catch(()=>{});cache.set(u,r);r.catch(()=>cache.delete(u));return r};
const OK=/^https:\/\/(inaturalist-open-data\.s3\.amazonaws\.com|static\.inaturalist\.org)\/photos\/\d+\/[a-z]+\.(jpe?g|png|gif)(\?\d+)?$/i;
const size=(u,s)=>String(u||'').replace(/\/(square|small|medium|large|original|thumb)\./,'/'+s+'.');
const photo=p=>{const u=p&&(p.medium_url||p.url||p.square_url);return p&&p.license_code&&OK.test(size(u,'medium'))?{url:size(u,'medium'),small:size(u,'square'),by:String(p.attribution||'').slice(0,300)}:null};
/* group names as used in the log, with their iNaturalist numbers */
const IDS={'Nudibranchs and slugs':[47113,49784,775804,495793,775833,47801],'Fish':[47178],'Sharks and rays':[47273],'Crustaceans':[85493],'Octopus, squid and cuttlefish':[47459],'Turtles and sea snakes':[372234],'Corals and anemones':[47533],'Mammals':[152871]};
const groupOf=t=>{const a=new Set([t.id,...(Array.isArray(t.ancestor_ids)?t.ancestor_ids:[])]);for(const[g,l]of Object.entries(IDS))if(l.some(i=>a.has(i)))return g;return{Reptilia:'Turtles and sea snakes',Mammalia:'Mammals',Actinopterygii:'Fish'}[t.iconic_taxon_name]||'Other'};
const LAND=new Set(['Aves','Plantae','Fungi','Insecta','Arachnida','Amphibia']);
const clean=(t,n)=>({id:+t.id,sci:String(t.name||'').slice(0,120),common:String(t.preferred_common_name||'').slice(0,120),rank:String(t.rank||''),group:groupOf(t),pic:photo(t.default_photo),n:n??null});
window.Lookup={
  ok:u=>OK.test(u||''),groups:Object.keys(IDS),
  search:async q=>((await get('taxa/autocomplete',{q,per_page:24,is_active:'true',locale:'en'})).results||[]).filter(t=>!LAND.has(t.iconic_taxon_name)).map(t=>clean(t)),
  near:async(g,lat,lon)=>((await get('observations/species_counts',{taxon_id:IDS[g].join(),lat:(+lat).toFixed(1),lng:(+lon).toFixed(1),radius:100,quality_grade:'research',per_page:60,locale:'en'})).results||[]).filter(r=>r.taxon).map(r=>clean(r.taxon,r.count)),      // place rounded to about 10 km
  photos:async id=>{const t=(await get('taxa/'+id,{locale:'en'})).results?.[0];const l=[t?.default_photo,...(t?.taxon_photos||[]).map(x=>x.photo)].map(photo).filter(Boolean);return l.filter((p,i)=>l.findIndex(q=>q.url===p.url)===i).slice(0,8)}
};
}
