import {snapPromoPath, snapPromoRoute, snapPromoWeb, snapPromoWarmup} from './promo-channel.mjs';
import {createComedyProviderCompletion} from './comedy-provider-completion.mjs';
import {appleFragmentPlaylist,createAppleFragments,appleFragmentResponse} from './apple-live-fragments.mjs';
import {isSignedStreamPath,liveHlsResourceExtension,signedStreamPath} from './signed-hls-path.mjs';
import {liveTsDocumentType} from './live-ts-document.mjs';
import {matchesStaticAdminURL,staticAdminResponse} from './static-admin-response.mjs';
import {requireControlHTTPS} from './public-transport.mjs';
import {boundedTsRoute} from './bounded-ts-route.mjs';
import {createClientSupportObservation} from './client-support-observation.mjs';
import {createGatewayRotation} from './gateway-rotation.mjs';
import {ROTATION_POLICY,rotationEnabled} from './provider-rotation-state.mjs';
import {privateDiagnosticReportRoute,schedulePrivateDiagnosticReport,privateDiagnosticEnabled,PRIVATE_DIAGNOSTIC_OBJECT} from './private-diagnostic-collector.mjs';
import {startupDeadline,readLivePlaylist,readInitialMedia,VOD_STARTUP_MS,reportLiveResult,deferPlaybackReport} from './live-startup.mjs';
import {boxpanelFetch} from './boxpanel.mjs';
import {createBoxClient} from './boxpanel-client.mjs';
import {BOXPANEL_RESELLER_ACCOUNTS} from './reseller-trust.mjs';
import {createLiveProcessingAdmin} from './live-processing-preparation.mjs';
import {createTelegramTick} from './telegram-tick.mjs';
import {markServiceVerification} from './service-verification.mjs';
import {createAllOriginConnections,readOriginSnapshot,originSnapshotResponse,originProviderKey,originMonitorProviders} from './origin-connections.mjs';
import {createOwnerPortal,matchesOwnerPortal} from './owner-portal.mjs';
import {createCcfExporter} from './ccf-record.mjs';
import {createOwnerAdminAccess,ownerAccessState} from './owner-admin-access.mjs';
import {selectExclusive,visibleExclusive} from './exclusive-catalog.mjs';
import {createExclusiveService} from './exclusive-service.mjs';
import {comedyNativeList,comedyNativeCatalog} from './comedy-native-catalog.mjs';
import {epToExclusiveId,matchesLqsaTitle} from './series-supplement.mjs';
import {createLqsaBootstrap} from './lqsa-bootstrap.mjs';
import {ownedVerificationEnabled,runOwnedMediaVerification,OWNED_VERIFICATION_KEY,OWNED_VERIFICATION_OBJECT} from './owned-media-verification.mjs';
import {createOwnedMediaBootstrap} from './owned-media-bootstrap.mjs';
import {createLocalTvAudit,LOCAL_AUDIT_KEY,localAuditEnabled} from './local-tv-audit.mjs';
import {probeLocalChannel} from './local-channel-probe.mjs';
import {REGIONAL_CHANNELS} from './regional-live.mjs';
import {inspectCatalogSource} from './catalog-source-check.mjs';
import {GNULA_CATALOG} from './exclusive-seed.mjs';
import {resolveGnula,allowedGnula} from './gnula-source.mjs';
import {publicHealthSnapshot} from './public-health.mjs';
import {playbackQualityContext} from './native-playback-quality.mjs';
import {requestConnectionClient} from './connection-monitor.mjs';
import {createResellerPortal,matchesResellerPortal,PORTAL_ACCOUNT} from './reseller-portal.mjs';
import {createResellerBridge} from './reseller-bridge.mjs';
import {probeResellerMedia} from './reseller-media-probe.mjs';
import {accountProfile,profileRoute} from './profiles.mjs';
import {operationsRoute} from './operations.mjs';
import {passwordProtectionReadiness} from './password-verifier.mjs';
import {MONITOR_CRON,monitorCall} from './monitor.mjs';
import {probeProviders} from './provider-monitor.mjs';
export {OperationsMonitor} from './monitor.mjs';
import {allowedOrigins,canUseCookie,cookieToken,withSessionCookie,browserResponse} from './browser-sessions.mjs';
import {traceRequest, SERVICE_VERSION} from './request-diagnostics.mjs';
import {validateLiveFlowDiagnostic,createLiveFlowMonitor} from './live-flow-diagnostics.mjs';
import {createFastMediaFailureBudget} from './fast-media-failure-budget.mjs';
import {playbackErrorHeaders} from './playback-outcomes.mjs';
import {PlaybackTimings,timed,playbackTimingsRoute,queuePlaybackTiming} from './playback-timings.mjs';
import {runPlaybackCanary} from './playback-canary.mjs';
import {compareOwnPlayback,comparisonError} from './playback-comparison.mjs';
import {auditLive404} from './playback-404-audit.mjs';
import {runTargetedComparison,targetedComparisonStatus} from './targeted-playback-comparison.mjs';
import {targetedCasesStatus,runTargetedCase} from './targeted-case-runner.mjs';
import {compareTargetedCase,attachCaseObservation,CASE_OBSERVATION_HEADER} from './targeted-case-observation.mjs';
import {targetedSession,targetedTicket} from './targeted-case-policy.mjs';
import {fetchControlMedia} from './playback-control-ip.mjs';
import {readProviderJSON} from './provider-request.mjs';
import {sharedProviderValidation,PROVIDER_VALIDATION_MS} from './provider-validation.mjs';
import {ownPlaybackCanaryAdapter} from './own-playback-canary.mjs';
import {diagnosticEnabled,diagnosticResource,runEmpressOriginDiagnostic} from './empress-origin-diagnostic.mjs';
import {CCF_MEDIA_ORIGIN,isApprovedMediaIP} from './ip-media.mjs';
import {fetchValidatedMedia,validatedMediaTarget} from './media-origin.mjs';
import {readPanel,readPanelRecord,validateServerUrl} from "./reseller.mjs";
import {accountsFetch} from "./accounts.mjs";
import {INVENTORY_REFRESH_MS} from './provider-inventory.mjs';
export {BackupRecovery} from './backup-recovery.mjs';
import {matchesXtream, snapWebCountryCatalog, snapLegacyCountryText} from './xtream.mjs';
import {contentPermissions,createAdultPolicy,isAdult} from './content-permissions.mjs';
import {createProviderCatalog} from './provider-catalog.mjs';
import {cachedFailureNames} from './media-failure-names.mjs';
import {responseMediaFailure} from './media-failure-cause.mjs';
import {cachedChannelCatalog,summarizeChannelObservations,loadChannelObservations} from './provider-channel-observations.mjs';
import {INITIAL_EVIDENCE_HEADER,initialMediaEvidence,consumeInitialEvidence} from './initial-media-evidence.mjs';
import {diagnoseSeries} from './series-diagnostic.mjs';
import {createXtreamBridge,guardXtreamResponse} from './xtream-bridge.mjs';
import {recoverMedia} from './media-fetch.mjs';
import {guardPlaybackExpiry} from './playback-expiry.mjs';
import {prepareWebPlayback} from './web-playback.mjs';
import {cachedPlaybackActivity,episodeActivity} from './playback-activity.mjs';
const liveStarts=new Map();
const fastMediaFailureBudget=createFastMediaFailureBudget();
function rememberLiveStart(url,body){const now=Date.now();for(const [key,value] of liveStarts)if(value.until<now)liveStarts.delete(key);if(liveStarts.size>=128)liveStarts.delete(liveStarts.keys().next().value);liveStarts.set(url,{body,until:now+10000})}
const ORIGIN=CCF_MEDIA_ORIGIN;
const SITE="https://snapmovienow.github.io";
const actions={live:"get_live_streams",live_epg:"get_short_epg",live_categories:"get_live_categories",vod_categories:"get_vod_categories",vod:"get_vod_streams",series_categories:"get_series_categories",series:"get_series",series_info:"get_series_info",vod_info:"get_vod_info"};
const cors={"Access-Control-Allow-Origin":SITE,"Access-Control-Allow-Methods":"GET, HEAD, POST, OPTIONS","Access-Control-Allow-Headers":"content-type, range, if-range","Access-Control-Expose-Headers":"Content-Length, Content-Range, Accept-Ranges, ETag, Last-Modified","Cache-Control":"no-store"};
const json=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{...cors,"content-type":"application/json",...playbackErrorHeaders(x,s),...(s===503&&Number(x?.retry_after_ms)>0?{"Retry-After":String(Math.ceil(Math.min(300000,x.retry_after_ms)/1000))}:{})}});
const cleanExt=x=>String(x||"mp4").replace(/[^a-zA-Z0-9]/g,"")||"mp4";
const aesKeys=new Map();
async function aesKey(secret){if(!aesKeys.has(secret)){if(aesKeys.size>=2)aesKeys.delete(aesKeys.keys().next().value);aesKeys.set(secret,crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret)).then(digest=>crypto.subtle.importKey("raw",digest,{name:"AES-GCM"},false,["encrypt","decrypt"])))}return aesKeys.get(secret)}
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
async function ticket(env,data){if(!env.TICKET_SECRET)throw new Error("TICKET_SECRET missing");const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},await aesKey(env.TICKET_SECRET),new TextEncoder().encode(JSON.stringify(data)));const out=new Uint8Array(iv.length+ct.byteLength);out.set(iv);out.set(new Uint8Array(ct),iv.length);return b64(out)}
async function unticket(env,t){try{if(!env.TICKET_SECRET)return null;const raw=unb64(t);if(raw.length<29)return null;const iv=raw.slice(0,12),ct=raw.slice(12);const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv},await aesKey(env.TICKET_SECRET),ct);const d=JSON.parse(new TextDecoder().decode(plain));return d.exp>Date.now()?d:null}catch{return null}}

export class PlaybackSession {
 constructor(state,env){this.state=state;this.env=env}
 async inventoryBatch(run,{reuseRecent=false}={}){
  // Keep completed reads only for other operations already underway when
  // the provider read starts. A later refresh or monitor always reads anew.
  const readers=this.inventoryReaders??=new Set(),completed=new Map();
  readers.add(completed);
  try{return await run((provider,operation,read,onProgress,onObserved)=>this.inventoryRead(provider,operation,read,onProgress,completed,reuseRecent,onObserved))}
  finally{readers.delete(completed);completed.clear()}
 }
 async inventoryRead(provider,operation,read,onProgress,completed,reuseRecent,onObserved){
  const source=provider.source,startedAt=Date.now(),reads=this.inventoryReads??=new Map();
  let flight=reads.get(source);
  const shared=!!flight&&flight.credential===provider.encrypted;
  if(!shared){
   const previous=completed.get(source);
   if(previous&&previous.credential===provider.encrypted){
    completed.delete(source);
    onObserved?.(previous.observedAt);
    if(previous.progress)onProgress?.(previous.progress);
    console.log({event:'provider_inventory_read_shared',sourceId:await hashId(source),operation,completed:true,waitMs:inventoryWaitMs(startedAt)});
    return previous.value;
   }
   const confirmations=this.inventoryConfirmations??=new Map();
   const recent=confirmations.get(source);
   confirmations.delete(source);
   if(reuseRecent&&operation==='monitor'&&recent?.credential===provider.encrypted&&
      startedAt>=recent.observedAt&&startedAt-recent.observedAt<=RECENT_INVENTORY_MS){
    onObserved?.(recent.observedAt);
    console.log({event:'provider_inventory_read_reused',operation,ageMs:startedAt-recent.observedAt});
    return recent.value;
   }
   const alreadyWaiting=[...this.inventoryReaders].filter(reader=>reader!==completed);
   for(const reader of this.inventoryReaders)reader.delete(source);
   const active={credential:provider.encrypted,observers:new Set()};
   flight=active;
   reads.set(source,active);
   active.work=Promise.resolve().then(()=>read(progress=>{
    active.progress=progress;
    for(const observer of active.observers)observer(progress);
   })).then(value=>{
    active.observedAt=Date.now();
    if(reads.get(source)===active){
     if(operation==='refresh'&&value?.lines?.length&&Array.isArray(value.inventory)){
      if(confirmations.size>=64)confirmations.delete(confirmations.keys().next().value);
      // Only counts and the observation time are reusable, never the account rows.
      confirmations.set(source,{credential:active.credential,observedAt:active.observedAt,
       value:{lines:{length:value.lines.length},inventory:{length:value.inventory.length}}});
     }
     for(const reader of alreadyWaiting){
      if(this.inventoryReaders.has(reader))reader.set(source,{credential:active.credential,progress:active.progress,observedAt:active.observedAt,value});
     }
    }
    return value;
   }).finally(()=>{if(reads.get(source)===active)reads.delete(source)});
  }
  if(onProgress){
   flight.observers.add(onProgress);
   if(flight.progress)onProgress(flight.progress);
  }
  try{const value=await flight.work;onObserved?.(flight.observedAt);return value;}finally{
   if(onProgress)flight.observers.delete(onProgress);
   if(shared){const waitMs=inventoryWaitMs(startedAt);console.log({event:'provider_inventory_read_shared',sourceId:await hashId(source),operation,waitMs});}
  }
 }
 async refreshPool(force){
  const startedAt=Date.now(),shared=!!this.refreshing;
  let outcome='failed';
  try{
   for(;;){
    if(this.refreshing)this.refreshing.force||=force;
    else{
     const run={force};
     this.refreshing=run;
     run.work=this.inventoryBatch(share=>refreshProviderPool(this.env,()=>run.force,(p,read)=>share(p,'refresh',read)))
      .finally(()=>{this.refreshing=null});
    }
    const result=await this.refreshing.work;
    // A manual refresh arriving after an automatic freshness decision still
    // needs a real read. Concurrent manual requests share that read.
    if(force&&result.state==='fresh')continue;
    outcome=result.state;
    return {ok:true,single:result.state==='single'};
   }
  }catch(error){
   if(error?.message==='provider_inactive')outcome='empty';
   if(error?.message==='provider_not_configured')outcome='not_configured';
   throw error;
  }finally{
   if(force||shared||outcome!=='fresh')console.log({event:'provider_inventory_refresh',operation:force?'manual':'automatic',shared,outcome,waitMs:inventoryWaitMs(startedAt)});
  }
 }
 localAudit(){
  const ctx={waitUntil:p=>this.state.waitUntil?.(p)},request=request=>traceRequest(request,trace=>handleRequest(request,this.env,ctx,trace));
  const adapter=ownPlaybackCanaryAdapter({env:this.env,storage:this.state.storage,directory,ownSession,ticket,sessionCall,request});
  return createLocalTvAudit(this.state.storage,this.env,{
   inventory:async()=>{
    let data=await exclusives.read(this.env);const channel=REGIONAL_CHANNELS.find(channel=>channel.id==='local-telemundo-noreste');
    // The owner approved adding this feed. Reuse an existing entry and never
    // overwrite owner edits or visibility. Add only when genuinely absent.
    if(localAuditEnabled(this.env)&&!data.items.some(row=>row.id===channel.id||row.page===channel.page)){
     const inspected=await inspectCatalogSource({mode:'gnula',page:channel.page},{signal:AbortSignal.timeout(18000)});
     if(inspected.ok){const item={id:channel.id,type:'movie',name:channel.name,source:'TV LOCAL OFICIAL',mode:'gnula',page:channel.page,poster:channel.poster,plot:channel.plot,year:null,visible:true,adult:false,episodes:[]};const saved=await directory(this.env,'/exclusive-save',{item,revision:0,actor:'owner-local-tv-review-20261104'});await saved.body?.cancel();data=await exclusives.read(this.env);}
    }
    return data;
   },
   probe:(row,options)=>probeLocalChannel(row,options,{
    authenticate:signal=>adapter.authenticate({username:this.env.PLAYBACK_CANARY_USERNAME},{signal}),
    prepare:(session,row,signal)=>exclusives.prepare(new Request('https://api.snaptvnow.com/',{signal}),this.env,session,row.id,{live:true,localRow:row,localStartedAt:Date.now()}),
    request,release:session=>adapter.release(session)
   })
  });
 }
 async fetch(req){const path=new URL(req.url).pathname;
 if(path==='/private-diagnostic/run'||path==='/private-diagnostic/status'){
  if(req.method!=='POST')return Response.json({error:'method_not_allowed'},{status:405});
  const read=(id,target,body,signal)=>this.env.PLAYBACK_SESSIONS.get(this.env.PLAYBACK_SESSIONS.idFromName(id)).fetch('https://private'+target,{method:'POST',body:JSON.stringify(body),signal});
  return privateDiagnosticReportRoute(this.state.storage,this.env,path,{
   readSnapshot:(queries,signal)=>read(queries.length?'__smn_xtream_catalog_v1':'__smn_accounts_v1','/accounts/server-diagnostic-snapshot',{queries},signal),
   readTimings:signal=>read('__smn_operations_v1','/operations/timing-read',{},signal),
   readCanary:signal=>this.env.OPERATION_ALERTS.get(this.env.OPERATION_ALERTS.idFromName('system-monitor-v1')).fetch('https://private/status',{method:'POST',body:'{}',signal}),
   version:SERVICE_VERSION
  });
 }
 if(path==='/local-tv-audit-start')return Response.json(await this.localAudit().start());
 if(path==='/local-tv-audit-status')return Response.json(await this.localAudit().status());
 if(path==='/empress-origin-diagnostic-resource')return diagnosticResource(this.env,await req.json(),{unticket});
 if(path==='/empress-origin-diagnostic-run'){
  if(!diagnosticEnabled(this.env))return Response.json({error:'diagnostic_disabled'},{status:403});
  await runEmpressOriginDiagnostic(this.state.storage,this.env,{ticket,delegate:body=>this.env.PLAYBACK_SESSIONS.get(this.env.PLAYBACK_SESSIONS.idFromName('__smn_empress_diagnostic_peer_20261104')).fetch('https://private/empress-origin-diagnostic-resource',{method:'POST',body:JSON.stringify(body)})});return Response.json({ok:true});
 }
 if(path==='/owned-media-verification-status'){const value=await this.state.storage.get(OWNED_VERIFICATION_KEY);return Response.json({state:value?.state||'pending',passed:value?.passed||0,rangeChecks:value?.rangeChecks||0,checkedAt:value?.finishedAt||null});}
 if(path==='/owned-media-verification-run'){
  if(!ownedVerificationEnabled(this.env))return Response.json({error:'verification_disabled'},{status:403});
  const connected=await directory(this.env,'/owned-media-connect');const connection=await connected.json();
  console.log({event:'owned_media_connection',state:connection.state,reason:connection.reason,count:connection.count||0});
  if(!connected.ok||connection.state!=='completed')return Response.json({ok:false},{status:503});
  const ctx={waitUntil:p=>this.state.waitUntil?.(p)},adapter=ownPlaybackCanaryAdapter({env:this.env,storage:this.state.storage,directory,ownSession,ticket,sessionCall,request:request=>traceRequest(request,trace=>handleRequest(request,this.env,ctx,trace))});
  await runOwnedMediaVerification(this.state.storage,this.env,{read:()=>exclusives.read(this.env),authenticate:signal=>adapter.authenticate({username:this.env.PLAYBACK_CANARY_USERNAME},{signal}),prepare:(session,id,signal)=>exclusives.prepare(new Request('https://api.snaptvnow.com/',{signal}),this.env,session,id),request:request=>traceRequest(request,trace=>handleRequest(request,this.env,ctx,trace)),release:session=>adapter.release(session)});
  return Response.json({ok:true});
 }
 if(path==='/boxpanel/private')return boxpanelFetch(this.state,req);
 if(path==='/ccf-origin-snapshot')return originSnapshotResponse(this,async()=>{const body=await req.json();let p,credential;if(body.monitor){p=(await originMonitorProviders([body.monitor]))[0];if(p.source!==body.source)throw Error('panel_origin_source');credential=p.credential;}else{const providers=await (await directory(this.env,'/providers')).json();p=providers.find(p=>p.mode==='panel'&&p.source===body.source);if(!p)throw Error('panel_origin_source');credential=await unticket(this.env,p.encrypted);}if(await originProviderKey(p)!==body.key)throw Error('panel_origin_source');if(credential?.kind!=='reseller')throw Error('panel_invalid');return readOriginSnapshot({username:credential.username,password:credential.password,base:p.url||'http://ccf.center:8444/NYzkggyG/'});});
 if(path==='/stream'&&['GET','HEAD'].includes(req.method)){const trace=new PlaybackTimings();try{return trace.response(await observedWebStream(this,req,{waitUntil:promise=>this.state.waitUntil?.(promise)},trace))}catch(error){const owned=await unticket(this.env,new URL(req.url).searchParams.get('t')||'');if(error.message==='media_origin_unapproved'&&!owned?.canary)throw error;const response=json({error:['media_origin_unapproved','live_startup_timeout','media_empty'].includes(error.message)?error.message:'stream_unavailable'},error.message==='live_startup_timeout'?504:502);if(owned?.canary)response.headers.set('X-SMN-Canary-Failure',comparisonError(error));return trace.response(response)}}
 if(path==='/refresh-pool'){
  try{return Response.json(await this.refreshPool(req.method==='POST'&&(await req.json()).force===true))}
  catch(error){return Response.json({error:['provider_not_configured','provider_inactive','provider_unavailable'].includes(error?.message)?error.message:'panel_unavailable'},{status:503})}
 }
 if(path==='/canary-comparison-status')return Response.json({...await this.state.storage.get('owner-comparison-20261024-tcp-relay-v1')||{state:'waiting'},failure404:await this.state.storage.get('owner-live404-audit-v1')||null,targetedCase:await targetedComparisonStatus(this.state.storage)});
 if(path==='/targeted-cases/status')return Response.json(await targetedCasesStatus(this.state.storage,this.env));
 if(path==='/targeted-cases/run'){
  const body=await req.json(),result=await runTargetedCase(this.state.storage,this.env,body.caseKey,(item,options)=>{
   const ctx={waitUntil:p=>this.state.waitUntil?.(p)},adapter=ownPlaybackCanaryAdapter({env:this.env,storage:{async get(){},async put(){},async delete(){}},directory,ownSession,ticket,sessionCall,request:request=>traceRequest(request,trace=>handleRequest(request,this.env,ctx,trace))});
   return compareTargetedCase(adapter,(session,target,controlOptions)=>ownPlaybackControl(this.env,session,target,controlOptions),item,options);
  },{signal:req.signal});return Response.json(result.data||{error:result.error},{status:result.status});
 }
 if(path==='/canary-run'){const config=await req.json();if(!envCanaryAllowed(this.env,config))return Response.json({error:'canary_account_not_allowed'},{status:403});
  const accountKey='owner-comparison-account-20261023-v1',previousAccount=await this.state.storage.get(accountKey),priorComparison=await this.state.storage.get('owner-comparison-20261024-tcp-relay-v1');let selectedAccount,observedSample,observed404;const ctx={waitUntil:p=>this.state.waitUntil?.(p)},adapter=ownPlaybackCanaryAdapter({env:this.env,storage:this.state.storage,directory,ownSession,ticket,sessionCall,onSample:sample=>{observedSample=sample},onObserved404:sample=>{observed404=sample},diagnosticExclude:priorComparison?.results?.[0]?.origin?.ok===false&&previousAccount?[previousAccount]:[],onDiagnosticTarget:async(session,target)=>{const d=await unticket(this.env,new URL(target.url).searchParams.get('t')||'');if(d?.comparison&&d.sid===session.sid&&d.lease_id===target.lease_id)selectedAccount=d.provider_id},request:request=>traceRequest(request,trace=>handleRequest(request,this.env,ctx,trace))});const result=await runPlaybackCanary(config,adapter),failedSample=observedSample;if(!result.ok&&result.status!=='busy')await this.state.storage.delete('canary-sample:'+config.type);
  const key='owner-comparison-20261024-tcp-relay-v1',prior=await this.state.storage.get(key)||{attempts:0,results:[]};
  const covered=new Set(prior.results.filter(r=>r.origin&&r.relay).map(r=>r.type)),pending=prior.results[0]?.origin?.ok===false?prior.results[0].type:!covered.has('live')?'live':!covered.has('series')?'series':null;
  if(prior.attempts<3&&pending){const next={...prior,state:'running',attempts:prior.attempts+1};await this.state.storage.put(key,next);const comparison=await compareOwnPlayback(adapter,(session,target,options)=>ownPlaybackControl(this.env,session,target,options),{username:this.env.PLAYBACK_CANARY_USERNAME,type:pending,directCcfEntry:this.env.PLAYBACK_CONTROL_CCF_SOCKET==='true'});if(selectedAccount){comparison.accountChanged=!!previousAccount&&selectedAccount!==previousAccount;await this.state.storage.put(accountKey,selectedAccount)}next.results=[comparison,...prior.results].slice(0,3);next.state=next.attempts>=3||new Set(next.results.filter(r=>r.origin&&r.relay).map(r=>r.type)).size>=2&&comparison.origin?.ok!==false?'complete':'waiting';await this.state.storage.put(key,next)}
  await auditLive404(this.state.storage,result.ok&&observed404?{type:'live',status:'failed',source:'observed_request',failure:{phase:'media_headers',httpStatus:404}}:result,result.ok&&observed404||failedSample,sample=>compareOwnPlayback(adapter,(session,target,options)=>ownPlaybackControl(this.env,session,target,options),{username:this.env.PLAYBACK_CANARY_USERNAME,type:'live',sample,directCcfEntry:this.env.PLAYBACK_CONTROL_CCF_SOCKET==='true'}));
  this.state.waitUntil?.(runTargetedComparison(this.state.storage,this.env,config,sample=>{
   // The exact target needs no shared sample cache or historical exclusions.
   const isolated=ownPlaybackCanaryAdapter({env:this.env,storage:{async get(){},async put(){},async delete(){}},directory,ownSession,ticket,sessionCall,request:request=>traceRequest(request,trace=>handleRequest(request,this.env,ctx,trace))});
   return compareOwnPlayback(isolated,(session,target,options)=>ownPlaybackControl(this.env,session,target,options),{username:this.env.PLAYBACK_CANARY_USERNAME,type:'live',sample,directCcfEntry:this.env.PLAYBACK_CONTROL_CCF_SOCKET==='true'});
  }).catch(()=>{}));
  return Response.json(result)}
 if(path==='/monitor-media-failures'){const health=await (await directory(this.env,'/provider-health')).json();const items=await cachedFailureNames(createProviderCatalog(catalogDeps,this.env,null,{timeoutMs:1500,cacheReadMs:300}),health.recentMediaFailures,(server,id)=>registry(this.env,'/xtream-episode',{server,id}));return Response.json({items})}
 if(path==='/monitor-providers'){
  try{
   const options=await req.json().catch(()=>({}));
   return await this.inventoryBatch(async share=>{
    const response=await directory(this.env,'/providers');if(!response.ok)throw Error('monitor_provider_directory_unavailable');
    return Response.json(await probeProviders(await response.json(),{decrypt:value=>unticket(this.env,value),readPanel,validateAccount:(username,password,origin)=>validateAccount(username,password,origin,6000,undefined,this.env.CCF_ENTRY_TRANSPORT==='tcp'),identifier:hashId,share:(p,read,onProgress,onObserved)=>share(p,'monitor',read,onProgress,onObserved)}));
   },{reuseRecent:options?.reuseInventory===true});
  }catch{return Response.json({error:'monitor_provider_directory_unavailable'},{status:503})}
 }
 if(path.startsWith('/profile/'))return profileRoute(this.state.storage,req);
 if(path.startsWith('/operations/timing-'))return playbackTimingsRoute(this.state.storage,req);
 if(path==='/operations/monitor'){const [playback,timings]=await Promise.all([operationsRoute(this.state.storage,req),playbackTimingsRoute(this.state.storage,new Request('https://private/operations/timing-read',{method:'POST',body:'{}'}))]);return Response.json({...await playback.json(),timings:(await timings.json()).groups})}
 if(path.startsWith('/operations/'))return operationsRoute(this.state.storage,req);
 if(path.startsWith("/accounts/"))return accountsFetch(this.state,this.env,req);if(path==="/create"){const {exp,identity,sid}=await req.json();await this.state.storage.put("exp",exp);if(sid)await this.state.storage.put("sid",sid);if(identity)await this.state.storage.put("identity",identity);await this.state.storage.setAlarm(exp);return new Response("ok")}
 if(path==="/logout"){await this.state.storage.deleteAll();return new Response("ok")}
 if(path==='/ensure'){const {exp,identity,sid}=await req.json(),oldExp=await this.state.storage.get('exp'),old=await this.state.storage.get('identity');if(oldExp>Date.now()&&old?.uid===identity.uid&&old.version===identity.version&&old.xtreamVersion===identity.xtreamVersion)return Response.json({exp:oldExp});await this.state.storage.put('exp',exp);if(sid)await this.state.storage.put('sid',sid);await this.state.storage.put('identity',identity);await this.state.storage.setAlarm(exp);return Response.json({exp})}
 if(path==='/xtream-movie-check'){
  const {sid,lease_id,request_id,native_range_id}=await req.json();
  const values=await this.state.storage.get(['exp','identity','sid']),exp=values.get('exp'),identity=values.get('identity');
  if(!(exp>Date.now())||!identity?.xtream||sid!==values.get('sid')||!lease_id||!request_id)return new Response('Expired',{status:410});
  const checked=await directory(this.env,'/heartbeat',{sid,lease_id,request_id,...(native_range_id?{native_range_id}:{}),xtreamIdentity:identity});
  if(exp>Date.now())return checked;
  void checked.body?.cancel().catch(()=>{});return new Response('Expired',{status:410});
 }
 const exp=await this.state.storage.get("exp");const identity=await this.state.storage.get("identity");if(identity&&!(await directory(this.env,"/check",identity)).ok)return new Response("Inactive",{status:401});if(path.startsWith('/owner-access/'))return ownerAccessState(this.state.storage,path,await req.json(),exp,identity?.admin===true);return new Response(exp>Date.now()?"ok":"expired",{status:exp>Date.now()?200:401})}
 async alarm(){if(await this.state.storage.get(LOCAL_AUDIT_KEY)){await this.localAudit().step();return;}const sid=await this.state.storage.get("sid");if(sid)await directory(this.env,"/release-session",{sid});await this.state.storage.deleteAll()}
}
function envCanaryAllowed(env,config){return env.ENVIRONMENT!=='staging'&&!!env.PLAYBACK_CANARY_USERNAME&&String(config?.username||'').toLowerCase()===String(env.PLAYBACK_CANARY_USERNAME).toLowerCase()&&['live','movie','series'].includes(config?.type)}
async function sessionCall(env,sid,path,body){if(!env.PLAYBACK_SESSIONS||!sid)return new Response("Unauthorized",{status:401});return env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName(sid)).fetch("https://session"+path,{method:body?"POST":"GET",...(body?{body:JSON.stringify({...body,sid})}:{})})}
async function createSession(env,username,password,accountExpiresAt=null){const sid=crypto.randomUUID(),exp=Math.min(Date.now()+12*60*60*1000,accountExpiresAt||Infinity);const r=await sessionCall(env,sid,"/create",{exp});if(!r.ok)throw Error("session_unavailable");return {sid,username,password,exp,accountExpiresAt,kind:"session"}}
async function validateAccount(username,password,origin=ORIGIN,timeout=6000,signal,directCcfEntry=false){const x=new URL(origin+"/player_api.php");x.searchParams.set("username",username);x.searchParams.set("password",password);const a=await readProviderJSON(x,{timeoutMs:timeout,signal,directCcfEntry});if(!['0','1'].includes(String(a?.user_info?.auth)))throw Object.assign(Error('provider_unavailable'),{failureCode:'invalid_reply'});return String(a.user_info.auth)==="1"&&(!a.user_info.status||a.user_info.status==="Active")&&(!(Number(a.user_info.exp_date)>0)||Number(a.user_info.exp_date)*1000>Date.now())?a:null}
async function directory(env,path,body={}){return env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName("__smn_accounts_v1")).fetch("https://private/accounts"+path,{method:"POST",body:JSON.stringify(body)})}
async function boxpanelCall(env,body,scope){return env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName('__smn_boxpanel_v1')).fetch('https://private/boxpanel/private',{method:'POST',body:JSON.stringify({body,scope})});}
async function registry(env,path,body={}){return env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName('__smn_xtream_catalog_v1')).fetch('https://private/accounts'+path,{method:'POST',body:JSON.stringify(body)})}
async function ownSession(env,user,admin=false){const sid=crypto.randomUUID(),exp=Math.min(Date.now()+(admin?2:12)*3600000,user.expiresAt||Infinity),identity={uid:user.id,username:user.username,version:user.version,admin};const r=await sessionCall(env,sid,"/create",{exp,identity});if(!r.ok)throw Error("session_unavailable");return {kind:admin?"admin":"session",managed:!admin,sid,exp,accountExpiresAt:user.expiresAt||null,permissions:user.permissions,...identity}}
const hashId=async value=>b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
const serverId=async origin=>origin===ORIGIN?'ccf':await hashId(origin);
async function encryptedLines(env,raw,origin=ORIGIN){const server=await serverId(origin);return Promise.all(raw.map(async l=>({id:server==='ccf'?l.id:server+':'+l.id,server,key:await hashId(origin+'|'+l.username.toLowerCase()),credentialKey:await hashId(env.TICKET_SECRET+'|'+origin+'|'+l.username+'|'+l.password),username:l.username,expiresAt:l.expiresAt||null,maxConnections:l.maxConnections,external:l.external,encrypted:await ticket(env,{kind:'provider',origin,username:l.username,password:l.password,exp:Date.now()+86400000})})))}
async function safeInventory(env,raw,origin){
 const server=await serverId(origin);
 return Promise.all(raw.map(async l=>({id:server==='ccf'?l.id:server+':'+l.id,server,key:await hashId(origin+'|'+l.username.toLowerCase()),username:l.username,status:l.status||'active',expiresAt:l.expiresAt||null,maxConnections:l.maxConnections,reported:l.reported??l.external??0})));
}
const poolRefreshes=new WeakMap();
const RECENT_INVENTORY_MS=60000;
const inventoryWaitMs=startedAt=>Math.min(120000,Math.max(0,Date.now()-startedAt));
async function requestPoolRefresh(env,force=false){
 const response=await env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName('__smn_provider_refresh_v1')).fetch('https://private/refresh-pool',{method:'POST',body:JSON.stringify({force})});
 const status=await response.json();if(!response.ok)throw Error(status.error||'provider_unavailable');return status;
}
function isolatedPoolRefresh(env){
 const key=env.PLAYBACK_SESSIONS;
 let flight=poolRefreshes.get(key);
 if(!flight){
  flight={status:requestPoolRefresh(env).finally(()=>poolRefreshes.delete(key))};
  poolRefreshes.set(key,flight);
 }
 return flight;
}
async function providerPool(env,ctx){
 const key=env.PLAYBACK_SESSIONS;
 if(ctx?.waitUntil){const snapshot=await (await directory(env,'/pool')).json();if(snapshot.lines?.length){
  if(snapshot.attemptedAt<=Date.now()-INVENTORY_REFRESH_MS&&!poolRefreshes.has(key))ctx.waitUntil(isolatedPoolRefresh(env).status.catch(()=>{}));
  return snapshot.lines;
 }}
 const flight=isolatedPoolRefresh(env);
 flight.lines??=flight.status.then(async status=>status.single?null:(await (await directory(env,'/pool')).json()).lines);
 return flight.lines;
}
async function refreshProviderPool(env,force,share){
 const providers=await (await directory(env,'/providers')).json();if(!providers.length)throw Error('provider_not_configured');
 if(providers.length===1&&(await (await directory(env,'/provider')).json()).mode!=='panel')return {state:'single'};
 if(!force()){
  const pool=await (await directory(env,'/pool',{summary:true})).json();
  if(!force()&&pool.attemptedAt>Date.now()-INVENTORY_REFRESH_MS)return {state:'fresh'};
 }
 const results=await Promise.allSettled(providers.map(async p=>{
  let raw=[],inventory=[],retain=false,origin=p.origin||ORIGIN;
  try{
   const credentials=await unticket(env,p.encrypted||'');
   origin=p.origin||credentials?.origin||ORIGIN;
   if(credentials?.kind==='reseller'){
    const read=await share(p,onProgress=>readPanel(credentials.username,credentials.password,p.url||'http://ccf.center:8444/NYzkggyG/',{inventory:true,retryLoginTimeout:true,shortFinalLoginRetry:true,onProgress}));
    raw=read.lines;inventory=read.inventory;
   }else if(credentials?.kind==='provider'){
    const account=await share(p,()=>validateAccount(credentials.username,credentials.password,origin,6000,undefined,env.CCF_ENTRY_TRANSPORT==='tcp'));
    if(account){
     raw=[{id:'single:'+credentials.username.toLowerCase(),username:credentials.username,password:credentials.password,maxConnections:Math.min(3,Number(account.user_info.max_connections)||3),external:Number(account.user_info.active_cons)||0}];
     inventory=raw.map(l=>({...l,status:'active',expiresAt:Number(account.user_info.exp_date)>0?Number(account.user_info.exp_date)*1000:null}));
    }
   }else throw Error('provider_not_configured');
  }catch{
   // A failed check cannot confirm removal of previously usable accounts.
   retain=true;
  }
  const replacement=retain?{retain:true}:{lines:await encryptedLines(env,raw,origin),inventory:await safeInventory(env,inventory,origin)};
  const response=await directory(env,'/pool-sync',{source:p.source,expectedCredential:p.encrypted??null,...replacement});
  if(response.status===409)return 'superseded';
  if(!response.ok)throw Error('panel_unavailable');
  return retain?'retained':'refreshed';
 }));
 // Do not release the shared refresh while another source is still writing.
 if(results.some(result=>result.status==='rejected'))throw Error('panel_unavailable');
 const transient=results.some(result=>result.value==='retained'||result.value==='superseded');
 const pool=await (await directory(env,'/pool',{summary:true})).json();
 if(!(pool.count??pool.lines?.length))throw Error(transient?'provider_unavailable':'provider_inactive');
 return {state:transient?'retained':'refreshed'};
}
async function catalogCredentials(env,server,ctx,limit=1){const pool=await providerPool(env,ctx);if(!pool)return [{...await providerCredentials(env),server:'ccf'}];const counts=new Map(),credentials=[];for(const l of pool){const id=l.server||'ccf';if((server&&server!==id)||(counts.get(id)||0)>=limit)continue;const d=await unticket(env,l.encrypted);if(d){credentials.push({...d,server:id});counts.set(id,(counts.get(id)||0)+1)}}return credentials}
async function providerCredentials(env){const pool=await providerPool(env);if(pool){const d=await unticket(env,pool[0].encrypted);if(!d)throw Error("panel_unavailable");return {...d,maxConnections:pool[0].maxConnections}}
 const p=await (await directory(env,"/provider")).json(),d=await unticket(env,p.encrypted||"");if(d?.kind!=="provider")throw Error("provider_not_configured");return {...d,maxConnections:p.maxConnections}}
async function managedPlayback(env,session,server,ctx,excluded=[],startup=null){const trace=startup?.trace,pool=await timed(trace,'allocation',()=>providerPool(env,ctx));if(!pool){const credentials=await providerCredentials(env);if(startup&&!startup.claim())return {r:json({error:'live_startup_timeout'},504)};const a=await timed(trace,'validation',()=>validateAccount(credentials.username,credentials.password,credentials.origin||ORIGIN,startup?startup.validationTimeout():PROVIDER_VALIDATION_MS,startup?.signal,env.CCF_ENTRY_TRANSPORT==='tcp'));if(startup?.signal?.aborted)throw Error("playback_superseded");if(!a)throw Error("provider_inactive");const r=await directory(env,"/acquire",{...session,upstreamMax:a.user_info.max_connections,upstreamExternal:session.xtream?a.user_info.active_cons:0});if(startup?.signal?.aborted){if(r.ok){const allocation=await r.json();if(allocation.lease_id)await directory(env,"/release",{sid:session.sid,lease_id:allocation.lease_id,request_id:session.request_id,...(session.native_range_id?{native_range_id:session.native_range_id}:{})})}else await r.body?.cancel();throw Error("playback_superseded")}return {r,credentials}}
 let unavailable=false,busy=false,validationFailure;const exclude=[...excluded];for(let i=0;i<Math.min(pool.filter(l=>!server||(l.server||"ccf")===server).length,session.xtream?3:8);i++){if(startup&&(!startup.validationRemaining()||!startup.claim()))break;const r=await timed(trace,'allocation',()=>directory(env,"/acquire",{...session,exclude,server}));if(!r.ok)return {r};const allocation=await r.json(),credentials=await unticket(env,allocation.encrypted);if(startup?.signal?.aborted){await directory(env,'/release',{sid:session.sid,lease_id:allocation.lease_id,request_id:session.request_id,...(session.native_range_id?{native_range_id:session.native_range_id}:{})});throw Error('playback_superseded')}if((allocation.reused||(startup&&allocation.validatedRecently))&&credentials&&!exclude.includes(allocation.provider_id))return {r:json({lease_id:allocation.lease_id}),credentials,provider_id:allocation.provider_id};let a;const checkedAt=Date.now();try{if(credentials)a=await timed(trace,'validation',()=>sharedProviderValidation(env.PLAYBACK_SESSIONS,allocation.provider_id+'|'+allocation.encrypted,(signal,timeout)=>validateAccount(credentials.username,credentials.password,credentials.origin||ORIGIN,timeout,signal,env.CCF_ENTRY_TRANSPORT==='tcp'),{timeoutMs:startup?startup.validationTimeout():PROVIDER_VALIDATION_MS,signal:startup?.signal,ctx}))}catch(error){if(startup?.signal?.aborted||error.message==='playback_superseded'){await directory(env,'/release',{sid:session.sid,lease_id:allocation.lease_id,request_id:session.request_id,...(session.native_range_id?{native_range_id:session.native_range_id}:{})});throw Error('playback_superseded')}unavailable=true;validationFailure=error.failureCode||comparisonError(error)}finally{startup?.recordValidation(Date.now()-checkedAt)}
 if(a&&Number(a.user_info.max_connections)>=allocation.maxConnections&&Number(a.user_info.active_cons||0)<allocation.maxConnections){if(startup)await reportLiveResult(directory,env,session,allocation,true,Date.now()-checkedAt,'validation');return {r:json({lease_id:allocation.lease_id}),credentials,provider_id:allocation.provider_id};}
 if(a)busy=true;if(startup)await reportLiveResult(directory,env,session,allocation,!!a,Date.now()-checkedAt,'validation',{confirmedInactive:a===null,capacityBusy:!!a});await directory(env,"/release",{sid:session.sid,lease_id:allocation.lease_id,request_id:session.request_id,...(session.native_range_id?{native_range_id:session.native_range_id}:{}),reason:'upstream_failed'});exclude.push(allocation.provider_id);}
 if(startup&&startup.remaining()<=0)return {r:json({error:'live_startup_timeout'},504)};
 return {r:json({error:unavailable?'provider_unavailable':busy?'ccf_capacity':'provider_inactive',...(session.canary&&unavailable?{validationFailure}:{})},unavailable||!busy?503:409)};
}
function accountInfo(s){return {user_info:{auth:1,status:"Active",username:s.username,exp_date:String(Math.floor(s.exp/1000))},access_token:null,server_time:Date.now(),session_expires_at:s.exp,account_expires_at:s.accountExpiresAt||null,permissions:s.permissions||{movies:true,series:true,tv:true}}}
async function readLimitedJSON(req){
 const max=4000000;if(Number(req.headers.get('Content-Length'))>max)throw Error('body_too_large');
 const reader=req.body?.getReader();if(!reader)throw Error('invalid_json');let bytes=0,text='',decoder=new TextDecoder();
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>max){await reader.cancel();throw Error('body_too_large')}text+=decoder.decode(value,{stream:true})}text+=decoder.decode();const value=JSON.parse(text);if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid_json');return value}catch(e){if(e.message==='body_too_large')throw e;throw Error('invalid_json')}finally{reader.releaseLock()}
}
async function adminRequest(req,env,ctx){
 const b=await readLimitedJSON(req),action=String(b.action||""),client=req.headers.get("CF-Connecting-IP")||"unknown";
 if(action==="status")return json(await (await directory(env,"/status")).json());
 if(action==="setup"){const r=await directory(env,"/setup",b);return json(await r.json(),r.status)}
 if(action==="login"){const r=await directory(env,"/admin-login",{username:b.username,password:b.password,code:b.code,client});if(!r.ok)return json(await r.json(),r.status);const user=await r.json(),session=await ownSession(env,user,true);const token=await ticket(env,session);return withSessionCookie(json({access_token:b.browser_cookie&&canUseCookie(req,env)?null:token,username:user.username}),req,env,"admin",token,7200)}
 const s=await unticket(env,String(b.access_token||cookieToken(req,env,"admin")));if(s?.kind!=="admin"||!(await sessionCall(env,s.sid,"/check")).ok)return json({error:"admin_required"},401);
 if(['client-support-read','client-support-check','client-support-incident-save'].includes(action)){
  const response=await directory(env,'/'+action,{username:b.username,page:b.page,pageSize:b.pageSize,...(action==='client-support-incident-save'?{id:b.id,title:b.title,status:b.status,note:b.note,expectedRevision:b.expectedRevision,actor:s.username}:{})});
  if(response.ok&&action==='client-support-incident-save'&&ctx?.waitUntil)ctx.waitUntil(directory(env,'/audit-write',{actor:s.username,action:'client_support_followup',target:b.username}).then(r=>r.body?.cancel()).catch(()=>{}));
  const result=json(await response.json(),response.status);result.headers.set('Cache-Control','no-store');return result;
 }
 if(action.startsWith('live-processing-'))return liveProcessingAdmin(env,ctx,b,s.username);
 if(action==='xtream-reference-diagnostic'){const r=await registry(env,'/xtream-reference-diagnostic',{queries:b.queries}),response=json(await r.json(),r.status);response.headers.set('Cache-Control','no-store');return response;}
 if(action.startsWith('boxpanel-'))return boxpanelCall(env,b,{role:'owner',candidates:BOXPANEL_RESELLER_ACCOUNTS});
 if(action==='reseller-admin-launch'){if(req.headers.get('Origin')!=='https://app.snaptvnow.com')return json({error:'origin_not_allowed'},403);if(b.purpose!==undefined&&b.purpose!=='gateway-rotation')return json({error:'owner_launch_purpose'},400);const r=await ownerAdminAccess.issue(env,s,b.purpose);if(r.ok)await directory(env,'/audit-write',{actor:s.username,action:'reseller_admin_launch',target:'owner'});return r;}
 if(action.startsWith('exclusive-')){try{return await exclusives.admin(req,env,b,s.username)||json({error:'operation_not_allowed'},403)}catch(e){return json({error:e.message},e.status||502)}}
 if(action==="logout"){await sessionCall(env,s.sid,"/logout");return withSessionCookie(json({ok:true}),req,env,"admin","",0)}
 if(action==='xtream-settings'||action==='xtream-save'){const r=await directory(env,action==='xtream-save'?'/xtream-save':'/xtream-config',b);if(r.ok&&action==='xtream-save')await directory(env,'/audit-write',{actor:s.username,action:'xtream_changed'});return json({...await r.json(),url:new URL(req.url).origin,host:new URL(req.url).hostname,port:new URL(req.url).port||'443'},r.status)}
 if(action==='xtream-check'){const target=new URL('/player_api.php',req.url);const response=await xtreamRequest(new Request(target,{headers:{'User-Agent':'SnapMovieNow/1.0'}}),env);const body=await response.json();const config=await (await directory(env,'/xtream-config')).json();return json({compatible:response.status===401&&body.error==='credentials_required',enabled:config.enabled,url:new URL(req.url).origin,version:SERVICE_VERSION})}
 if(['targeted-cases-status','targeted-cases-run'].includes(action)){
  const r=await env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName('__smn_canary_v1')).fetch('https://private/targeted-cases/'+(action==='targeted-cases-run'?'run':'status'),{method:'POST',body:JSON.stringify({caseKey:b.caseKey}),signal:req.signal});return json(await r.json(),r.status);
 }
 if(action==='xtream-series-check'){
  const config=await (await directory(env,'/xtream-config')).json();if(!config.enabled)return json({error:'xtream_disabled'},403);
  return diagnoseSeries({json,users:await (await directory(env,'/users')).json(),catalog:createProviderCatalog(catalogDeps,env,ctx),
   register:async entries=>{const r=await registry(env,'/xtream-register',{entries});if(!r.ok)throw Error('catalog_registration_failed');return r.json()},
   resolve:async id=>(await registry(env,'/xtream-resolve',{id})).json()
  },b,new URL(req.url).origin);
 }
 const security={"admin-password":"/admin-password","mfa-replace-begin":"/mfa-replace-begin","security-status":"/security-status","mfa-begin":"/mfa-begin","mfa-confirm":"/mfa-confirm","mfa-disable":"/mfa-disable","mfa-recovery-renew":"/mfa-recovery-renew","audit":"/audit","backup-list":"/backup-list","backup-status":"/backup-status","backup-verify":"/backup-verify","backup-create":"/backup-create","backup-drill":"/backup-drill","backup-download":"/backup-download","backup-export":"/backup-export","backup-preview":"/backup-preview","backup-restore":"/backup-restore"};
 if(security[action]){const r=await directory(env,security[action],{...b,actor:s.username});return json(await r.json(),r.status)}
 if(action==='playback-diagnostics'){
  const catalog=createProviderCatalog(catalogDeps,env,ctx,{timeoutMs:1500,cacheReadMs:300});
  const [providers,timings,observations,snapshot]=await Promise.all([directory(env,'/provider-health').then(r=>r.json()),env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName('__smn_operations_v1')).fetch('https://private/operations/timing-read',{method:'POST',body:'{}'}).then(r=>r.json()),loadChannelObservations(()=>directory(env,'/provider-channel-observations')),cachedChannelCatalog(catalog)]);
  providers.recentMediaFailures=await cachedFailureNames(catalog,providers.recentMediaFailures,(server,id)=>registry(env,'/xtream-episode',{server,id}));
  return json({providers,timings,channels:summarizeChannelObservations(observations,snapshot)});
 }
 if(['playback-canary-status','playback-canary-settings','playback-canary-run'].includes(action)){const path=action==='playback-canary-settings'?'/canary/settings':action==='playback-canary-run'?'/canary/run':'/status';const result=await monitorCall(env,path,action==='playback-canary-settings'?{enabled:b.enabled,...(b.types?{types:b.types}:{})}:{});if(result.ok&&action!=='playback-canary-status')await directory(env,'/audit-write',{actor:s.username,action});return json(await result.json(),result.status)}
 if(action==='playback-health'){const r=await env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName('__smn_operations_v1')).fetch('https://private/operations/read',{method:'POST',body:'{}'});return json(await r.json(),r.status)}
 if(action==='private-diagnostic-report'){
  const r=await env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName(PRIVATE_DIAGNOSTIC_OBJECT)).fetch('https://private/private-diagnostic/status',{method:'POST',body:'{}'}),response=json(await r.json(),r.status);response.headers.set('Cache-Control','no-store');return response;
 }
 if(['alerts-status','alerts-settings','alerts-check','alerts-test'].includes(action)){
  const paths={'alerts-status':'/status','alerts-settings':'/settings','alerts-check':'/tick','alerts-test':'/test'};
  const result=await monitorCall(env,paths[action],action==='alerts-settings'?{enabled:b.enabled,channel:b.channel,to:b.to,from:b.from,apiKey:b.apiKey}:{});
  if(result.ok&&action==='alerts-settings')await directory(env,'/audit-write',{actor:s.username,action:'alerts_changed'});
  if(action==='alerts-check'&&result.ok){await result.body?.cancel();const status=await monitorCall(env,'/status');return json(await status.json(),status.status)}
  return json(await result.json(),result.status);
 }
 const record=async(action,target=null)=>directory(env,'/audit-write',{actor:s.username,action,target});
 const paths={users:"/users",save:"/save",delete:"/delete",overview:"/overview"};
 if(action==='provider-dashboard'){
  let refreshError=null;
  if(b.refresh===true&&(await (await directory(env,'/providers')).json()).length){
   try{await requestPoolRefresh(env,true)}catch(error){refreshError=error.message==='provider_inactive'?'El proveedor no tiene cuentas activas disponibles.':'No se pudo revalidar el proveedor. Se muestra el último inventario guardado.'}
  }
  const r=await directory(env,'/provider-dashboard');return json({...await r.json(),refreshError},r.status);
 }
 if(action==='connections'){const list=await (await directory(env,'/providers')).json();return json(list.map(p=>({source:p.source,name:p.name||p.username,username:p.username,mode:p.mode,url:p.url||(p.mode==='panel'?'http://ccf.center:8444/NYzkggyG/':ORIGIN),origin:p.origin||ORIGIN})))}
 if(action==='provider-remove'){const r=await directory(env,'/provider-remove',{source:b.source});if(r.ok)await record('provider_removed',b.source);return json(await r.json(),r.status)}
 if(action==='provider-save'){
  try{const list=await (await directory(env,'/providers')).json(),old=b.source?list.find(p=>p.source===b.source):null;if(b.source&&!old)return json({error:'not_found'},404);
  const username=String(b.username||old?.username||'').trim(),mode=b.mode||old?.mode||'single',url=validateServerUrl(b.url||old?.url||(mode==='panel'?'http://ccf.center:8444/NYzkggyG/':ORIGIN),mode==='panel'),origin=validateServerUrl(b.origin|| (mode==='panel'?new URL(url).origin:url));
  let password=String(b.password||'');if(!password&&old){const d=await unticket(env,old.encrypted);password=d?.password||''}if(!username||!password)return json({error:'credentials_required'},400);
  let raw,inventory,kind;if(mode==='panel'){const read=await readPanel(username,password,url,{inventory:true});raw=read.lines;inventory=read.inventory;kind='reseller'}else{const a=await validateAccount(username,password,origin,6000,undefined,env.CCF_ENTRY_TRANSPORT==='tcp');if(!a)return json({error:'provider_invalid'},400);raw=[{id:'single:'+username.toLowerCase(),username,password,maxConnections:Math.min(3,Number(a.user_info.max_connections)||3),external:Number(a.user_info.active_cons)||0}];inventory=raw.map(l=>({...l,status:'active',expiresAt:Number(a.user_info.exp_date)>0?Number(a.user_info.exp_date)*1000:null}));kind='provider'}
  const defaultUrl=mode==='panel'?'http://ccf.center:8444/NYzkggyG/':ORIGIN;const source=old?.source||(url===defaultUrl?mode+':'+username.toLowerCase():mode+':'+await hashId(url+'|'+username.toLowerCase()));
  const encrypted=await ticket(env,{kind,origin,username,password,exp:Date.now()+10*365*86400000});const response=await directory(env,'/provider-add',{source,encrypted,username,mode,url,origin,name:String(b.name||old?.name||username).slice(0,80),lines:await encryptedLines(env,raw,origin),inventory:await safeInventory(env,inventory,origin)});if(response.ok)await record('provider_saved',source);return json(await response.json(),response.status);
  }catch(e){return json({error:e.message==='invalid_server_url'?e.message:e.message.startsWith('panel_')?e.message:'provider_unavailable'},502)}
 }
 if(!paths[action])return json({error:"operation_not_allowed"},403);const r=await directory(env,paths[action],b);if(r.ok&&['save','delete'].includes(action))await record(action==='save'?'user_saved':'user_deleted',b.username);return json(await r.json(),r.status);
}
function publicTitle(x){const {page,episodes,preferredEmbed,...item}=x;return item}
function proxiedMedia(origin,t,url){return origin+"/gnula-media?t="+encodeURIComponent(t)+"&path="+encodeURIComponent(url)}
async function gnulaMedia(req,env,u,ctx){const t=u.searchParams.get("t")||"",d=await unticket(env,t);if(d?.kind!=="gnula"||!(await sessionCall(env,d.sid,"/check")).ok)return json({error:"session_expired"},401);
 if(d.exclusiveId){const row=await directory(env,'/exclusive-item-read',{id:d.parentId});if(!row.ok)return json({error:'title_not_allowed'},410);const current=selectExclusive([await row.json()],d.exclusiveId);if(!current||!current.row.visible||current.row.playbackRevision!==d.playbackRevision)return json({error:'title_not_allowed'},410);}
 const base=new URL(d.source),target=new URL(u.searchParams.get("path")||d.source);const resourceDirectory=base.pathname.slice(0,base.pathname.lastIndexOf("/")+1);
 if(!allowedGnula(target)||target.hostname!==base.hostname||!target.pathname.startsWith(resourceDirectory))return json({error:"media_not_allowed"},403);
 const headers=new Headers({"User-Agent":"Mozilla/5.0"});if(req.headers.has("range"))headers.set("range",req.headers.get("range"));const r=await fetch(target.href,{headers,redirect:"manual"});if(r.status>=300&&r.status<400)return json({error:"media_redirect_not_allowed"},502);
 if(!r.ok)return json({error:"media_unavailable"},r.status===404?404:502);
 const out=new Headers(cors);for(const n of ["content-type","content-length","content-range","accept-ranges"])if(r.headers.has(n))out.set(n,r.headers.get(n));
 if(target.pathname.endsWith(".m3u8")){const text=await r.text();if(!text.startsWith("#EXTM3U"))return json({error:"invalid_playlist"},502);const rewrite=x=>{const url=new URL(x,target);if(!allowedGnula(url)||url.hostname!==base.hostname||!url.pathname.startsWith(resourceDirectory))throw Error("playlist_url_not_allowed");return proxiedMedia(u.origin,t,url.href)};
 const playlist=text.split(/\r?\n/).map(line=>!line.trim()?line:line.startsWith("#")?line.replace(/URI="([^"]+)"/g,(_,url)=>'URI="'+rewrite(url)+'"'):rewrite(line.trim())).join("\n");out.delete("content-length");out.set("content-type","application/vnd.apple.mpegurl");return new Response(req.method==="HEAD"?null:playlist,{headers:out})}
 return guardPlaybackExpiry(new Response(req.method==="HEAD"?null:r.body,{status:r.status,headers:out}),d.exp,req.signal,()=>directory(env,"/release-session",{sid:d.sid}),ctx)
}

async function observedWebStream(object,req,ctx,trace){
 const env=object.env,u=new URL(req.url),d=await unticket(env,u.searchParams.get('t')||'');
 const observe=d?.provider_id&&d.lease_id&&!d.xtream&&!d.resource&&!d.comparison&&(d.type!=='live'||d.ext!=='m3u8')&&req.method==='GET';
 const key=d?.lease_id+':'+d?.request_id,now=Date.now();object.signalReports??=new Map();
 for(const [id,at]of object.signalReports)if(at<now-300000)object.signalReports.delete(id);
 const fresh=observe&&!object.signalReports.has(key);if(fresh){if(object.signalReports.size>=128)object.signalReports.delete(object.signalReports.keys().next().value);object.signalReports.set(key,now)}
 const report=async(ok,httpStatus,evidence,cause={})=>{if(!fresh)return;await reportLiveResult(directory,env,{sid:d.sid,request_id:d.request_id},{lease_id:d.lease_id,provider_id:d.provider_id},ok,Date.now()-now,'signal',{httpStatus,evidence,...cause});if(!ok)await directory(env,'/release',{sid:d.sid,lease_id:d.lease_id,request_id:d.request_id,reason:'upstream_failed'});};
 try{const response=await serverStreamDirect(req,env,u,ctx,trace,object);if([410,416].includes(response.status)||req.signal.aborted){if(fresh)object.signalReports.delete(key)}else if(response.ok)deferPlaybackReport(ctx,()=>report(true,undefined,initialMediaEvidence(response)));else await report(false,response.status,undefined,responseMediaFailure(response));return response}
 catch(error){if(!req.signal.aborted&&!['playback_superseded','media_origin_unapproved'].includes(error.message))await report(false,error.message==='live_startup_timeout'?504:undefined,undefined,error.message==='live_startup_timeout'?{errorOrigin:'local_deadline',serviceError:'live_startup_timeout'}:{});throw error}
}
async function serverStream(req,env,u,ctx,trace){
 const d=await unticket(env,u.searchParams.get('t')||'');if(!d?.sid||!['movie','series','live'].includes(d.type))return new Response('Expired',{status:410,headers:cors});
 // Keep video parsing, byte-range recovery and stream callbacks out of the
 // front-door request's small CPU budget. One relay per session avoids a shared
 // bottleneck; control-plane revocation and provider capacity remain separate.
 if(u.pathname!=='/stream' && u.pathname!==signedStreamPath(d))return new Response('Expired',{status:410,headers:cors});
 const canonical=new URL(u);canonical.pathname='/stream';
 if(!d.resource)trace?.identify(d.type);const response=await env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName('__smn_media_v1:'+d.sid)).fetch(new Request(canonical.href,req));if(trace)trace.merge(response);return consumeInitialEvidence(response);
}
async function ownPlaybackControl(env,session,target,{signal,deadline}){
 const url=new URL(target.url),d=await unticket(env,url.searchParams.get('t')||'');
 const diagnostic=targetedSession(session,env),allowedType=diagnostic?targetedTicket(d,env)?.key===diagnostic.key:['live','series'].includes(d?.type);
 if(url.origin!=='https://api.snaptvnow.com'||url.pathname!=='/stream'||!session.canary||!session.comparison||session.username!==env.PLAYBACK_CANARY_USERNAME||!d?.canary||!d.comparison||d.sid!==session.sid||d.lease_id!==target.lease_id||d.request_id!==target.request_id||!allowedType||session.targetedCase&&!diagnostic||!['ts','mp4','mkv','webm','avi','mov','m4v'].includes(d.ext)||d.resource||!/^\d{1,16}$/.test(String(d.id)))throw Error('media_origin_unapproved');
 if(!(await sessionCall(env,session.sid,'/check')).ok||!(await directory(env,'/lease-check',{sid:d.sid,lease_id:d.lease_id,request_id:d.request_id})).ok)throw Object.assign(Error('playback_superseded'),{status:410});
 if(signal.aborted)throw Error('comparison_timeout');
 const source=d.origin||ORIGIN,start=source+'/'+(d.type==='series'?'series':d.type==='movie'?'movie':'live')+'/'+encodeURIComponent(d.username)+'/'+encodeURIComponent(d.password)+'/'+d.id+'.'+d.ext;
 if(diagnostic&&source!==CCF_MEDIA_ORIGIN)throw Error('media_origin_unapproved');
 const headers=new Headers({'User-Agent':'SnapMovieNow/1.0','Accept-Encoding':'identity'});if(d.type!=='live')headers.set('Range','bytes=0-65535');
 const response=await fetchControlMedia(start,headers,source,{deadline,signal,directCcfEntry:diagnostic?true:env.PLAYBACK_CONTROL_CCF_SOCKET==='true',...(diagnostic?{onResponse:(response,sourceURL)=>attachCaseObservation(response,{caseKey:diagnostic.key,incomingRange:headers.get('range'),outgoingRange:headers.get('range'),transport:'tcp',sourceURL,secret:env.TICKET_SECRET})}:{})});
 if(signal.aborted){void response.body?.cancel().catch(()=>{});throw Error('comparison_timeout')}
 return response;
}
async function appleSegment(req,claim,relay) {
 if(claim.applePart==='init'&&claim.appleInit){
  if(typeof claim.appleInit!=='string'||claim.appleInit.length>5462)throw Error('invalid_apple_segment');
  return appleFragmentResponse(unb64(claim.appleInit),'init',req);
 }
 if(!relay.appleFragments){
  const {convertSegment}=await import('./apple-segment-codec.mjs');
  relay.appleFragments??=createAppleFragments(convertSegment);
 }
 const sourceOrigin=claim.origin||ORIGIN;
 return relay.appleFragments(req,claim,async()=>{
  const source=validatedMediaTarget(new URL(claim.resource),sourceOrigin);
  const headers=new Headers({'User-Agent':'SnapMovieNow/1.0','Accept-Encoding':'identity'});
  const fetched=await fetchValidatedMedia(source.href,headers,'live',sourceOrigin,{deadline:Date.now()+8000,directCcfEntry:relay.env.CCF_ENTRY_TRANSPORT==='tcp',signal:req.signal});
  return fetched.response;
 });
}

async function appleSegmentURL(req,env,u,relay,d,target,sequence,part,meta) {
 const claim={...d,resource:target.href,applePart:part,appleSequence:sequence,appleEpoch:meta.epochMs,hlsExtension:part==='init'?'mp4':'m4s'};
 if(part==='init'){
  const key=JSON.stringify([d.lease_id,d.request_id,d.resource??'',meta.period]);
  const windows=relay.appleInitWindows??=new Map();
  const now=Date.now();for(const [id,entry]of windows)if(entry.until<=now)windows.delete(id);
  const prior=windows.get(key);
  if(prior){if(!prior.url)throw Error('ineligible_apple_stream');return prior.url;}
  if(windows.size>=12)windows.delete(windows.keys().next().value);
  const probe=new Request(req.url,{method:'GET',signal:req.signal});
  try{
   const sample=await appleSegment(probe,claim,relay);
   if(sample.status!==200)throw Error('ineligible_apple_stream');
   const init=await sample.arrayBuffer();
   if(!init.byteLength||init.byteLength>4096)throw Error('invalid_apple_segment');
   claim.appleInit=b64(init);
   const url=u.origin+signedStreamPath(claim)+'?t='+await ticket(env,claim);
   windows.set(key,{url,until:d.exp});
   return url;
  }catch(error){if(!req.signal.aborted)windows.set(key,{url:null,until:Date.now()+10000});throw error;}
 }
 return u.origin+signedStreamPath(claim)+'?t='+await ticket(env,claim);
}

async function serverStreamDirect(req,env,u,ctx,trace,relay){
 const d=await unticket(env,u.searchParams.get('t')||'');if(!d||!['movie','series','live'].includes(d.type)||!/^\d+$/.test(String(d.id)))return new Response('Expired',{status:410,headers:cors});
 const diagnostic=targetedTicket(d,env);if(d.targetedCase&&!diagnostic)return new Response('Expired',{status:410,headers:cors});
 // The selector runs after subscriber authentication. Only its encrypted ticket
 // can carry the private case into this relay; public headers cannot enable it.
 const selected=d.xtream&&d.type==='live'&&d.ext==='ts'&&!d.resource&&req.method==='GET'?validateLiveFlowDiagnostic(env,d.liveFlow):null;
 const flow=selected?createLiveFlowMonitor(selected):null;
 let flowPhase='access';
 const leaseReason=async response=>{if(response.status>=500)return 'access_unavailable';let reason='lease_denied';try{const code=(await response.json()).error;if(['playback_superseded','playback_expired'].includes(code))reason=code}catch{}return reason};
 try{
 let movieAccessChecked=false;
 if(d.xtream&&d.type==='movie'&&!d.resource&&d.lease_id&&req.headers.get('X-SMN-Prepare')==='1'){
  // The session checks local expiry and the directory checks revocation and
  // capacity together, avoiding two startup calls to the same directory.
  const access=await timed(trace,'auth',()=>sessionCall(env,d.sid,'/xtream-movie-check',{lease_id:d.lease_id,request_id:d.request_id,...(d.native_range_id?{native_range_id:d.native_range_id}:{})}));
  void access.body?.cancel().catch(()=>{});
  if(!access.ok)return json({error:'playback_expired'},410);
  // An older session or directory object may return success without checking both.
  movieAccessChecked=access.headers.get('X-SMN-Xtream-Movie-Access')==='checked';
 }
 if(!movieAccessChecked){
  const [access,lease]=await timed(trace,'auth',()=>Promise.all([sessionCall(env,d.sid,'/check'),d.lease_id?directory(env,d.xtream?'/heartbeat':'/lease-check',{lease_id:d.lease_id,sid:d.sid,request_id:d.request_id,...(d.native_range_id?{native_range_id:d.native_range_id}:{})}):Promise.resolve({ok:true})]));
  if(!access.ok){flow?.finish(access.status>=500?'access_unavailable':'session_denied',{status:410});return new Response('Expired',{status:410,headers:cors})}if(!lease.ok){if(flow)flow.finish(await leaseReason(lease),{status:410});return json({error:'playback_expired'},410)}
 }
 // The preparation and the player's first refresh can use different public
 // filenames for the same ticket. A metadata check must leave the warm body for GET.
 const warmKey=u.origin+'|'+u.searchParams.get('t'),warm=liveStarts.get(warmKey);
 if(warm){
  if(warm.until<=Date.now())liveStarts.delete(warmKey);
  else{
   if(req.method==='GET')liveStarts.delete(warmKey);
   flow?.finish('playlist_response',{status:200});
   return new Response(req.method==='HEAD'?null:warm.body,{headers:{...cors,'content-type':'application/vnd.apple.mpegurl',[INITIAL_EVIDENCE_HEADER]:'manifest'}});
  }
 }
 // The encrypted resource ticket binds the original TS object, customer, lease,
 // request and output type. The caller can only choose a byte range of that output.
 if (d.applePart) {
  if (!d.appleFmp4 || !d.resource || !d.xtream || d.type!=='live' || d.ext!=='m3u8' || !d.lease_id) return json({error:'invalid_apple_segment'},410);
  const result=await appleSegment(req,d,relay);
  const lease=await directory(env,'/lease-check',{sid:d.sid,lease_id:d.lease_id,request_id:d.request_id});
  if (!lease.ok||d.exp<=Date.now()) {await result.body?.cancel();return json({error:'playback_expired'},410);}
  for(const [name,value] of Object.entries(cors))if(!result.headers.has(name))result.headers.set(name,value);
  return result;
 }
 const folder=d.type==='series'?'series':d.type==='live'?'live':'movie',start=d.resource||(d.origin||ORIGIN)+'/'+folder+'/'+encodeURIComponent(d.username)+'/'+encodeURIComponent(d.password)+'/'+d.id+'.'+cleanExt(d.ext);
 const sourceOrigin=d.origin||ORIGIN;
 flowPhase='origin';
 const headers=new Headers({'User-Agent':'SnapMovieNow/1.0','Accept-Encoding':'identity'});
 const manifestRequest=d.hlsExtension==='m3u8'||new URL(start).pathname.toLowerCase().endsWith('.m3u8');
 if(!manifestRequest){
  for(const n of ['range','if-range'])if(req.headers.has(n))headers.set(n,req.headers.get(n));
  if(req.method==='HEAD')headers.set('range','bytes=0-0');
 }
 const maximum=diagnostic?8000:d.type==='live'?8000:VOD_STARTUP_MS,deadline=diagnostic?Math.min(d.caseDeadline||d.exp,Date.now()+maximum):!d.resource?(startupDeadline(req,Date.now(),maximum)??Date.now()+maximum):null;const fetched=await timed(trace,'origin',()=>fetchValidatedMedia(start,headers,d.type,sourceOrigin,{deadline,directCcfEntry:env.CCF_ENTRY_TRANSPORT==='tcp',signal:req.signal,...(flow?{flowMonitor:flow}:{})}));let response=fetched.response;const next=fetched.url;
 flow?.setStatus(response.status);
 flowPhase='lease';
 const checkedLease=d.lease_id?await directory(env,"/lease-check",{sid:d.sid,lease_id:d.lease_id,request_id:d.request_id,...(d.native_range_id?{native_range_id:d.native_range_id}:{})}).catch(error=>{
  // The origin is already open, but its body has not been handed to the player.
  // Cancel it on a directory failure without delaying the existing error response.
  void response.body?.cancel().catch(()=>{});
  throw error;
 }):null;
 if(checkedLease&&!checkedLease.ok){if(flow)flow.finish(await leaseReason(checkedLease),{status:410});await response.body?.cancel().catch(()=>{});return json({error:"playback_expired"},410)}
 flowPhase='origin';
 if(diagnostic)response=await attachCaseObservation(response,{caseKey:diagnostic.key,method:req.method,incomingRange:req.headers.get('range'),outgoingRange:headers.get('range'),ifRangePresent:headers.has('if-range'),transport:isApprovedMediaIP(new URL(next),sourceOrigin)||env.CCF_ENTRY_TRANSPORT==='tcp'?'tcp':'hostname',sourceURL:next,secret:env.TICKET_SECRET});
 const playlist=response.ok&&(d.hlsExtension==='m3u8'||/mpegurl/i.test(response.headers.get('content-type')||'')||new URL(next).pathname.toLowerCase().endsWith('.m3u8'));
 if(response.ok&&!playlist&&deadline!==null){
  const documentType=d.xtream&&d.type==='live'&&d.ext==='ts'&&!d.resource&&req.method==='GET'
   &&(!headers.has('range')||/^bytes=0-\d*$/i.test(headers.get('range')))
   ?liveTsDocumentType(response.headers.get('content-type')):null;
  response=await timed(trace,'first_byte',()=>readInitialMedia(response,deadline,documentType));
 }
 if(response.ok&&d.type==='live'&&d.ext==='m3u8'&&!d.resource&&!playlist){await response.body?.cancel();throw Error('invalid_playlist')}
 // Signed HLS endpoints often have no filename extension. Recover every finite
 // binary playlist resource by its declared byte range, including redirects.
 if(!diagnostic&&!playlist&&(d.resource||d.type!=='live'))response=recoverMedia(response,async(range,validator)=>{const h=new Headers(headers);h.set('range',range);if(validator)h.set('if-range',validator);return (await fetchValidatedMedia(start,h,d.type,sourceOrigin,{directCcfEntry:env.CCF_ENTRY_TRANSPORT==='tcp',signal:req.signal})).response},async()=>!req.signal.aborted&&(await sessionCall(env,d.sid,'/check')).ok&&(!d.lease_id||(await directory(env,d.xtream?'/heartbeat':'/lease-check',{sid:d.sid,lease_id:d.lease_id,request_id:d.request_id,...(d.native_range_id?{native_range_id:d.native_range_id}:{})})).ok));
 const out=new Headers(cors);for(const n of ['content-type','content-length','content-range','accept-ranges','etag','last-modified'])if(response.headers.has(n))out.set(n,response.headers.get(n));
 // This code describes a received HTTP status, not ultimate provider fault.
 // Generate it after the whitelist; a provider cannot forge a local deadline.
 if(response.status===504)out.set('X-SMN-Error-Code','upstream_unavailable');
 if(diagnostic)for(const name of [CASE_OBSERVATION_HEADER,'X-SMN-Case-Source','X-SMN-Case-Validator'])if(response.headers.has(name))out.set(name,response.headers.get(name));
 if(response.ok&&!d.resource&&!playlist&&deadline!==null&&req.method==='GET')out.set(INITIAL_EVIDENCE_HEADER,'bytes');
 if(playlist){
  if(response.status===206){
   const range=/^bytes 0-(\d+)\/(\d+)$/.exec(response.headers.get('content-range')||'');
   const total=Number(range?.[2]);
   if(!Number.isSafeInteger(total)||total<1||Number(range[1])!==total-1){await response.body?.cancel();throw Error('invalid_playlist')}
  }
  // Byte offsets, lengths and validators of the origin playlist no longer
  // describe the generated signed URLs. Binary segment ranges stay untouched.
  for(const name of ['content-length','content-range','accept-ranges','etag','last-modified'])out.delete(name);
  out.set('content-type','application/vnd.apple.mpegurl');
  if(req.method==='HEAD'){await response.body?.cancel();return new Response(null,{headers:out})}
 }
 if(req.method==='HEAD'){
  if(response.status===416){
   // The representation size in bytes */N is not the error body's length.
   // Preserve only bounded unsatisfied-range metadata on the unchanged 416.
   if(!/^bytes \*\/\d{1,20}$/i.test(out.get('content-range')||''))out.delete('content-range');
   if(!/^(bytes|none)$/i.test(out.get('accept-ranges')||''))out.delete('accept-ranges');
  }else{const total=response.headers.get('content-range')?.match(/\/(\d+)$/)?.[1];if(total)out.set('content-length',total);out.delete('content-range')}
  await response.body?.cancel();return new Response(null,{status:response.status===206?200:response.status,headers:out})
 }
 if(playlist){const text=await timed(trace,'first_byte',()=>readLivePlaylist(response,deadline));if(!text.startsWith('#EXTM3U'))throw Error('invalid_playlist');const master=/^#EXT-X-(?:STREAM-INF|I-FRAME-STREAM-INF|MEDIA):/m.test(text);
 const simpleMaster=master&&!/^#EXT-X-(?:MEDIA:|I-FRAME-STREAM-INF:|SESSION-KEY:)/m.test(text);
 const proxy=async(value,playlistReference=false,keyReference=false)=>{
  const target=validatedMediaTarget(new URL(value,next),sourceOrigin);
  const claim={...d,resource:target.href};
  if(master&&!simpleMaster)delete claim.appleFmp4;
  if(d.xtream&&d.type==='live'&&d.ext==='m3u8')claim.hlsExtension=liveHlsResourceExtension(target,playlistReference,keyReference);
  return u.origin+signedStreamPath(claim)+'?t='+await ticket(env,claim);
 };
 // Prepare is only the bounded origin check that creates a stable signed master.
 // Expensive conversion starts on the first actual media-playlist GET.
 const deferAppleProbe=d.appleFmp4&&!master&&!d.resource&&req.headers.get('X-SMN-Prepare')==='1';
 let transformed=null;
 if(d.appleFmp4&&!master&&!deferAppleProbe){
  try{transformed=await appleFragmentPlaylist(text,(value,sequence,part,meta)=>appleSegmentURL(req,env,u,relay,d,validatedMediaTarget(new URL(value,next),sourceOrigin),sequence,part,meta));}
  catch(error){if(req.signal.aborted||error.message==='media_origin_unapproved')throw error;}
 }
 const lines=transformed?null:await Promise.all(text.split(/\r?\n/).map(async line=>{
  if(!line.trim())return line;
  if(!line.startsWith('#'))return proxy(line.trim(),master);
  // A simple provider master may announce MP2 while the selected child publishes AAC.
  if(d.appleFmp4&&simpleMaster&&line.startsWith('#EXT-X-STREAM-INF:'))
   line=line.replace(/([:,])CODECS="[^"]*"(,?)/,(all,delimiter,trailing)=>delimiter===':'?':':trailing?',':'');
  const playlistReference=/^#EXT-X-(?:MEDIA|I-FRAME-STREAM-INF|RENDITION-REPORT):/.test(line);
  const keyReference=/^#EXT-X-(?:SESSION-KEY|KEY):/.test(line);
  for(const match of line.matchAll(/\bURI="([^"]+)"/g))line=line.replace(match[0],'URI="'+await proxy(match[1],playlistReference,keyReference)+'"');
  return line;
 }));const body=transformed??lines.join('\n');
 if(req.headers.get('X-SMN-Prepare')==='1'&&!d.resource){
  // Xtream can return this already-rewritten master directly. An initial media
  // playlist still needs its signed refresh URL and warm first response.
  if(d.xtream&&d.type==='live'&&d.ext==='m3u8'&&master){
   out.set('X-SMN-Prepared-Master','1');
  }else if(!deferAppleProbe)rememberLiveStart(warmKey,body);
 }
 if(!d.resource)out.set(INITIAL_EVIDENCE_HEADER,'manifest');flow?.finish('playlist_response');return new Response(body,{headers:out})}
 const result=new Response(response.body,{status:response.status,headers:out});
 if(flow&&!response.ok)flow.finish('startup_failed',{status:response.status});
 if(d.xtream&&!d.resource&&d.ext!=='m3u8')return guardXtreamResponse(result,async()=>{
  const session=await sessionCall(env,d.sid,'/check');if(!session.ok)return flow?{ok:false,reason:session.status>=500?'access_unavailable':'session_denied'}:false;
  const heartbeat=await directory(env,'/heartbeat',{sid:d.sid,lease_id:d.lease_id,request_id:d.request_id,...(d.native_range_id?{native_range_id:d.native_range_id}:{})});
  if(!flow||heartbeat.ok)return heartbeat.ok;
  // This internal response is bounded by our own heartbeat contract. Only two
  // allowlisted codes are recorded; no response/error text enters the log.
  return {ok:false,reason:await leaseReason(heartbeat)};
 },()=>directory(env,'/release',{sid:d.sid,lease_id:d.lease_id,request_id:d.request_id,...(d.native_range_id?{native_range_id:d.native_range_id}:{})}),ctx,req.signal,d.exp,{waitForRelease:d.type!=='live',allowBufferedPause:d.type!=='live',...(flow?{flowMonitor:flow}:{})});
 return guardPlaybackExpiry(result,d.exp,req.signal,()=>directory(env,"/release-session",{sid:d.sid}),ctx);
 }catch(error){flow?.finish(req.signal.aborted?'client_abort':['access','lease'].includes(flowPhase)?'access_unavailable':error?.message==='media_timeout'?'origin_silence':error?.message==='truncated_http_body'?'origin_truncated':'startup_failed');throw error}
}

const ownedMediaBootstrap=createOwnedMediaBootstrap();
let localAuditQueued=false;
function localAuditBootstrap(env,ctx){
 if(localAuditQueued||!ctx?.waitUntil||!env.PLAYBACK_SESSIONS||!localAuditEnabled(env))return;localAuditQueued=true;
 ctx.waitUntil(env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName('__smn_local_tv_audit_20261104_v1')).fetch('https://private/local-tv-audit-start',{method:'POST',body:'{}'}).then(response=>response.body?.cancel()).catch(()=>console.error({event:'local_tv_audit_start',reason:'unavailable'})));
}
const exclusives=createExclusiveService({directory,sessionCall,ticket,unticket,resolveGnula,requestConnectionClient,guardXtreamResponse,
 prepareProvider:async(req,env,session,row,episode,context)=>{
  const body={op:'stream_token',access_token:await ticket(env,session),type:'series',id:episode.upstreamId,series_id:row.providerBinding.seriesId,server:row.providerBinding.server,ext:episode.container_extension,request_id:crypto.randomUUID(),revision:1};
  const response=await handleRequest(new Request('https://api.snaptvnow.com/',{method:'POST',headers:{'Content-Type':'application/json','User-Agent':req.headers.get('User-Agent')||'SNAPTVNOW'},body:JSON.stringify(body),signal:req.signal}),env,context||{waitUntil:p=>p.catch(()=>{})});
  const prepared=await response.json();if(!response.ok)throw Object.assign(Error(prepared.error||'source_unavailable'),{status:response.status});
  const target=new URL(prepared.url);if(target.origin!=='https://api.snaptvnow.com'||target.pathname!=='/stream'||!target.searchParams.get('t'))throw Error('provider_media_scope');return prepared;
 },providerMedia:(req,env,ctx)=>handleRequest(req,env,ctx)});
const catalogDeps={cors,exclusives,directory,registry,sessionCall,ticket,managedPlayback,serverStream,json,catalogCredentials:async(env,server,ctx)=>(await catalogCredentials(env,server,ctx,3)).map(p=>({...p,origin:p.origin||ORIGIN}))};
const lqsaBootstrap=createLqsaBootstrap({directory,catalogFactory:(env,ctx)=>createProviderCatalog(catalogDeps,env,ctx)});
const comedyProviderCompletion=createComedyProviderCompletion({directory,catalogFactory:(env,ctx)=>createProviderCatalog(catalogDeps,env,ctx),probe:async(env,ctx,sample)=>{
 const adapter=ownPlaybackCanaryAdapter({env,storage:{async get(){},async put(){},async delete(){}},directory,ownSession,ticket,sessionCall,request:request=>traceRequest(request,trace=>handleRequest(request,env,ctx,trace))});
 return runPlaybackCanary({username:env.PLAYBACK_CANARY_USERNAME,type:'series',diagnostic:true,sample},adapter);
}});
const xtreamRequest=createXtreamBridge(catalogDeps);
const liveProcessingAdmin=createLiveProcessingAdmin({directory,catalog:(env,ctx)=>createProviderCatalog(catalogDeps,env,ctx,{timeoutMs:5000})});
async function sealPortalConfig(env,value){const iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('reseller-portal:'+PORTAL_ACCOUNT)},await aesKey(env.TICKET_SECRET),new TextEncoder().encode(JSON.stringify(value))),raw=new Uint8Array(12+data.byteLength);raw.set(iv);raw.set(new Uint8Array(data),12);return b64(raw)}
async function openPortalConfig(env,value){try{const raw=unb64(value);return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12),additionalData:new TextEncoder().encode('reseller-portal:'+PORTAL_ACCOUNT)},await aesKey(env.TICKET_SECRET),raw.slice(12))))}catch{return null}}
async function portalRecipient(env){let stored=await (await directory(env,'/reseller-portal-recipient',{accountId:PORTAL_ACCOUNT})).json();if(!stored){const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']),jwk=await crypto.subtle.exportKey('jwk',pair.privateKey),encrypted=await sealPortalConfig(env,{recipientKey:jwk});stored=await (await directory(env,'/reseller-portal-recipient-ensure',{accountId:PORTAL_ACCOUNT,encrypted})).json();}const value=await openPortalConfig(env,stored.encrypted),jwk=value.recipientKey,privateKey=await crypto.subtle.importKey('jwk',jwk,{name:'ECDH',namedCurve:'P-256'},false,['deriveBits']);return {privateKey,publicKey:{kty:'EC',crv:'P-256',x:jwk.x,y:jwk.y,ext:true}}}
const ownerAdminAccess=createOwnerAdminAccess({ticket,unticket,sessionCall});
const ccfExporter=createCcfExporter({directory,unticket,readPanelRecord});
const allOriginConnections=createAllOriginConnections({sources:async env=>(await directory(env,'/providers')).json(),snapshot:async(env,source,key,monitor)=>env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName('__smn_ccf_origin_all_v1:'+key)).fetch('https://private/ccf-origin-snapshot',{method:'POST',body:JSON.stringify({source,key,...(monitor?{monitor}:{})})})});
const rotatePortalConfig=createGatewayRotation({directory,openConfig:openPortalConfig,sealConfig:sealPortalConfig});
const resellerBridgeRequest=createResellerBridge(directory,undefined,{rotatePortalConfig,allOriginConnections,ccfExport:(env,body)=>ccfExporter(env,body),ownerAccess:(env,action,body)=>ownerAdminAccess.bridge(env,action,body),sealConfig:(env,body)=>sealPortalConfig(env,body),portalRecipient,mediaProbe:(env,body,ctx)=>probeResellerMedia(env,body,{unticket,sessionCall,directory,origin:ORIGIN,fetchMedia:fetchValidatedMedia,allocate:(env,session,server)=>managedPlayback(env,session,server,ctx),channel:async(env,session,id,server)=>{const permissions=contentPermissions(await (await directory(env,'/permissions',{username:session.username})).json());if(!permissions.tv)throw Error('content_disabled');const catalog=createProviderCatalog(catalogDeps,env,ctx),rows=await catalog('get_live_streams',server),allowed=permissions.adults?rows:await createAdultPolicy(catalog).filter('get_live_streams',rows);return allowed.find(row=>String(row.stream_id)===id&&String(row._server||'ccf')===server);}})});
const portalConfig=async env=>{const stored=await (await directory(env,'/reseller-portal-config',{accountId:PORTAL_ACCOUNT})).json();return stored?.encrypted?openPortalConfig(env,stored.encrypted):null;};
const resellerPortalRequest=createResellerPortal({getConfig:portalConfig,catalog:env=>boxpanelCall(env,{action:'boxpanel-catalog'},{role:'public'}),boxpanel:(env,body,accountId)=>boxpanelCall(env,body,{role:'reseller',accountId})});
const ownerPortalRequest=createOwnerPortal({getConfig:portalConfig,refreshLive:(env,ctx)=>createProviderCatalog(catalogDeps,env,ctx,{timeoutMs:6500}),supportCall:async(env,body,ctx)=>{
 const response=await directory(env,'/client-support-portal',body);
 if(response.ok&&body.action==='client-support-incident-save'&&ctx?.waitUntil)try{ctx.waitUntil(directory(env,'/audit-write',{actor:'owner',action:'client_support_followup',target:body.confirmedUsername}).then(r=>r.body?.cancel()).catch(()=>{}));}catch{}
 return response;
}});
const telegramTick=createTelegramTick({getConfig:portalConfig});
const boxClientRequest=createBoxClient({call:boxpanelCall});
async function handleRequest(req,env,ctx,trace){
const u=new URL(req.url);
if (u.protocol !== 'https:' && (
  ['/admin', '/reseller-bridge', '/bounded-ts-diagnostic', '/owner-panel'].includes(u.pathname) ||
  u.pathname.startsWith('/owner-panel/') || u.pathname.startsWith('/api/boxpanel/builds/')
)) {
  const denied = requireControlHTTPS(req);
  if (denied) return denied;
}
const boxClientResult=await boxClientRequest(req,env);if(boxClientResult)return boxClientResult;
if(matchesOwnerPortal(req))return ownerPortalRequest(req,env,ctx);if(matchesResellerPortal(req))return resellerPortalRequest(req,env);
if(req.method==='POST'&&req.headers.get('Cookie')?.includes('__Host-smn_')&&!canUseCookie(req,env))return json({error:'origin_not_allowed'},403);
if(req.headers.get('Origin')&&!allowedOrigins(env).has(req.headers.get('Origin'))&&req.method==='POST')return json({error:'origin_not_allowed'},403);
if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
if(u.pathname==='/bounded-ts-diagnostic'&&req.method==='POST')return boundedTsRoute(req,env,ctx,{unticket,cookieToken,sessionCall,directory,registry,validatedMediaTarget,catalog:(env,ctx)=>createProviderCatalog(catalogDeps,env,ctx)});
if(u.pathname==="/health")return json({ok:true,service:"snapmovienow-edge",version:SERVICE_VERSION,clientSupport:{enabled:true,schema:1,scope:"account",retentionDays:30},privateDiagnostics:{enabled:privateDiagnosticEnabled(env),intervalMinutes:5,access:'private_cloudflare_observability',schema:1},providerRotation:{...ROTATION_POLICY,enabled:rotationEnabled(env)},...await publicHealthSnapshot(env),capabilities:['client-support-v1','reseller-service-monitor-v1','xtream','admin-recovery-renewal','backup-integrity','native-profile','metric-retry','admin-credentials-rotation','isolated-backup-recovery','xtream-series-diagnostic','operational-alerts','rotating-media-origins','admin-user-activity','admin-user-comments','reseller-bridge-v1','private-media-diagnostics-v1','live-startup-budget-v1','native-playback-release-v1','viewer-provider-affinity-v1','persistent-provider-assignment-v1','safe-daily-provider-rotation-v1','private-server-diagnostic-report-v1','vod-startup-budget-v1','hedged-detail-catalog-v1','first-media-byte-check-v1','playback-stage-timings-v1','provider-circuit-recovery-v1','own-account-playback-canary-v1','performance-release-gate-v1','bounded-catalog-lookups-v1','shared-provider-validation-v1','customer-priority-playback-v1','indexed-playback-policy-v1','owner-playback-comparison-v1','pelisflix-voe-v1','official-local-tv-v1','private-owned-media-v1','existing-series-supplement-v1','series-usage-sessions-v1']});
if(u.pathname==='/reseller-bridge')return resellerBridgeRequest(req,env,ctx);
if(u.pathname==='/local-tv-health'&&req.method==='GET'){
 try{return json(await (await env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName('__smn_local_tv_audit_20261104_v1')).fetch('https://private/local-tv-audit-status')).json());}catch{return json({state:'unavailable'},503)}
}
// Read-only feature health: no titles, sources, tickets or customer data.
if(u.pathname==='/exclusive-owned-health'&&req.method==='GET'){
 try{const [connected,verified]=await Promise.all([directory(env,'/owned-media-status'),env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName(OWNED_VERIFICATION_OBJECT)).fetch('https://private/owned-media-verification-status')]);return json({...await connected.json(),verification:await verified.json()});}catch{return json({connected:false,verification:{state:'unavailable'}},503)}
}
if(u.pathname==='/exclusive-owned-authorize'){try{return await exclusives.authorizeOwned(req,env)}catch(e){return json({error:e.status?e.message:'authorization_unavailable'},e.status||503)}}
if(u.pathname==='/exclusive-media'&&['GET','HEAD'].includes(req.method)){try{return await exclusives.media(req,env,ctx)}catch(e){return json({error:e.message},e.status||502)}}
if(/^\/exclusive-cover\/[a-f0-9]{64}$/.test(u.pathname)&&['GET','HEAD'].includes(req.method)){const image=await exclusives.cover(env,u.pathname.split('/').at(-1));return req.method==='HEAD'?new Response(null,{status:image.status,headers:image.headers}):image;}
if (u.pathname.startsWith(snapPromoPath)) return snapPromoRoute(req, env, unticket, sessionCall);
  if (u.pathname === "/player_api.php" && u.searchParams.get("action") === "get_live_streams") snapPromoWarmup(ctx);
  if(matchesXtream(u.pathname))return xtreamRequest(req,env,ctx,trace);
if(u.pathname==="/admin"&&req.method==="POST"){try{return await adminRequest(req,env,ctx)}catch(e){return json({error:["body_too_large","invalid_json"].includes(e.message)?e.message:"admin_unavailable"},e.message==="body_too_large"?413:e.message==="invalid_json"?400:502)}}
if(u.pathname==="/gnula-media"&&["GET","HEAD"].includes(req.method)){try{return await gnulaMedia(req,env,u,ctx)}catch{return json({error:"media_unavailable"},502)}}
if(isSignedStreamPath(u.pathname)&&['GET','HEAD'].includes(req.method)){const headers=new Headers(req.headers);headers.delete('X-SMN-Prepare');headers.delete('X-SMN-Startup-Deadline');const mediaRequest=new Request(req,{headers});try{return await serverStream(mediaRequest,env,u,ctx,trace)}catch(e){return json({error:e.message==='media_origin_unapproved'?'media_origin_unapproved':'stream_unavailable'},502)}}
if(req.method!=="POST")return json({error:"method_not_allowed"},405);
const support=createClientSupportObservation({ctx,method:req.method,access:'api',serviceCheck:requestConnectionClient(req).serviceCheck===true,write:async body=>{const response=await directory(env,'/client-support-observe',body);await response.body?.cancel();}});
try{const b=await readLimitedJSON(req),op=String(b.op||"");if(!["auth","logout","gnula_catalog","gnula_series_info","gnula_token","stream_token","session_info","playback_heartbeat","playback_release","playback_cancel","profile_get","profile_patch","playback_metric"].includes(op)&&!Object.hasOwn(actions,op))return json({error:"operation_not_allowed"},403);
if(op==="auth"){
 const transportResponse = requireControlHTTPS(req);
 if (transportResponse) return transportResponse;
 if(!b.username||!b.password)return json({error:'credentials_required'},400);
 const has=await (await directory(env,"/has",{username:b.username})).json();let session,a;
 if(has.exists){const r=await directory(env,"/login",{username:b.username,password:b.password,client:req.headers.get("CF-Connecting-IP")||"unknown",connection:requestConnectionClient(req)});if(!r.ok)return json(await r.json(),r.status);const user=await r.json();session=await ownSession(env,user);a=accountInfo(session)}
 else{
  if(env.ENVIRONMENT==='staging')return json({error:'invalid_credentials'},401);
  const budget={username:String(b.username),client:req.headers.get('CF-Connecting-IP')||'unknown'},allowed=await directory(env,'/legacy-auth-begin',budget);
  if(!allowed.ok){const response=json(await allowed.json(),allowed.status),retry=allowed.headers.get('Retry-After');if(retry)response.headers.set('Retry-After',retry);return response;}
  await allowed.body?.cancel();
  a=await validateAccount(String(b.username),String(b.password),ORIGIN,6000,undefined,env.CCF_ENTRY_TRANSPORT==='tcp');if(!a)return json({error:"invalid_credentials"},401);
  session=await createSession(env,String(b.username),String(b.password),Number(a.user_info.exp_date)>0?Number(a.user_info.exp_date)*1000:null);
  // A cleanup failure must not invalidate an already verified, created session.
  try{const cleared=await directory(env,'/legacy-auth-success',budget);await cleared.body?.cancel();}catch{}
  a={...a,server_time:Date.now(),session_expires_at:session.exp,account_expires_at:session.accountExpiresAt};
 }
 const old=await unticket(env,String(b.access_token||""));if(old?.kind==="session"&&old.username===session.username){await directory(env,"/release-session",{sid:old.sid});await sessionCall(env,old.sid,"/logout")}
 const token=await ticket(env,session);return withSessionCookie(json({...a,access_token:b.browser_cookie&&canUseCookie(req,env)?null:token}),req,env,"session",token,Math.max(0,Math.floor((session.exp-Date.now())/1000)));
}
let session=await timed(trace,'auth',()=>unticket(env,String(b.access_token||cookieToken(req,env,"session"))));if(session?.kind!=="session"||!(await timed(trace,'auth',()=>sessionCall(env,session.sid,"/check"))).ok)return json({error:"session_required"},401);
const permissions=contentPermissions(session.managed?await (await directory(env,'/permissions',{username:session.username})).json():null);session.permissions=permissions;
if(session.managed){const type={live:'live',vod:'movie',series:'series'}[op];if(type)support.start(session,{kind:'catalog',type,selection:b.server?'source':'all'});else if(op==='stream_token')support.start(session,{kind:'playback',type:['live','series'].includes(b.type)?b.type:'movie'});}
const catalogCost=(op==='vod_info'||op==='stream_token'&&String(b.type||'movie')==='movie')?trace?.movieCatalog(op):null;
const rawCatalog=createProviderCatalog(catalogDeps,env,ctx,{catalogCost}),catalog=(...args)=>timed(trace,'catalog',()=>rawCatalog(...args)),adultPolicy=createAdultPolicy(catalog,rawCatalog.inspect);
if(op==='session_info')return json(accountInfo(session));
if(op==='playback_metric'){
 if(!session.managed)return json({ok:true,ignored:true});
 const pool=await (await directory(env,'/pool')).json(),servers=new Set(['ccf','gnula','exclusive',...(pool.lines||[]).map(l=>l.server||'ccf')]);
 if(!servers.has(b.metric?.server))return json({error:'invalid_metric'},400);
 const r=await env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName('__smn_operations_v1')).fetch('https://private/operations/ingest',{method:'POST',body:JSON.stringify({uid:session.uid,metric:b.metric})});const data=await r.json();if(r.ok)try{const context=await playbackQualityContext(session,b,value=>unticket(env,value));if(context){const quality=await directory(env,'/playback-quality',{...context,monitorAccepted:!data.duplicate&&!data.limited}),result=await quality.json();if(quality.ok&&!result.limited)data.qualityHandled=true;}}catch{}return json(data,r.status);
}
if(op==='profile_get'||op==='profile_patch'){
 if(!session.managed)return json({error:'managed_profile_required'},403);
 // A session cookie can be replaced in another tab while a video is open.
 // The optional username binds that tab to the account it started with.
 if(b.username!=null&&String(b.username).trim().toLowerCase()!==session.username.toLowerCase())return json({error:'profile_account_changed'},409);
 const r=await accountProfile(env,session,op==='profile_get'?'get':'patch',b.patches);
 const data=await r.json();if(Array.isArray(data.records))data.records=data.records.filter(p=>
  !p.type?(p.kind==='preference'||p.deleted):permissions[p.type==='live'?'tv':p.type==='movie'?'movies':'series']);
 return json(data,r.status);
}

const required=op.startsWith('live')||(op==='stream_token'&&b.type==='live')?'tv':op.startsWith('series')||op==='gnula_series_info'||(op==='stream_token'&&b.type==='series')?'series':['vod','vod_info','vod_categories'].includes(op)||(op==='stream_token'&&b.type!=='series')?'movies':null;
if(required&&!permissions[required])return support.finish(json({error:'content_disabled'},403));

if(op==="playback_cancel"){if(!session.managed)return json({ok:true});const r=await directory(env,"/playback-cancel",{sid:session.sid,request_id:b.request_id,revision:b.revision});return json(await r.json(),r.status)}
if(op==="playback_heartbeat"){if(!session.managed||!b.lease_id)return json({ok:true});const r=await directory(env,"/heartbeat",{sid:session.sid,lease_id:b.lease_id,request_id:b.request_id});return json(await r.json(),r.status)}
if(op==="playback_release"){
 if(!session.managed)return json({ok:true});
 // A native receipt releases only its exact account/version/request. Never
 // accept a caller-supplied Xtream sid, including from a different account.
 if(b.quality_ticket!==undefined){
  const owned=await playbackQualityContext(session,{quality_ticket:b.quality_ticket,observation:{ageMs:0}},value=>unticket(env,value));
  if(!owned)return json({error:'invalid_playback_receipt'},403);
  const r=await directory(env,'/release',owned);return r.status===410?json({ok:true,expired:true}):json(await r.json(),r.status);
 }
 if(!b.lease_id)return json({ok:true});const r=await directory(env,"/release",{sid:session.sid,lease_id:b.lease_id,request_id:b.request_id});return json(await r.json(),r.status);
}
if(op==="logout"){if(session.managed)await directory(env,"/customer-logout",{uid:session.uid,username:session.username,connection:requestConnectionClient(req)}).catch(()=>{});await directory(env,"/release-session",{sid:session.sid});await sessionCall(env,session.sid,"/logout");return withSessionCookie(json({ok:true}),req,env,"session","",0)}
b.username=session.username;b.password=session.password;
if(op==='gnula_catalog')return json((await exclusives.catalog(env,permissions,u.origin,{legacy:!session.managed})).items);
if(op==='gnula_series_info')try{return json(await exclusives.episodes(env,b.series_id,permissions,u.origin))}catch(e){return json({error:e.message},e.status||502)}
if(op==='gnula_token'&&session.managed){try{return json(await exclusives.prepare(req,env,session,b.id,{request_id:b.request_id,revision:b.revision,context:ctx}))}catch(e){return json({error:e.message},e.status||502)}}
if(op==="gnula_token"){
 const selection=selectExclusive((await exclusives.read(env)).items,b.id);if(!selection||!visibleExclusive(selection.row,permissions)||selection.media.mode!=='gnula'||selection.row.type==='series'&&selection.row===selection.media)return json({error:'title_not_allowed'},404);
 const source=await resolveGnula(selection.media.page,selection.media.preferredEmbed),data={kind:'gnula',source,sid:session.sid,exclusiveId:b.id,parentId:selection.row.id,playbackRevision:selection.row.playbackRevision,exp:Math.min(session.exp,Date.now()+3*60*60*1000)};
 const t=await ticket(env,data);return json({url:proxiedMedia(u.origin,t,source)});
}
if(op==="stream_token"){
    if (b.type === "live" && b.server === "snap-promo" && String(b.id) === "1") return snapPromoWeb(env, session, u.origin, ticket);
 trace?.identify(String(b.type||'movie'),req.headers.get('User-Agent')?.includes('SnapTvNow')?'android':'web');
 if(!["movie","series","live"].includes(String(b.type||"movie"))||!/^\d+$/.test(String(b.id||"")))return json({error:"invalid_stream"},400);
 if(session.managed&&b.type==='series'&&epToExclusiveId(b.id)){
  if(!permissions.series)return json({error:'content_disabled'},403);
  const parentId=b.series_id||(await (await registry(env,'/xtream-episode',{server:b.server||'ccf',id:b.id})).json())?.parentId;
  if(parentId){
   if(!permissions.adults&&!await adultPolicy.allowed({kind:'series_list',server:b.server||'ccf',upstreamId:String(parentId)}))return json({error:'adult_content_disabled'},403);
   try{const prepared=await exclusives.prepareSupplementNative(req,env,session,{server:b.server||'ccf',seriesId:String(parentId),id:b.id},{request_id:b.request_id,revision:b.revision,validateRoot:async()=>matchesLqsaTitle((await rawCatalog('get_series_info',b.server||'ccf',{series_id:String(parentId)}))?.info?.name)});if(prepared)return json(prepared);}catch(e){return json({error:e.status?e.message:'source_unavailable'},e.status||502);}
  }
 }
 if(!permissions.adults){
  let parentId=b.series_id;
  if(b.type==='series'&&!parentId)parentId=(await (await registry(env,'/xtream-episode',{server:b.server||'ccf',id:b.id})).json())?.parentId;
  if(!await adultPolicy.allowed({kind:b.type==='series'?'episode':b.type||'movie',server:b.server||'ccf',upstreamId:b.id,parentId}))return json({error:'adult_content_disabled'},403);
 }
 return support.finish(await prepareWebPlayback(b,session,req.url,env,ctx,{signal:req.signal,trace,directory,managedPlayback,ticket,serverStream,json,cleanExt,catalog:rawCatalog,permissions,origin:ORIGIN,client:requestConnectionClient(req),activity:async item=>{
  if(item.type==='series'&&!item.parentId){const record=await (await registry(env,'/xtream-episode',{server:item.server,id:item.id})).json();if(record?.activity)return record.activity;item.parentId=record?.parentId}
  return cachedPlaybackActivity(rawCatalog,item);
 }}));
}
if(session.managed){
 if(op==='live_epg'&&!/^\d+$/.test(String(b.stream_id||'')))return json({error:'invalid_stream'},400);
 const kind=op==='live_epg'?'live':op==='series_info'?'series_list':op==='vod_info'?'movie':null;
 if(kind&&!permissions.adults&&!await adultPolicy.allowed({kind,server:b.server||'ccf',upstreamId:b.series_id||b.vod_id||b.stream_id}))return json({error:'adult_content_disabled'},403);
 const params=op==='series_info'?{series_id:b.series_id}:op==='vod_info'?{vod_id:b.vod_id}:op==='live_epg'?{stream_id:b.stream_id,limit:24}:{};
 if(op==='series_info')trace?.identify('series','web');else if(op==='vod_info')trace?.identify('movie','web');
 let data=comedyNativeList(op,b.server)&&b.server==='exclusive'?[]:await catalog(actions[op],b.server,params);
 if(comedyNativeList(op,b.server)&&permissions.series)data=comedyNativeCatalog({op,rows:data,items:(await exclusives.seriesRead(env)).items,permissions,origin:u.origin,server:b.server});
 if(op==='series_info')data=await exclusives.supplementInfo(env,data,{server:b.server||'ccf',seriesId:String(b.series_id)},permissions);
 if(!permissions.adults){
  if(Array.isArray(data))data=comedyNativeList(op,b.server)&&b.server==='exclusive'?data:await adultPolicy.filter(actions[op],data);
  else {if(isAdult(data.info)||isAdult(data.movie_data))return json({error:'adult_content_disabled'},403);
   if(data.episodes)data={...data,episodes:Object.fromEntries(Object.entries(data.episodes).map(([season,rows])=>[season,rows.filter(ep=>!isAdult(ep)&&!isAdult(ep.info))]).filter(([,rows])=>rows.length))};
  }
 }
 if(op==='series_info'&&data.episodes){
  const entries=Object.entries(data.episodes).flatMap(([season,rows])=>(Array.isArray(rows)?rows:[]).filter(ep=>/^\d+$/.test(String(ep.id))).map(ep=>({kind:'episode',server:b.server||'ccf',upstreamId:String(ep.id),parentId:String(b.series_id),activity:episodeActivity(data.info,ep,season),ext:cleanExt(ep.container_extension)})));
  if(entries.length)await registry(env,'/xtream-register',{entries});
 }
 const shown = await snapWebCountryCatalog(op, data, async () => {
   const cats = await catalog("get_live_categories", b.server);
   return permissions.adults ? cats : adultPolicy.filter("get_live_categories", cats);
 });
 support.reply(shown);
 return support.finish(json(shown));
}
const x=new URL(ORIGIN+"/player_api.php");x.searchParams.set("username",String(b.username));x.searchParams.set("password",String(b.password));if(op!=="auth")x.searchParams.set("action",actions[op]);if(op==="series_info"&&b.series_id)x.searchParams.set("series_id",String(b.series_id));if(op==="vod_info"&&b.vod_id)x.searchParams.set("vod_id",String(b.vod_id));if(op==="live_epg"){x.searchParams.set("stream_id",String(b.stream_id));x.searchParams.set("limit","24")}const up=await fetch(x,{headers:{"User-Agent":"SnapMovieNow/1.0"},redirect:"follow"});
 const body = await up.text();
 const shown = up.ok ? await snapLegacyCountryText(op, body, async () => {
   const address = new URL(x);
   address.searchParams.set("action", "get_live_categories");
   const categories = await fetch(address, { headers: { "User-Agent": "SnapMovieNow/1.0" }, redirect: "follow", signal: req.signal });
   if (categories.ok) return categories.json();
   await categories.body?.cancel();
   return null;
 }) : body;
 return new Response(shown, { status: up.status, headers: { ...cors, "content-type": up.headers.get("content-type") || "application/json" } });}catch(e){return support.finish(json({error:["body_too_large","invalid_json"].includes(e.message)?e.message:"upstream_unavailable"},e.message==="body_too_large"?413:e.message==="invalid_json"?400:502))}}
export default {scheduled(event,env,ctx){
 if(env.ENVIRONMENT==='staging')return;
 // Import status belongs to scheduled maintenance, independent of customer traffic.
 lqsaBootstrap(env,ctx,{force:true});
 comedyProviderCompletion(env,ctx);
 ownedMediaBootstrap(env,ctx);
 localAuditBootstrap(env,ctx);
 if(event.cron===MONITOR_CRON&&diagnosticEnabled(env))ctx.waitUntil(env.PLAYBACK_SESSIONS.get(env.PLAYBACK_SESSIONS.idFromName('__smn_empress_diagnostic_20261104')).fetch('https://private/empress-origin-diagnostic-run',{method:'POST',body:'{}'}).then(r=>r.body?.cancel()).catch(()=>console.error({event:'empress_origin_diagnostic',reason:'diagnostic_unavailable'})));
 if(event.cron===MONITOR_CRON){
  ctx.waitUntil(passwordProtectionReadiness(env).then(readiness=>{if(!readiness.keyReady)console.error(readiness);}));
  schedulePrivateDiagnosticReport(env,ctx);ctx.waitUntil(directory(env,'/service-monitor-sample').then(async response=>{await response.body?.cancel();if(!response.ok)console.error({event:'service_monitor_sample_failed',status:response.status});}).catch(()=>console.error({event:'service_monitor_sample_failed'})));ctx.waitUntil(isolatedPoolRefresh(env).status.catch(()=>console.error({event:'provider_inventory_refresh_failed'})));ctx.waitUntil(telegramTick(env).then(async ({diagnostic})=>{
  if(!diagnostic)return;
  const response=await monitorCall(env,'/owner-diagnostic',diagnostic).catch(()=>null);
  if(!response?.ok)console.error({event:'owner_diagnostic_record_failed'});
  await response?.body?.cancel();
 }).catch(()=>console.error({event:'telegram_tick_failed'})));ctx.waitUntil(monitorCall(env,'/tick',{reuseInventory:true}).then(async response=>{if(!response.ok)console.error({event:'monitor_failed'});await response.body?.cancel()}).catch(()=>console.error({event:'monitor_failed'})));if(env.CATALOG_MAINTENANCE_ENABLED==='true')ctx.waitUntil(directory(env,'/catalog-maintenance-tick').then(async response=>{await response.body?.cancel();if(!response.ok)console.error({event:'catalog_maintenance_failed',status:response.status});}).catch(()=>console.error({event:'catalog_maintenance_failed'})));return}
 if(event.cron&&event.cron!=='17 5 * * *')return;
 ctx.waitUntil(passwordProtectionReadiness(env).then(readiness=>{if(readiness.keyReady)console.log(readiness);else console.error(readiness);}));
 ctx.waitUntil(directory(env,'/backup-automatic').then(async response=>{const result=await response.json();if(result.error)console.error({event:'backup_failed',reason:result.error});if(result.recovery?.error)console.error({event:'backup_drill_failed',reason:result.recovery.error})}).catch(()=>console.error({event:'backup_failed',reason:'backup_service_unavailable'})).finally(async()=>{const response=await monitorCall(env,'/tick');await response.body?.cancel()}));
},async fetch(req, env, ctx) {
 if(matchesStaticAdminURL(new URL(req.url)))return staticAdminResponse(req);
 ownedMediaBootstrap(env,ctx);localAuditBootstrap(env,ctx);await markServiceVerification(req);const response=await traceRequest(req, trace => handleRequest(req, env, ctx,trace), {allowedOrigin: SITE,fastMediaFailureBudget:env.ENVIRONMENT==='production'&&env.FAST_MEDIA_FAILURE_LOGS_ENABLED==='true'?fastMediaFailureBudget:undefined,onTiming:timing=>{if(!isSignedStreamPath(new URL(req.url).pathname)&&ctx?.waitUntil&&env.PLAYBACK_SESSIONS)queuePlaybackTiming(env.PLAYBACK_SESSIONS,ctx,timing)}});return browserResponse(response,req,env);}};





