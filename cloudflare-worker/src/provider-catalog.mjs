import {referenceIds} from './catalog-references.mjs';
import {CATALOG_LIST_FRESH_MS,CATALOG_SNAPSHOT_MAX_BYTES,encodeCatalog,decodeCatalog} from './catalog-cache.mjs';
import {moviePermissionRows} from './content-permissions.mjs';
import {countSeriesEpisodes} from './xtream-series.mjs';
import {selectCatalogDetail} from './catalog-detail-race.mjs';
import {readProviderJSON} from './provider-request.mjs';
const catalogs = new WeakMap();
const MAX_CACHE_BYTES = 16 * 1024 * 1024;
export const CATALOG_FETCH_MS=8000;
const encoder = new TextEncoder();
export async function fingerprint(secret, value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value))), x=>x.toString(16).padStart(2,'0')).join('');
}

// Responses from the provider can contain credentials and direct playback URLs.
export function publicMetadata(value, credentials) {
  if (Array.isArray(value)) return value.map(item=>publicMetadata(item, credentials));
  if (value && typeof value === 'object') {
    const output = {};
    for (const [key, item] of Object.entries(value)) {
      if (['direct_source','stream_url','stream_source','source','url','username','password','user_info','server_info','custom_sid','_server'].includes(key)) continue;
      output[key] = publicMetadata(item, credentials);
    }
    return output;
  }
  if (typeof value === 'string' && /^(?:https?:)?\/\//i.test(value)) {
    let url; try {url = new URL(value, credentials.origin)} catch {return ''}
    if (url.origin === credentials.origin || url.username || url.password || /(?:username|password)=/i.test(url.search) || /\/(?:movie|live|series)\//.test(url.pathname)) return '';
    for (const secret of [credentials.username, credentials.password]) if (secret && (value.includes(secret) || value.includes(encodeURIComponent(secret)))) return '';
  }
  return value;
}

const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const providerRejectedReply=raw=>raw?.error||raw?.user_info&&String(raw.user_info.auth)!=='1';
export function validProviderReply(action,raw){
  if(providerRejectedReply(raw))return false;
  if(action==='get_series_info')return object(raw)&&(raw.info===undefined||object(raw.info)||Array.isArray(raw.info)&&raw.info.length===0)&&(object(raw.episodes)||Array.isArray(raw.episodes));
  if(action==='get_vod_info')return object(raw)&&object(raw.movie_data);
  return true;
}

class SeriesCatalogError extends Error {
  constructor(code) {
    super(code);
    this.status=code==='series_catalog_timeout'?504:502;
  }
}

function seriesSourceFailure(error,signal) {
  if(error?.message==='provider_validation_timeout'||error?.name==='TimeoutError'||signal.reason?.name==='TimeoutError')return 'series_catalog_timeout';
  return error?.failureCode==='invalid_reply'?'series_catalog_invalid_reply':'series_catalog_unavailable';
}

export function createProviderCatalog(deps, env, ctx,{timeoutMs=CATALOG_FETCH_MS,hedgeMs=750,cacheReadMs=500,catalogCost}={}) {
  // One deadline covers configuration, optional snapshots and source reads.
  // A cached hit may still be returned after that budget; it starts no traffic.
  const budget=Math.min(CATALOG_FETCH_MS,Math.max(1,timeoutMs)),cacheBudget=Math.max(1,Math.min(cacheReadMs,budget/4));
  let deadline,configuration;
  const start=()=>deadline??=Date.now()+budget;
  const readResponse=async(operation,consume,cap=budget)=>{
    start();const remaining=Math.min(cap,deadline-Date.now());if(remaining<=0)throw Error('catalog_timeout');
    const controller=new AbortController();let timer;
    const work=Promise.resolve().then(operation).then(response=>{
      if(controller.signal.aborted){void response.body?.cancel().catch(()=>{});throw Error('catalog_timeout')}
      // Aborting the consumer also cancels a stalled cache body/decompression.
      const body=response.body?.pipeThrough(new TransformStream(),{signal:controller.signal});
      return consume(new Response(body,{status:response.status,headers:response.headers}));
    });
    try{return await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('catalog_timeout'))},remaining)})])}
    finally{clearTimeout(timer);controller.abort()}
  };
  const scopeForRequest=()=>configuration??=readResponse(()=>deps.directory(env,'/providers'),async response=>{
    if(!response.ok)throw Error('provider_unavailable');
    const providers=await response.json();if(!providers.length)throw Error('provider_not_configured');
    return fingerprint(env.TICKET_SECRET,JSON.stringify(providers.map(p=>[p.source,p.origin,p.url,p.encrypted])));
  });
  const readSaved=(key,detail=false)=>readResponse(()=>deps.registry(env,'/xtream-cache-get',{key,...(detail?{kind:'detail'}:{})}),async response=>{
    if(!response.ok)return null;
    const savedAt=Number(response.headers.get('x-catalog-saved-at')),data=await decodeCatalog(response);
    return {data,savedAt,until:savedAt+(detail?30000:12*3600000)};
  },cacheBudget);
  const catalog=async (action, server, params={}, options={}) => {
      const seriesDetail=action==='get_series_info';
      const sample=!options.cachedOnly?catalogCost?.begin(action):null,stopLocal=sample?.phase('localCache');
      try{
      const within=async promise=>{let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('catalog_timeout')),Math.max(1,deadline-Date.now()))})])}finally{clearTimeout(timer)}};
      // Read current authorized configuration once per incoming request, shared
      // by parallel category/title checks; never across user requests.
      const scope=await scopeForRequest();
      const key = await fingerprint(env.TICKET_SECRET, JSON.stringify([scope,action,server||'',params]));
      const list = ['get_live_categories','get_live_streams','get_vod_categories','get_vod_streams','get_series_categories','get_series'].includes(action);
      const detail=seriesDetail||action==='get_vod_info',persist=list||detail;
      let cache = catalogs.get(env.PLAYBACK_SESSIONS);
      if (!cache) catalogs.set(env.PLAYBACK_SESSIONS,cache={entries:new Map(),pending:new Map(),bytes:0});
      const remember = (data,savedAt) => {
        const bytes=JSON.stringify(data).length*2;if(bytes>MAX_CACHE_BYTES)return;
        const old=cache.entries.get(key);if(old){cache.entries.delete(key);cache.bytes-=old.bytes}
        while(cache.entries.size&&(cache.entries.size>=64||cache.bytes+bytes>MAX_CACHE_BYTES)){const k=cache.entries.keys().next().value;cache.bytes-=cache.entries.get(k).bytes;cache.entries.delete(k)}
        cache.entries.set(key,{data,bytes,savedAt,until:savedAt+(detail?30000:12*3600000)});cache.bytes+=bytes;
      };
      let saved=cache.entries.get(key),cacheSource='memory';
      if(saved?.until<=Date.now()){cache.entries.delete(key);cache.bytes-=saved.bytes;saved=null}
      // Another request may publish this exact scoped key while a durable read
      // is pending. Prefer its unexpired result to a late miss/older snapshot;
      // otherwise the completed request is fetched again or overwritten.
      const acceptSnapshot=(retained,source)=>{
        const completed=cache.entries.get(key);
        if(completed?.until>Date.now()&&(!retained||completed.savedAt>=retained.savedAt)){saved=completed;cacheSource='memory';return;}
        if(retained){remember(retained.data,retained.savedAt);saved=retained;cacheSource=source;}
      };
      // A server-specific permission check can reuse an already verified full
      // snapshot. It must never wait for unrelated providers or fetch it again.
      if(!saved&&server&&list){
        const allKey=await fingerprint(env.TICKET_SECRET,JSON.stringify([scope,action,'',params]));
        let all=cache.entries.get(allKey);
        if(all?.until<=Date.now())all=null;
        if(!all&&!options.memoryOnly)try{all=await readSaved(allKey);if(all)cacheSource='durable'}catch{}
        if(all&&all.until>Date.now()&&Array.isArray(all.data))acceptSnapshot({data:all.data.filter(row=>String(row._server||'ccf')===String(server)),savedAt:all.savedAt,until:all.until},cacheSource);
        else acceptSnapshot(null,'memory');
      }
      const fullLive=(action==='get_live_streams'||action==='get_live_categories')&&!Object.keys(params).length;
      // An owner refresh may run in a different region from the player. Look
      // up a newer shared copy before making another origin request.
      const after=fullLive&&Number.isSafeInteger(options.refreshAfter)&&options.refreshAfter>Date.now()-600000&&options.refreshAfter<=Date.now()+5000?options.refreshAfter:0;
      if((!saved||saved.savedAt<after)&&persist&&!options.memoryOnly){
        try{acceptSnapshot(await readSaved(key,detail),'durable')}catch{acceptSnapshot(null,'memory')}
      }
      if(fullLive&&!saved?.data?.length)saved=null;
      const force=options.fresh||fullLive&&options.requireComplete||after>0&&(!saved||saved.savedAt<after);
      const freshFor=list?CATALOG_LIST_FRESH_MS:30000;
      if(detail&&saved&&saved.savedAt<=Date.now()-freshFor)saved=null;
      // Activity labels must not trigger provider traffic or delay a stream.
      if(options.cachedOnly)return options.withMetadata?(saved?{data:saved.data,savedAt:saved.savedAt}:null):saved?.data||null;
      if(!force&&saved&&saved.savedAt>Date.now()-freshFor){sample?.cache(cacheSource);return saved.data;}
      stopLocal?.();sample?.cache('miss');
      const refresh=async(observation)=>{
        const seriesFailures=seriesDetail?new Set():null;
        let credentials;const stopSetup=observation?.phase('unattributed');
        try{credentials=await within(deps.catalogCredentials(env,server,ctx));}finally{stopSetup?.();}
        if(!credentials.length)throw Error('server_unavailable');
        const groups=new Map();for(const account of credentials){if(!groups.has(account.server))groups.set(account.server,[]);groups.get(account.server).push(account)}
        const references=[];let fresh=0;const replies=await Promise.all([...groups].map(async([id,accounts])=>{
          const candidates=new WeakMap();
          const read=async(account,signal)=>{
              const url=new URL(account.origin+'/player_api.php');
              url.searchParams.set('username',account.username);url.searchParams.set('password',account.password);url.searchParams.set('action',action);
              for(const [name,value]of Object.entries(params))url.searchParams.set(name,String(value));
              const requestSignal=AbortSignal.any([signal,AbortSignal.timeout(Math.max(1,Math.min(6000,timeoutMs*.75,deadline-Date.now())))]);
              // The existing cache limit is a retention limit, not a provider
              // reply limit. Preserve large catalogs while bounding their
              // whole read by the existing catalog request deadline.
              let raw;const stopProvider=observation?.phase('provider');
              try{
                raw=await readProviderJSON(url,{signal:requestSignal,timeoutMs:Math.max(1,Math.min(6000,timeoutMs*.75,deadline-Date.now())),directCcfEntry:env.CCF_ENTRY_TRANSPORT==='tcp',maxBytes:Infinity});
              }catch(error){
                if(!seriesDetail)throw error;
                throw new SeriesCatalogError(seriesSourceFailure(error,requestSignal));
              }finally{stopProvider?.();}
              if(list&&!Array.isArray(raw)||!validProviderReply(action,raw)){
                if(seriesDetail){
                  throw new SeriesCatalogError(providerRejectedReply(raw)?'series_catalog_unavailable':'series_catalog_invalid_reply');
                }
                return null;
              }
              const data=publicMetadata(raw,account),scoped=Array.isArray(data)?data.map(item=>({...item,_server:id})):data;
              if(action==='get_live_streams'&&!Object.keys(params).length&&referenceIds(scoped))candidates.set(scoped,{account,at:Date.now()});
              return {data:scoped,empty:Array.isArray(scoped)?!scoped.length:action==='get_series_info'&&!countSeriesEpisodes(scoped)};
          };
          // A movie download replaces the client's local list. An empty
          // account plus a failed/unfinished account is inconclusive, not a
          // fresh empty catalogue. Retain only the existing scoped snapshot
          // and its original expiry; a cold miss still reports a failure.
          const safe=await selectCatalogDetail(accounts,(account,signal)=>read(account,signal).catch(error=>{
            seriesFailures?.add(error instanceof SeriesCatalogError?error.message:'series_catalog_internal');
            throw error;
          }),{hedgeMs,timeoutMs:Math.max(0,deadline-Date.now()),maxConcurrent:2,requireAllEmpty:action==='get_vod_streams'||fullLive});
          // Never replace a working TV list with an empty reply, even if
          // every account is currently returning an empty list.
          if(safe!==null&&!(fullLive&&!safe.length)){fresh++;const evidence=candidates.get(safe);if(evidence)references.push({server:id,ids:referenceIds(safe),account:evidence.account,at:evidence.at});return safe}
          const retained=Array.isArray(saved?.data)?saved.data.filter(row=>row._server===id):null;
          return retained?.length?retained:fullLive&&safe!==null?[]:null;
        }));
        const good=replies.filter(x=>x!==null);
        if(fullLive&&!fresh&&!saved&&replies.every(value=>Array.isArray(value)&&!value.length))return [];
        if(!good.length||!fresh){
          if(!seriesFailures)throw Error('upstream_unavailable');
          if(seriesFailures.has('series_catalog_internal'))throw new SeriesCatalogError('series_catalog_internal');
          if(Date.now()>=deadline)throw new SeriesCatalogError('series_catalog_timeout');
          const [code]=seriesFailures;
          throw new SeriesCatalogError(seriesFailures.size===1?code:'series_catalog_unavailable');
        }
        const data=good.every(Array.isArray)?good.flat():good[0];
        if(action==='get_live_streams'&&fresh===groups.size&&references.length===groups.size){
          const record=async()=>{try{const samples=await Promise.all(references.map(async r=>{const origin=await fingerprint(env.TICKET_SECRET,r.account.origin),scope=await fingerprint(env.TICKET_SECRET,JSON.stringify([r.account.origin,r.account.username]));return {server:r.server,ids:r.ids,at:r.at,origin,scope,keyScope:await fingerprint(env.TICKET_SECRET,'catalog-reference-key-v1'),fingerprint:await fingerprint(env.TICKET_SECRET,JSON.stringify([origin,scope,r.ids]))}}));await deps.registry(env,'/catalog-references-put',{samples})}catch{}};
          if(ctx?.waitUntil)ctx.waitUntil(record());
        }
        if(fullLive&&fresh!==groups.size)return data;
        const savedAt=fresh===groups.size?Date.now():saved?.savedAt||Date.now();remember(data,savedAt);
        if(persist&&fresh===groups.size){
          const save=async()=>{try{
            const movieRows=action==='get_vod_streams'&&!Object.keys(params).length;
            let bytes=await encodeCatalog(data),kind=detail?'detail':movieRows?'movie_catalog':null;
            if(movieRows&&bytes.length>CATALOG_SNAPSHOT_MAX_BYTES){
              bytes=await encodeCatalog(moviePermissionRows(data));kind='movie_permissions';
              if(bytes.length>CATALOG_SNAPSHOT_MAX_BYTES)return;
            }
            let content='';
            for(let i=0;i<bytes.length;i+=24000)content+=String.fromCharCode(...bytes.slice(i,i+24000));
            await deps.registry(env,'/xtream-cache-put',{key,content:btoa(content),...(kind?{kind}:{}),...(detail||movieRows?{savedAt}:{})});
          }catch{}};
          if(ctx?.waitUntil)ctx.waitUntil(save());else await within(save()).catch(()=>{});
        }
        return data;
      };
      const run=async(background=false)=>{start();if(deadline<=Date.now())throw Error('catalog_timeout');if(!cache.pending.has(key)){const work=refresh(background?null:sample).finally(()=>cache.pending.delete(key));cache.pending.set(key,work);return work}const stopShared=!background?sample?.phase('unattributed'):null;try{return await within(cache.pending.get(key))}finally{stopShared?.()}};
      // Old-but-valid snapshots are immediate while refresh runs in the
      // background. Local user permissions were already checked by handleXtream.
      if(!force&&saved&&list&&ctx?.waitUntil){sample?.cache(cacheSource);ctx.waitUntil(run(true).catch(()=>{}));return saved.data}
      if(fullLive&&options.requireComplete){
        const started=Date.now(),rows=await run(),latest=cache.entries.get(key);
        if(!rows.length||latest?.data!==rows||latest.savedAt<started)throw Error('live_refresh_incomplete');
        return rows;
      }
      try{return await run()}catch(error){if(saved&&list){sample?.cache(cacheSource);return saved.data}throw error}
      }catch(error){
        if(!seriesDetail||error instanceof SeriesCatalogError||['provider_unavailable','provider_inactive','panel_unavailable'].includes(error?.message))throw error;
        throw new SeriesCatalogError(error?.message==='catalog_timeout'?'series_catalog_timeout':'series_catalog_internal');
      }finally{stopLocal?.();sample?.finish();}
    };
  catalog.inspect=async(kind,server,id)=>{
    const spec={live:['get_live_streams','get_live_categories','stream_id'],movie:['get_vod_streams','get_vod_categories','stream_id'],series_list:['get_series','get_series_categories','series_id']}[kind];
    if(!spec)return undefined;
    const scope=await scopeForRequest();
    const keys=action=>Promise.all([String(server||'ccf'),''].map(s=>fingerprint(env.TICKET_SECRET,JSON.stringify([scope,action,s,{}]))));
    const [rowKeys,categoryKeys]=await Promise.all([keys(spec[0]),keys(spec[1])]);
    try{return await readResponse(()=>deps.registry(env,'/xtream-cache-inspect',{rowKeys,categoryKeys,idField:spec[2],server:String(server||'ccf'),id:String(id),...(kind==='movie'?{moviePermissions:true}:{})}),async response=>{if(!response.ok)return undefined;const decision=await response.json();return decision.found?{_adult:decision.adult===true}:null},cacheBudget)}catch{return undefined}
  };
  return catalog;
}
