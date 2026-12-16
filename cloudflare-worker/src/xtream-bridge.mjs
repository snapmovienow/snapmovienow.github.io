import {signedStreamPath} from './signed-hls-path.mjs';
import {setResolvedMedia,resetMediaPhase,recordInitialMediaResponse} from './failure-correlation.mjs';
import {createClientSupportObservation} from './client-support-observation.mjs';
import {playbackStartup,LiveStartup,LIVE_STARTUP_MS,reportLiveResult,deferPlaybackReport} from './live-startup.mjs';
import {initialMediaEvidence} from './initial-media-evidence.mjs';
import {responseMediaFailure} from './media-failure-cause.mjs';
import {initialRangeEvidence,initialRangeOutOfBounds} from './initial-range-evidence.mjs';
import {timed} from './playback-timings.mjs';
import {playbackMonitorClient,attachPlaybackQuality} from './native-playback-quality.mjs';
import {requestConnectionClient} from './connection-monitor.mjs';
import {selectLiveFlowDiagnostic,createLiveFlowMonitor,createLiveStartupObserver} from './live-flow-diagnostics.mjs';
import {handleXtream,mobileAppleLivePlayer} from './xtream.mjs';
import {appleGolPeruChannel} from './apple-live-fragments.mjs';
import {epToExclusiveId,matchesLqsaTitle} from './series-supplement.mjs';
import {accountProfile} from './profiles.mjs';
import {createLiveVariantFallback} from './live-variants.mjs';
import {LIVE_FAILURE_ATTEMPTS,LIVE_NEXT_LIMIT,nextChannelFailure,cachedNextChannels} from './live-next-channel.mjs';
import {confirmNextLiveSignal,confirmNextLiveBytes} from './live-next-signal.mjs';

import {createProviderCatalog,fingerprint} from './provider-catalog.mjs';
import {createAdultPolicy} from './content-permissions.mjs';
import {cleanPlaybackActivity,cachedPlaybackActivity,startPlaybackActivity,attachPlaybackActivity} from './playback-activity.mjs';
export {publicMetadata} from './provider-catalog.mjs';
// CCF can return gateway-specific 52x errors as well as ordinary 5xx. They
// belong to the selected source, not to the subscriber or their bookmark.
const retryableSourceStatus=status=>[401,403,404,408,429].includes(status)||status>=500&&status<=599;

function startupRecovery(item,original,attempt,nextChannel){
  if(nextChannel)return 'next_channel';
  if(item!==original)return 'alternate_variant';
  return attempt>0?'same_channel_retry':'original';
}

export function createXtreamBridge(deps) {
  return async function xtreamRequest(req, env, ctx,trace) {
    let flowPublicId,supportUser;
    const privateCall = (path, body) => deps.directory(env, path, body);
    const support=createClientSupportObservation({ctx,method:req.method,access:'xtream',serviceCheck:requestConnectionClient(req).serviceCheck===true,write:async body=>{const response=await privateCall('/client-support-observe',body);await response.body?.cancel();}});
    const supportJSON=(data,status=200)=>{support.reply(data,status);return deps.json(data,status);};
    const client = req.headers.get('CF-Connecting-IP') || 'unknown';
    const authenticate = async (username, password, request, action) => timed(trace,'auth',async()=>{
      const settings = await (await privateCall('/xtream-config')).json();
      if (!settings.enabled) return deps.json({user_info:{auth:0},error:'xtream_disabled'},403);
      const authKey = await fingerprint(env.TICKET_SECRET, JSON.stringify([username.toLowerCase(),password,client,req.headers.get('user-agent')||'',...(playbackMonitorClient(req)?[playbackMonitorClient(req)]:[])]));
      const checked = await privateCall('/xtream-login',{username,password,client,authKey,connection:requestConnectionClient(req)});
      if (!checked.ok) return deps.json({user_info:{auth:0},...await checked.json()},checked.status);
      const user = await checked.json();
      const sid = 'xtream:'+await fingerprint(env.TICKET_SECRET,JSON.stringify([authKey,user.version,settings.version]));
      const identity = {uid:user.id,username:user.username,version:user.version,admin:false,xtream:true,xtreamVersion:settings.version};
      const exp = Math.min(Date.now()+12*3600000,user.expiresAt||Infinity);
      const ensured = await deps.sessionCall(env,sid,'/ensure',{exp,identity});
      if (!ensured.ok) return deps.json({error:'session_unavailable'},503);
      const session = {kind:'session',managed:true,sid,exp:(await ensured.json()).exp,permissions:user.permissions,...identity};
      const url=new URL(req.url),needsCount=url.pathname==='/player_api.php'&&!(action??url.searchParams.get('action'));
      const count = needsCount?await (await privateCall('/xtream-count',{uid:user.id})).json():{connections:0};
      supportUser=user;
      const onLocalSelection = (response, item, service) => {
        const remember = current => rememberPlaybackSelection(ctx,env,session,req,response,current,selectionStarted);
        if (!service?.progressReference) return remember(item);
        // Local episodes use the account catalog's ID, not the registry number.
        ctx?.waitUntil?.(Promise.resolve().then(()=>service.progressReference(item,{user,session})).then(ref=>{
          if (ref) remember({type:'series',server:ref.server,parentId:ref.id,upstreamId:ref.episodeId});
        }).catch(()=>{}));
      };
      return {user,session,username:user.username,connections:count.connections,
        serviceCheck:requestConnectionClient(req).serviceCheck === true,onLocalSelection};
    });
    const catalogCost=new URL(req.url).searchParams.get('action')==='get_vod_info'?trace?.movieCatalog('vod_info'):null;
    const rawCatalog = createProviderCatalog(deps, env, ctx,{catalogCost}),catalog=(...args)=>{if(args[0]==='get_series_info')trace?.identify('series',playbackMonitorClient(req)?'android':'other');if(args[0]==='get_vod_info')trace?.identify('movie',playbackMonitorClient(req)?'android':'other');
      if(supportUser?.liveCatalogCompatibility===true&&supportUser.liveRefreshAt&&['get_live_categories','get_live_streams'].includes(args[0])){
        args[3]={...args[3],refreshAfter:supportUser.liveRefreshAt};
      }
      return timed(trace,'catalog',()=>rawCatalog(...args))};
    const register = async entries => {
      const ids=[];
      for(let offset=0;offset<entries.length;offset+=5000){
        const response = await deps.registry(env,'/xtream-register',{entries:entries.slice(offset,offset+5000)});
        if (!response.ok) throw Error('catalog_registration_failed');
        ids.push(...await response.json());
      }
      return ids;
    };
    const resolve = async id => (await deps.registry(env,'/xtream-resolve',{id})).json();
    const selectionStarted=Date.now();
    const playSource = async (request, session, originalItem,options={}) => {
      let item=originalItem;
      const nextVariant=options.noVariants?async()=>null:createLiveVariantFallback(rawCatalog,originalItem,session.permissions);
      const maxAttempts=options.maxAttempts||3;
      let activity=cleanPlaybackActivity(item.activity,item.type);
      const wantsApple=env.APPLE_LIVE_COMPAT!=='off'&&!options.confirmSignal&&item.type==='live'&&
        item.ext==='m3u8'&&mobileAppleLivePlayer(request);
      const readActivity=()=>cachedPlaybackActivity(rawCatalog,{type:item.type,server:item.server,id:item.upstreamId,parentId:item.parentId});
      if(wantsApple&&!activity?.title){
        // Earlier stable registry entries may predate title metadata. Match the real
        // provider ID via an existing cached catalog without refreshing any account.
        try{activity=await readActivity();}catch{}
      }
      const activityTask=!activity&&!wantsApple?startPlaybackActivity(readActivity,ctx):null;
      const range_id=item.type!=='live'&&item.ext!=='m3u8'?crypto.randomUUID():null;
      const mediaKey=item.type+'|'+item.server+'|'+item.upstreamId+'|'+item.ext;
      let request_id=crypto.randomUUID();
      const selectFlow=attempt=>typeof env.LIVE_FLOW_DIAGNOSTIC_USERNAME==='string'&&env.LIVE_FLOW_DIAGNOSTIC_USERNAME.trim().toLowerCase()===session.username?.toLowerCase()?selectLiveFlowDiagnostic(env,{username:session.username,type:item.type,ext:item.ext,method:request.method,requestId:crypto.randomUUID(),publicId:flowPublicId,attempt}):null;
      const failedBeforeRelay=(reason,status,attempt=1)=>{const selected=selectFlow(attempt);if(selected)createLiveFlowMonitor(selected).finish(reason,{status});};
      const begun=await privateCall('/playback-begin',{sid:session.sid,request_id,...(range_id?{native_media_key:mediaKey}:{})});if(!begun.ok){failedBeforeRelay('startup_failed',begun.status);return deps.json(await begun.json(),begun.status)}
      if(range_id){const binding=await begun.json();request_id=binding.request_id||request_id;}
      trace?.identify(item.type,playbackMonitorClient(request)?'android':'other');
      const startup=options.startup||playbackStartup(item.type,request.signal);startup.trace=trace;
      const excluded=[];let lastFailure=null,lastServiceError=null;
      for(let attempt=0;attempt<maxAttempts&&(attempt===0||!startup||startup.available);attempt++){
      const finishAttempt=options.observeStartup?.(item.upstreamId,startupRecovery(item,originalItem,attempt,options.confirmSignal));
      let startupPhase='allocation';
      try{
      resetMediaPhase(trace);
      const mediaSession={...session,request_id,...(range_id?{native_range_id:range_id}:{}),client:requestConnectionClient(request),mediaKey:item.type+'|'+item.server+'|'+item.upstreamId+'|'+item.ext,...(activity?{activity}:{})};
      const allocation=await deps.managedPlayback(env,mediaSession,item.server,ctx,excluded,startup);
      if(!allocation.r.ok){finishAttempt?.(startupPhase,allocation.r.status);failedBeforeRelay('startup_failed',allocation.r.status,attempt+1);if(lastFailure&&allocation.r.status===409)return deps.json({error:lastServiceError||'upstream_unavailable'},lastFailure);return deps.json(await allocation.r.json(),allocation.r.status)}
      startupPhase='preparation';
      const {lease_id}=await allocation.r.json(),credentials=allocation.credentials;allocation.lease_id=lease_id;const signalAt=Date.now();
      const monitored=response=>attachPlaybackQuality(response,request,session,{lease_id,request_id},value=>deps.ticket(env,value));
      const liveFlow=selectFlow(attempt+1);
      const appleFmp4=wantsApple&&appleGolPeruChannel(activity?.title);
      const encrypted=await deps.ticket(env,{...(appleFmp4?{appleFmp4:true}:{}),sid:session.sid,username:credentials.username,password:credentials.password,origin:credentials.origin,lease_id,request_id,...(range_id?{native_range_id:range_id}:{}),xtream:true,type:item.type,id:item.upstreamId,ext:item.ext,exp:session.exp,...(liveFlow?{liveFlow}:{})});
      const target=new URL('/stream',request.url);target.searchParams.set('t',encrypted);
      try{
        const prepared=startup?startup.prepare(request):new Request(request);
        options.visited?.add(String(item.upstreamId));
        startupPhase='relay';
        let response=await deps.serverStream(prepared,env,target,ctx,trace);
        if(options.confirmSignal&&response.ok){
          startupPhase='confirmation';
          try{if(item.ext==='m3u8')await confirmNextLiveSignal(response,{request,origin:target.origin,deadline:startup.deadline,open:(probe,url)=>deps.serverStream(probe,env,url,ctx,trace)});else await confirmNextLiveBytes(response,startup.deadline);}
          catch(error){await response.body?.cancel();if(request.signal.aborted)throw Error('playback_superseded');response=new Response(null,{status:error.status>=400&&error.status<=599?error.status:502});}
        }
        recordInitialMediaResponse(trace,request,response);
        finishAttempt?.(startupPhase,response.status);
        if(!response.ok){
          lastFailure=response.status;if(options.failure&&nextChannelFailure(response.status))options.failure.signal=true;
          const cause=responseMediaFailure(response);lastServiceError=cause.serviceError||null;
          const rangeEvidence=initialRangeEvidence(request,response);
          const reason=item.type!=='live'&&initialRangeOutOfBounds(rangeEvidence)?'range_out_of_bounds':'upstream_failed';
          if(startup&&response.status!==410)await reportLiveResult(deps.directory,env,mediaSession,allocation,false,Date.now()-signalAt,'signal',{httpStatus:response.status,...cause,...(rangeEvidence?{rangeEvidence}:{})});
          await privateCall('/release',{sid:session.sid,lease_id,request_id,...(range_id?{native_range_id:range_id}:{}),reason});await response.body?.cancel();
          const code=response.headers.get('X-SMN-Error-Code');
          if(response.status===410&&['playback_superseded','playback_expired','session_expired'].includes(code))return deps.json({error:code},410);
          if(retryableSourceStatus(response.status)&&allocation.provider_id&&attempt<maxAttempts-1){
            const alternative=startup.available?await nextVariant(response.status):null;
            if(alternative){item=alternative;excluded.length=0}else excluded.push(allocation.provider_id);
            continue
          }
          const failed=deps.json({error:lastServiceError||'upstream_unavailable'},response.status);
          if(response.status===416){
            // Retain only bounded range metadata, never provider error bodies,
            // cookies, redirects or the length of the replaced upstream body.
            const range=response.headers.get('content-range'),accept=response.headers.get('accept-ranges');
            if(/^bytes \*\/\d{1,20}$/i.test(range||''))failed.headers.set('content-range',range);
            if(/^(bytes|none)$/i.test(accept||''))failed.headers.set('accept-ranges',accept);
            if(request.method==='HEAD'){await failed.body?.cancel();return new Response(null,{status:416,headers:failed.headers})}
          }
          return failed;
        }
        if(startup){const elapsed=Date.now()-signalAt;deferPlaybackReport(ctx,()=>reportLiveResult(deps.directory,env,mediaSession,allocation,true,elapsed,'signal',{evidence:initialMediaEvidence(response)}));}
        attachPlaybackActivity(activityTask,{env,ctx,directory:deps.directory,session:mediaSession,lease_id,mediaKey:mediaSession.mediaKey});
        rememberPlaybackSelection(ctx,env,mediaSession,request,response,item,selectionStarted);
        // Native clients load this master once, then refresh the signed media
        // playlist directly. Refreshing /live on every segment used to repeat
        // account allocation and retry logic, interrupting a healthy session.
        if(item.type==='live'&&item.ext==='m3u8'){
          const headers={'content-type':'application/vnd.apple.mpegurl','cache-control':'no-store'};
          if(response.headers.get('X-SMN-Prepared-Master')==='1'){
            // Its variants and renditions already point at signed relay URLs.
            // Wrapping this master again would send a master in place of media.
            return monitored(new Response(response.body,{headers}));
          }
          await response.body?.cancel();
          target.pathname=signedStreamPath({xtream:true,type:item.type,ext:item.ext});
          return monitored(new Response('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=8000000\n'+target.href+'\n',{headers}));
        }
        if(range_id&&!response.body)await privateCall('/release',{sid:session.sid,lease_id,request_id,native_range_id:range_id});
        return monitored(response);
      }catch(error){lastFailure=502;lastServiceError=null;const cancelled=request.signal.aborted||['playback_superseded','playback_expired'].includes(error.message);finishAttempt?.(startupPhase,cancelled?410:502);if(startup&&!cancelled&&error.message!=='media_origin_unapproved')await reportLiveResult(deps.directory,env,mediaSession,allocation,false,Date.now()-signalAt);await privateCall('/release',{sid:session.sid,lease_id,request_id,...(range_id?{native_range_id:range_id}:{}),reason:'upstream_failed'});if(cancelled)throw Error('playback_superseded');if(options.failure&&!cancelled&&error.message!=='media_origin_unapproved')options.failure.signal=true;if(error.message!=='media_origin_unapproved'&&allocation.provider_id&&attempt<maxAttempts-1){excluded.push(allocation.provider_id);continue}if(options.failure?.signal&&error.message!=='media_origin_unapproved')return deps.json({error:'upstream_unavailable'},502);throw error}
      }catch(error){
        if(finishAttempt){
          const cancelled=request.signal.aborted||['playback_superseded','playback_expired'].includes(error?.message);
          finishAttempt(startupPhase,cancelled?410:(error?.status||502));
        }
        throw error;
      }
      }
      return deps.json({error:lastServiceError||'live_signal_unavailable'},lastFailure||504);
    };
    const play=async(request,session,item)=>{
      // A native player's metadata probe must not replace the signed URLs or
      // reservation of a GET already watching this channel. Authentication,
      // the public registry and content permissions were checked by handleXtream.
      if(item.type==='live'&&request.method==='HEAD'){
        const headers=new Headers(deps.cors);
        headers.set('Cache-Control','no-store');
        headers.set('X-Content-Type-Options','nosniff');
        headers.set('X-SMN-Probe','metadata-only');
        if(item.ext==='m3u8')headers.set('Content-Type','application/vnd.apple.mpegurl');
        if(item.ext==='ts')headers.set('Content-Type','video/mp2t');
        return new Response(null,{status:200,headers});
      }
      // Our Android client controls its own visible 5/5 and countdown. For
      // other Xtream clients, recover inside the relay; their UI is not ours.
      if(item.type!=='live'||request.method!=='GET')return playSource(request,session,item);
      const observeStartup=createLiveStartupObserver(env,{username:session.username,type:item.type,ext:item.ext,method:request.method,requestId:trace?.requestId,publicId:flowPublicId,upstreamId:item.upstreamId});
      if(playbackMonitorClient(request))return playSource(request,session,item,{observeStartup});
      const visited=new Set(),failure={signal:false};
      const startup=new LiveStartup(request.signal,Date.now,LIVE_STARTUP_MS,LIVE_FAILURE_ATTEMPTS);
      let response=await playSource(request,session,item,{startup,maxAttempts:LIVE_FAILURE_ATTEMPTS,visited,failure,observeStartup});
      if(response.ok||!failure.signal||!nextChannelFailure(response.status))return response;
      const remaining=startup.remaining();
      if(!remaining)return response;
      startup.beginFallback(LIVE_NEXT_LIMIT);
      const candidates=await cachedNextChannels(rawCatalog,item,session.permissions,visited,remaining);
      for(const candidate of candidates){
        if(!startup.available)break;
        if(request.signal.aborted)throw Error('playback_superseded');
        await response.body?.cancel();
        response=await playSource(request,session,candidate,{startup,maxAttempts:1,noVariants:true,visited,confirmSignal:true,observeStartup});
        if(response.ok){
          const headers=new Headers(response.headers);headers.set('X-SMN-Live-Fallback','next-channel');
          return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
        }
        if(!nextChannelFailure(response.status))break;
      }
      return response;
    };
    const profile=(session,operation,patches)=>accountProfile(env,session,operation,patches);
    const adultPolicy=createAdultPolicy(catalog,rawCatalog.inspect);
    const supplementPlay=async(request,auth,record)=>{
      if(!deps.exclusives?.prepareSupplementNative||record.kind!=='episode'||!record.parentId||!epToExclusiveId(record.upstreamId))return null;
      if(!auth.user.permissions.adults&&!await adultPolicy.allowed({kind:'series_list',server:record.server,upstreamId:record.parentId}))return deps.json({error:'adult_content_disabled'},403);
      const prepared=await deps.exclusives.prepareSupplementNative(request,env,auth.session,{server:record.server,seriesId:record.parentId,id:record.upstreamId},{validateRoot:async()=>matchesLqsaTitle((await rawCatalog('get_series_info',record.server,{series_id:record.parentId}))?.info?.name)});
      if(!prepared)return null;
      try{return await deps.exclusives.media(new Request(prepared.url,request),env,ctx);}catch(error){await privateCall('/release',{sid:auth.session.sid,lease_id:prepared.lease_id,request_id:prepared.request_id});throw error;}
    };
    try { const special=deps.exclusives?await deps.exclusives.xtream(req,env,ctx,authenticate):null;return support.finish(special||await handleXtream(req,{onSupportRequest:record=>support.start(supportUser,{...record,...(supportUser?.permissions?.[{live:'tv',movie:'movies',series:'series'}[record.type]]===false?{code:'content_disabled'}:{})}),onResolvedMedia:(type,id)=>{setResolvedMedia(trace,type,id);flowPublicId=id;},authenticate,catalog,register,resolve,play,profile,supplementPlay,supplementInfo:deps.exclusives?.supplementInfo?(data,context,permissions)=>deps.exclusives.supplementInfo(env,data,context,permissions):undefined,localLive:deps.exclusives?.liveXtream?.(env,ctx),localSeries:deps.exclusives?.seriesXtream?.(env,ctx),comedySeries:deps.exclusives?.comedyXtream?.(env,ctx),adultPolicy,json:supportJSON})); }
    catch(error) { if(req.signal.aborted||['playback_superseded','playback_expired'].includes(error.message))return support.finish(supportJSON({error:'playback_superseded'},410));if(error.status)return support.finish(supportJSON({error:error.message},error.status));return support.finish(supportJSON({error:['media_origin_unapproved','provider_unavailable','provider_inactive','panel_unavailable'].includes(error.message)?error.message:'xtream_unavailable'},502)); }
  };
}

// Native players do not send the web player's heartbeat. Keep an open media
// response authorised and release its reservation when the client disconnects.
export function guardXtreamResponse(response, check, release, ctx, signal, expiresAt, {waitForRelease=true,flowMonitor,allowBufferedPause=false}={}) {
  if (!response.body) return response;
  const reader=response.body.getReader();let closed=false,checking=false,controller,timer,expiryTimer,cleanupTask,lastDemand=Date.now();
  let deliveredAt=null,reading=false;
  const observe=(method,...args)=>{if(flowMonitor)try{flowMonitor[method]?.(...args)}catch{}};
  const failureReason=error=>error?.message==='media_timeout'?'origin_silence':error?.message==='truncated_http_body'?'origin_truncated':'relay_error';
  const cleanup=()=>{
    if(cleanupTask)return cleanupTask;
    clearInterval(timer);clearTimeout(expiryTimer);signal?.removeEventListener('abort',onAbort);
    cleanupTask=Promise.resolve().then(release).catch(()=>{});ctx?.waitUntil?.(cleanupTask);return cleanupTask;
  };
  const stop=async(reason,flowReason)=>{
    if(closed)return;closed=true;
    observe('finish',flowReason||failureReason(reason));
    try{controller.error(reason instanceof Error?reason:Error('client_disconnected'))}catch{}
    // Release independently: upstream cancellation must not delay capacity cleanup.
    await Promise.allSettled([reader.cancel(reason),cleanup()]);
  };
  const onAbort=()=>{const task=stop(Error('client_disconnected'),'client_abort');ctx?.waitUntil?.(task)};
  const body=new ReadableStream({
    start(c){controller=c;
      if(signal?.aborted){onAbort();return}
      signal?.addEventListener('abort',onAbort,{once:true});
      if(Number.isFinite(expiresAt)){const remaining=expiresAt-Date.now();if(remaining<=0){void stop(Error('access_expired'),'access_expired');return}expiryTimer=setTimeout(()=>{const task=stop(Error('access_expired'),'access_expired');ctx?.waitUntil?.(task)},Math.min(remaining,2147483647));expiryTimer?.unref?.()}
      timer=setInterval(async()=>{
        if(closed)return;
        observe('checkpoint');
        if(Date.now()-lastDemand>45000&&(!allowBufferedPause||reading)){await stop(Error('stream_idle'),'stream_idle');return}
        if(checking)return;
        checking=true;
        try{const checked=await check();const allowed=flowMonitor?checked===true||checked?.ok===true:!!checked;if(!allowed)await stop(Error('access_revoked'),checked?.reason||'session_denied')}
        catch{await stop(Error('access_unavailable'),'access_unavailable')}
        finally{checking=false}
      },25000);
    },
    async pull(c){if(closed)return;lastDemand=Date.now();if(flowMonitor&&deliveredAt!==null)observe('consumerPause',lastDemand-deliveredAt);const readAt=flowMonitor?Date.now():0;try{
      reading=true;
      const next=await reader.read();reading=false;if(closed)return;
      if(flowMonitor)observe('relayReadWait',Date.now()-readAt);
      // A live source ending must reach the player even if capacity release stalls.
      // cleanup still clears timers and retains the exact release with waitUntil.
      if(next.done){closed=true;observe('finish','relay_complete');const released=cleanup();if(waitForRelease)await released;c.close()}else{observe('relayChunk',next.value?.byteLength);c.enqueue(next.value);if(flowMonitor)deliveredAt=Date.now()}
    }catch(error){await stop(error)}},
    async cancel(reason){if(closed)return;closed=true;observe('finish','client_cancel');await Promise.allSettled([reader.cancel(reason),cleanup()])}
  });
  return new Response(body,{status:response.status,statusText:response.statusText,headers:response.headers});
}


// Only initial, authenticated media GETs. Never persist a segment, probe,
// provider URL, credential or a guessed position based on byte offsets.
export function rememberPlaybackSelection(ctx,env,session,request,response,item,updatedAt){
  if(!ctx?.waitUntil||!session.managed||!session.uid||session.client?.serviceCheck||
     request.method!=='GET'||request.signal.aborted||!response.ok||!response.body)return;
  const range=request.headers.get('range');
  if(range&&!/^bytes=0-(?:|[0-9]{4,})$/i.test(range))return;
  const type=item.type,key={live:'lastLive',movie:'lastMovie',series:'lastSeries'}[type];
  const id=type==='series'?item.parentId:item.upstreamId;
  if(!key||!id||!item.server||type==='series'&&!item.upstreamId)return;
  const row={kind:'preference',key,type,id:String(id),server:item.server,updatedAt,
    ...(type==='series'?{episodeId:String(item.upstreamId)}:{})};
  // A history outage must never hold or fail a stream.
  try{ctx.waitUntil(Promise.resolve().then(()=>accountProfile(env,session,'patch',[row]))
    .then(reply=>reply.body?.cancel()).catch(()=>{}));}catch{}
}
