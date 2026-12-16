globalThis.SMNProfiles={create({api,local,onData,onPersist=()=>{},schedule=setTimeout,cancel=clearTimeout,now=Date.now}){
 let stopped=false,remoteAvailable=true,timer,refreshing=null,favoriteKeys=new Set();
 const pending=new Map(),records=new Map(),inFlight=new Map();
 const unavailable=e=>['operation_not_allowed','managed_profile_required'].includes(e?.code||e?.message);
 const key=p=>p.kind+':'+p.key;
 // Title-only movie and series references are written by DNS, never promoted
 // to real checkpoints by clients or sent back from an older local cache.
 const writable=p=>p.kind!=='preference'||['audio','subtitle','lastLive'].includes(p.key);
 const newer=(p,old)=>!old||p.updatedAt>old.updatedAt||(p.updatedAt===old.updatedAt&&p.deleted&&!old.deleted);
 // Seed immediately so edits made before initial hydration are already current.
 for(const p of local())if(newer(p,records.get(key(p))))records.set(key(p),p);
 function merge(rows){
  if(!Array.isArray(rows))throw Error('invalid_profile_response');
  for(const p of rows){
   const k=key(p);
   if(!newer(p,records.get(k)))continue;
   records.set(k,p);
   // An offline edit superseded by another device must not be retried.
   pending.delete(k);
  }
  onData([...records.values()]);
 }
 function retry(delay){
  cancel(timer);
  if(!stopped&&remoteAvailable&&pending.size)timer=schedule(()=>flush(),delay);
 }
 function queue(p){
  if(stopped)return;
  records.set(key(p),p);pending.set(key(p),p);
  onPersist([...records.values()]);retry(1200);
 }
 function edit(p){
  const previous=records.get(key(p));
  const stamp=now();
  queue({...p,updatedAt:previous?.updatedAt>=stamp&&previous.updatedAt-stamp<1000?previous.updatedAt+1:stamp});
 }
 function send(batch){
  const request=(async()=>{
   try{
    const response=await api('profile_patch',{patches:batch});
    if(stopped)return false;
    merge(response.records);
    for(const p of batch)if(pending.get(key(p))===p)pending.delete(key(p));
    return true;
   }catch(e){
    if(unavailable(e))remoteAvailable=false;
    // A deployment without lastLive must still accept ordinary progress.
    if(e?.message==='invalid_profile'&&batch.length===1&&batch[0].key==='lastLive'&&pending.get(key(batch[0]))===batch[0])pending.delete(key(batch[0]));
    return false;
   }
  })().finally(()=>{for(const p of batch)inFlight.delete(p)});
  for(const p of batch)inFlight.set(p,request);
  return request;
 }
 async function flush({urgent=false}={}){
  if(stopped||!remoteAvailable)return false;
  cancel(timer);
  while(pending.size||inFlight.size){
   // Leaving the page cannot wait for an older acknowledgement before dispatching
   // the most recent position. Acknowledgements only clear the exact row sent.
   const requests=new Set(inFlight.values());
   if(!requests.size||urgent){
    const rows=[...pending.values()].filter(p=>!inFlight.has(p));
    if(urgent)rows.sort((a,b)=>b.updatedAt-a.updatedAt);
    const live=rows.find(p=>p.kind==='preference'&&p.key==='lastLive');
    if(live)requests.add(send([live]));
    const batch=rows.filter(p=>p!==live).slice(0,40);
    if(batch.length)requests.add(send(batch));
   }
   const results=await Promise.all(requests);
   if(stopped)return false;
   if(results.includes(false)){retry(15000);return false}
  }
  return true;
 }
 const initial=Promise.resolve().then(async()=>{
  if(stopped)return false;
  try{
   merge([]);
   const response=await api('profile_get');if(stopped)return false;
   const remote=new Map(response.records.map(p=>[key(p),p]));
   merge(response.records);
   for(const p of records.values())if(writable(p)&&newer(p,remote.get(key(p))))pending.set(key(p),p);
   return await flush();
  }catch(e){
   if(unavailable(e))remoteAvailable=false;
   if(!stopped)for(const p of records.values())if(writable(p))pending.set(key(p),p);
   retry(15000);return false;
  }
 });
 async function refresh(){
  await initial;
  if(stopped||!remoteAvailable)return false;
  const saved=await flush();
  if(stopped||!remoteAvailable)return false;
  try{
   const response=await api('profile_get');if(stopped)return false;
   merge(response.records);
   return saved;
  }catch(e){if(unavailable(e))remoteAvailable=false;return false}
 }
 return {
  initial,flush,
  refresh(){return refreshing ||= refresh().finally(()=>{refreshing=null})},
  favorites(rows){const next=new Set(rows.map(p=>p.key));for(const old of favoriteKeys)if(!next.has(old))edit({kind:'favorite',key:old,deleted:true});for(const p of rows)if(!favoriteKeys.has(p.key))edit({...p,kind:'favorite'});favoriteKeys=next},
  rememberFavorites(rows){favoriteKeys=new Set(rows.map(p=>p.key))},
  progress(p){edit({...p,kind:'progress'})},
  removeProgress(reference){edit(typeof reference==='string'?{kind:'progress',key:reference,deleted:true}:{...reference,kind:'progress',deleted:true,completed:true})},
  lastLive({server,id}){edit({kind:'preference',key:'lastLive',type:'live',server,id});if(!stopped)onData([...records.values()])},
  preference(name,value){edit({kind:'preference',key:name,value})},
  preferenceValue(name){const p=records.get('preference:'+name);return p&&!p.deleted?p.value:null},
  stop(){stopped=true;cancel(timer);pending.clear();records.clear()}
 };
}};
