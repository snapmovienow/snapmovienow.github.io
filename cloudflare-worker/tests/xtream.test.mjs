import {openLeaseStore} from '../src/lease-store.mjs';
import assert from 'node:assert/strict';
import worker, {PlaybackSession} from '../src/index.js';
import {guardXtreamResponse, publicMetadata} from '../src/xtream-bridge.mjs';

// End-to-end Worker tests use isolated local users and two simulated providers.
// No requests or credentials are sent to a real service.
class Store {
  constructor() {
    this.data = new Map(); this.queue = Promise.resolve();
    this.nextIdReads = 0; this.nextIdWrites = 0; this.catalogRecordWrites = 0;
  }
  async get(key) {
    if (key === 'xtream-next-id') this.nextIdReads++;
    if (Array.isArray(key)) return new Map(key.filter(k => this.data.has(k)).map(k => [k, structuredClone(this.data.get(k))]));
    return structuredClone(this.data.get(key));
  }
  async put(key, value) {
    if (key === 'xtream-next-id') this.nextIdWrites++;
    if (typeof key === 'object') {
      assert.ok(Object.keys(key).length <= 128);
      for (const [k,v] of Object.entries(key)) {
        if (k.startsWith('xtream-id:')) this.catalogRecordWrites++;
        this.data.set(k, structuredClone(v));
      }
    }
    else this.data.set(key, structuredClone(value));
  }
  async delete(key) {this.data.delete(key)}
  async deleteAll() {this.data.clear()}
  async setAlarm() {}
  async list({prefix}) {return new Map([...this.data].filter(([k]) => k.startsWith(prefix)).map(([k,v]) => [k, structuredClone(v)]))}
  transaction(fn) {const result = this.queue.then(() => fn(this)); this.queue = result.catch(() => {}); return result}
}
const objects = new Map(), env = {TICKET_SECRET:'xtream-test-secret-only', ADMIN_SETUP_SECRET:'xtream-setup-test-only-12345678901234567890'};
env.PLAYBACK_SESSIONS = {
  idFromName: name => name,
  get(id) {
    if (!objects.has(id)) objects.set(id, new PlaybackSession({storage:new Store()}, env));
    return {fetch:(url, options) => objects.get(id).fetch(new Request(url, options))};
  }
};
const origin = 'https://snapmovienow-edge.juancanta89.workers.dev';
const providerOrigins = ['http://ccf.center:8444', 'https://beta.example.test'];
const providerCalls = [], cancellations = [];
let failProvider = false, failMedia = false, failMediaStatus = 503, failValidation = false, renewEpisode = false, signedEpisodes = 0, offset = 0, invalidLive=false;
let rangeErrorHeaders=null,rangeErrorCancellations=0,endLiveSource=false;
let invalidSeriesDetail=false;
const now = Date.now; Date.now = () => now() + offset;
globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(url), provider = providerOrigins.indexOf(u.origin);
  assert.ok(provider >= 0, 'every upstream request stays with a configured test provider');
  const backup = u.searchParams.get('username') === 'upstream-backup' || u.pathname.includes('/upstream-backup/');
  const username = backup ? 'upstream-backup' : 'upstream-'+provider, password = backup ? 'provider-password-test-backup' : 'provider-password-test-'+provider;
  providerCalls.push({origin:u.origin, path:u.pathname, action:u.searchParams.get('action'), id:u.searchParams.get('vod_id') || u.searchParams.get('series_id') || u.searchParams.get('stream_id')});
  if (u.pathname === '/player_api.php') {
    assert.equal(u.searchParams.get('username'), username);
    assert.equal(u.searchParams.get('password'), password);
    const action = u.searchParams.get('action');
    if (!action && failValidation) return Response.json({error:'service_temporarily_unavailable'}, {status:503});
    if (!action) return Response.json({user_info:{auth:1,status:'Active',max_connections:'3',active_cons:'0'}});
    if (failProvider) return new Response('Unavailable', {status:503});
    const leaked = u.origin+'/movie/'+username+'/'+password+'/123.mp4';
    const image = 'https://images.example.test/poster.jpg';
    if (action.endsWith('_categories')) return Response.json([{category_id:'7', category_name:'Test '+provider, parent_id:0}]);
    if (action === 'get_live_streams') return Response.json([{stream_id:55, name:'Channel '+provider, category_id:'7', stream_icon:image, direct_source:leaked}]);
    if (action === 'get_vod_streams') return Response.json([{stream_id:123, name:'Movie '+provider, category_id:'7', container_extension:'mp4', stream_icon:image, direct_source:leaked, nested:{provider_url:leaked}}]);
    if (action === 'get_series') return Response.json([{series_id:22, name:'Series '+provider, category_id:'7', cover:image}]);
    if (action === 'get_vod_info') {
      assert.equal(u.searchParams.get('vod_id'), '123');
      return Response.json({info:{name:'Movie '+provider, cover_big:image, playback:leaked}, movie_data:{stream_id:123, category_id:'7', container_extension:'mp4', direct_source:leaked, username, password}});
    }
    if (action === 'get_series_info') {
      assert.equal(u.searchParams.get('series_id'), '22');
      if(invalidSeriesDetail)return new Response('synthetic provider body must stay private');
      const episode={id:'88',season:1,episode_num:1,title:'Episode one',container_extension:'mkv',direct_source:leaked,info:{movie_image:image}};
      return Response.json({info:{name:'Series '+provider, category_id:'7'}, seasons:provider===0?[]:[{season_number:1}], episodes:provider===0?[episode]:{'1':[episode]}});
    }
    if (action === 'get_short_epg' || action === 'get_simple_data_table') {
      assert.equal(u.searchParams.get('stream_id'), '55');
      return Response.json({epg_listings:[{id:'1', title:btoa('Test program '+provider), start_timestamp:'1800000000', stop_timestamp:'1800003600'}]});
    }
    throw Error('Unexpected action '+action);
  }
  if (/^\/(live|movie|series)\//.test(u.pathname)) {
    assert.ok(u.pathname.includes('/'+username+'/'+password+'/'));
    if(rangeErrorHeaders)return new Response(new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('private-provider-error'))},cancel(){rangeErrorCancellations++}}),{status:416,headers:rangeErrorHeaders});
    if (renewEpisode && u.pathname.startsWith('/series/')) return new Response(null,{status:302,headers:{location:'/episode-signed-'+(++signedEpisodes)+'.mkv'}});
    if (failMedia && username === 'upstream-0') return new Response('provider-private-error', {status:failMediaStatus});
    if (invalidLive&&u.pathname.endsWith('.m3u8'))return new Response(null,{status:302,headers:{location:'/not-a-playlist'}});
    if (u.pathname.endsWith('.m3u8')) return new Response('#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXT-X-MEDIA-SEQUENCE:1\n#EXT-X-KEY:METHOD=AES-128,URI="/key.bin"\n#EXTINF:4,\n/segment.ts\n', {headers:{'content-type':'application/vnd.apple.mpegurl'}});
    if (u.pathname.startsWith('/live/')) {
      return new Response(new ReadableStream({start(c) {c.enqueue(new Uint8Array([0x47,1,2,3]));if(endLiveSource)c.close()}, cancel() {cancellations.push(u.pathname)}}), {headers:{'content-type':'video/mp2t'}});
    }
    const range = new Headers(opts.headers).get('range');
    return new Response('data', {status:range ? 206 : 200, headers:{'content-type':'video/mp4','content-length':'4','accept-ranges':'bytes',...(range ? {'content-range':'bytes 0-3/1000'} : {})}});
  }
  if(u.pathname==='/not-a-playlist')return new Response('<html>temporarily unavailable</html>',{headers:{'content-type':'text/html'}});
  if (u.pathname === '/segment.ts') return new Response(new Uint8Array([0x47,1,2,3]), {headers:{'content-type':'video/mp2t'}});
  if (u.pathname === '/key.bin') return new Response(new Uint8Array(16), {headers:{'content-type':'application/octet-stream'}});
  if (/^\/episode-signed-\d+\.mkv$/.test(u.pathname)) {
    const range=new Headers(opts.headers).get('range');
    if(u.pathname==='/episode-signed-1.mkv' && range==='bytes=2-3')return new Response('expired-link',{status:403});
    return new Response(signedEpisodes===1?'ab':'cd',{status:206,headers:{'content-type':'video/x-matroska','content-range':signedEpisodes===1?'bytes 0-3/4':'bytes 2-3/4',etag:'"episode-v1"'}});
  }
  throw Error('Unexpected upstream path '+u.pathname);
};
const headers = device => ({'CF-Connecting-IP':'198.51.100.'+device, 'User-Agent':'Smarters-test/'+device});
const post = async (body, path = '') => {
  const response = await worker.fetch(new Request(origin+path, {method:'POST', body:JSON.stringify(body)}), env);
  return {status:response.status, data:await response.json()};
};
await post({action:'setup',setupSecret:env.ADMIN_SETUP_SECRET,username:'owner',password:'admin-password-test'}, '/admin');
const adminLogin = await post({action:'login',username:'owner',password:'admin-password-test'}, '/admin');
assert.equal(adminLogin.status, 200);
const admin = (action, body = {}) => post({action,access_token:adminLogin.data.access_token,...body}, '/admin');
for (let i=0;i<2;i++) assert.equal((await admin('provider-save', {mode:'single',url:providerOrigins[i],username:'upstream-'+i,password:'provider-password-test-'+i})).status, 200);
const customer = {username:'native-client',password:'customer-password-test'};
assert.equal((await admin('save', {create:true,...customer,status:'active',expiresAt:Date.now()+86400000})).status, 200);
const api = (action = '', params = {}, device = 1, method = 'GET') => {
  const query = new URLSearchParams({...customer,action,...params});
  return worker.fetch(new Request(origin+'/player_api.php'+(method === 'GET' ? '?'+query : ''), {method, headers:{...headers(device),...(method === 'POST' ? {'content-type':'application/x-www-form-urlencoded'} : {})},...(method === 'POST' ? {body:query} : {})}), env);
};
const media = (kind, id, ext, device = 1, extra = {}) => worker.fetch(new Request(`${origin}/${kind}/${customer.username}/${customer.password}/${id}.${ext}`, {...extra,headers:{...headers(device),...extra.headers}}), env);
const leases = async () => [...(await (await openLeaseStore(objects.get('__smn_accounts_v1').state.storage)).active()).values()];
const noProviderSecrets = data => {
  const text = JSON.stringify(data);
  for (const secret of [...providerOrigins,'upstream-0','upstream-1','provider-password-test-0','provider-password-test-1']) assert.ok(!text.includes(secret), 'provider configuration is private');
};

assert.equal((await worker.fetch(new Request(origin+'/player_api.php'), env)).status, 401);
assert.equal((await worker.fetch(new Request(origin.replace('https:','http:')+'/player_api.php'), env)).status, 400);
const callsBefore = providerCalls.length;
for (const login of [{...customer,password:'wrong-test-password'}, {username:'owner',password:'admin-password-test'}, {username:'upstream-0',password:'provider-password-test-0'}]) {
  const response = await api('', login); assert.equal(response.status, 401); assert.equal((await response.json()).user_info.auth, 0);
}
assert.equal(providerCalls.length, callsBefore, 'unknown customers never fall back to provider authentication');
const profile = await (await api()).json();
assert.equal(profile.user_info.auth, 1); assert.equal(profile.user_info.username, customer.username);
assert.equal(profile.user_info.password, customer.password); assert.equal(profile.server_info.https_port, '443');
assert.equal(profile.server_info.server_protocol, 'https'); assert.equal(profile.user_info.max_connections, '3'); noProviderSecrets(profile);
assert.equal((await (await api('', {}, 1, 'POST')).json()).user_info.auth, 1);
assert.equal((await post({action:'xtream-save',enabled:false},'/admin')).status, 401);
assert.equal((await admin('xtream-settings')).data.enabled, true);
assert.equal((await admin('xtream-check')).data.compatible, true);

const movieCategories = await (await api('get_vod_categories')).json();
const movies = await (await api('get_vod_streams')).json();
assert.equal(movies.length, 2); assert.equal(new Set(movies.map(m => m.stream_id)).size, 2);
assert.notEqual(movieCategories[0].category_id, movieCategories[1].category_id);
for (let i=0;i<2;i++) {
  assert.equal(movies[i].category_id, movieCategories[i].category_id);
  assert.equal(movies[i].smn_profile.type,'movie');assert.equal(movies[i].smn_profile.id,'123');assert.ok(movies[i].smn_profile.server);assert.notEqual(String(movies[i].stream_id),movies[i].smn_profile.id,'web identity remains independent of the mapped Xtream ID');
  assert.equal(new URL(movies[i].direct_source).origin, origin);
  const filtered = await (await api('get_vod_streams',{category_id:movieCategories[i].category_id})).json();
  assert.deepEqual(filtered.map(m => m.name), ['Movie '+i]);
  const details = await (await api('get_vod_info',{vod_id:movies[i].stream_id})).json();
  assert.equal(details.info.name, 'Movie '+i); assert.equal(details.movie_data.stream_id, movies[i].stream_id); noProviderSecrets(details);
}
noProviderSecrets(movies); noProviderSecrets(movieCategories);
const registryStorage=objects.get('__smn_xtream_catalog_v1').state.storage;
const counterUse=()=>[registryStorage.nextIdReads,registryStorage.nextIdWrites];
const counterBeforeRefresh=counterUse();
assert.ok(registryStorage.nextIdWrites>0,'first registration allocated public IDs');
assert.deepEqual(await (await api('get_vod_streams')).json(), movies, 'catalog refresh preserves public IDs');
assert.deepEqual(counterUse(),counterBeforeRefresh,'refresh of registered titles does not read or write the ID allocator');
const recordWritesBeforeRefresh=registryStorage.catalogRecordWrites;
assert.deepEqual(await (await api('get_vod_categories')).json(),movieCategories);
assert.deepEqual(await (await api('get_vod_streams')).json(),movies);
assert.equal(registryStorage.catalogRecordWrites,recordWritesBeforeRefresh,'switching between category and title listings does not rewrite the same categories');
const catalogObject=env.PLAYBACK_SESSIONS.get('__smn_xtream_catalog_v1');
const catalogCall=async(path,body)=>{
  const response=await catalogObject.fetch('https://private/accounts/'+path,{method:'POST',body:JSON.stringify(body)});
  assert.equal(response.status,200);
  return response.json();
};
const catalogEntry={kind:'movie',server:'new-provider',upstreamId:'1',ext:'mp4'};
const registerEntries=entries=>catalogCall('xtream-register',{entries});
const [[firstId,secondId],[sameId,thirdId]]=await Promise.all([
  registerEntries([catalogEntry,{...catalogEntry,upstreamId:'2'}]),
  registerEntries([catalogEntry,{...catalogEntry,upstreamId:'3'}])
]);
assert.equal(firstId,sameId);
assert.equal(new Set([firstId,secondId,thirdId]).size,3,'overlapping imports allocate unique IDs');
const counterBeforeEdit=counterUse();
assert.deepEqual(await registerEntries([{...catalogEntry,ext:'mkv'}]),[firstId]);
assert.equal((await catalogCall('xtream-resolve',{id:firstId})).ext,'mkv','catalog edits still reach existing entries');
assert.deepEqual(counterUse(),counterBeforeEdit);
const channels = await (await api('get_live_streams')).json();
{
 const storage=objects.get('__smn_accounts_v1').state.storage;
 const key='user:'+customer.username,original=await storage.get(key);
 await storage.put(key,{...original,liveCatalogCompatibility:true});
 try{
  for(const device of [1,81]){
   const compatible=await (await api('get_live_streams',{},device)).json();
   assert.deepEqual(compatible,channels.map((row,index)=>({...row,num:row.num??index+1,
    added:String(row.added??'0'),tv_archive:row.tv_archive??0,tv_archive_duration:row.tv_archive_duration??0,custom_sid:''})));
  }
 }finally{await storage.put(key,original);}
}
const series = await (await api('get_series')).json();
const seriesCategories = await (await api('get_series_categories')).json();

// Real Worker route: three identical clients behind one router have separate
// native receipts, even though aggregate telemetry is rate limited per account.
const monitorHeader='X-SNAP-Playback-Monitor',monitorResponse='X-SNAP-Playback-Quality';
const monitorNonces=Array.from({length:3},()=>crypto.randomUUID()),monitorTickets=[];
for(const nonce of monitorNonces){
 const response=await media('live',channels[0].stream_id,'m3u8',90,{headers:{[monitorHeader]:nonce}});
 assert.equal(response.status,200);monitorTickets.push(response.headers.get(monitorResponse));assert.match(monitorTickets.at(-1),/^[A-Za-z0-9_-]{40,4096}$/);await response.text();
}
let monitoredLeases=await leases();assert.equal(monitoredLeases.length,3);assert.equal(new Set(monitoredLeases.map(l=>l.sid)).size,3,'same IP and user agent must not merge independent native players');
assert.equal((await media('live',channels[0].stream_id,'m3u8',90,{headers:{[monitorHeader]:crypto.randomUUID()}})).status,409,'a new viewer at the three-device limit is rejected');
const originalViewer=monitoredLeases.find(l=>l.sid===monitoredLeases[0].sid);
for(let i=0;i<8;i++){
 const switched=await media('live',channels[i%2].stream_id,'m3u8',90,{headers:{[monitorHeader]:monitorNonces[0]}});
 assert.equal(switched.status,200,'one stable viewer can change channels without needing a fourth slot');monitorTickets[0]=switched.headers.get(monitorResponse);await switched.text();assert.equal((await leases()).length,3);
}
const monitorAuth=await post({op:'auth',...customer});assert.equal(monitorAuth.status,200);
const monitorMetric=(stallMs=0)=>({report_id:crypto.randomUUID(),platform:'android',type:'live',server:channels[0].smn_profile.server,quality:'1080',watchMs:10000,stallMs,stalls:stallMs?1:0,errors:0,decoded:300,dropped:0,bytes:300000,started:true,startupMs:500,attempted:true,failedStart:false});
const reportQuality=(receipt,metric=monitorMetric(),access=monitorAuth.data.access_token,ageMs=0)=>post({op:'playback_metric',access_token:access,quality_ticket:receipt,metric,observation:{width:1920,height:1080,ageMs}});
for(let i=0;i<3;i++){
 const r=await reportQuality(monitorTickets[i],monitorMetric([0,400,1000][i]));assert.equal(r.status,200);assert.equal(r.data.qualityHandled,true);if(i)assert.equal(r.data.limited,true,'per-connection quality remains available when aggregate telemetry is throttled');
}
monitoredLeases=await leases();assert.deepEqual(monitoredLeases.map(l=>l.quality.level).sort(),['fair','good','poor']);assert.ok(monitoredLeases.every(l=>l.quality.width===1920&&l.quality.height===1080));
const firstMonitored=monitoredLeases.find(l=>l.quality.level==='good');
assert.equal((await reportQuality('A'.repeat(80))).data.qualityHandled,undefined);
assert.equal((await reportQuality(monitorTickets[0],monitorMetric(9000),monitorAuth.data.access_token,46000)).data.qualityHandled,undefined);
assert.equal((await reportQuality(monitorTickets[0],monitorMetric(9000))).data.qualityHandled,undefined,'a rapid additional quality report is bounded by its own lease rate');
const foreignMonitor={username:'foreign-native',password:'foreign-native-password-test'};
assert.equal((await admin('save',{create:true,...foreignMonitor,status:'active',expiresAt:Date.now()+86400000})).status,200);
const foreignAuth=await post({op:'auth',...foreignMonitor});assert.equal((await reportQuality(monitorTickets[0],monitorMetric(9000),foreignAuth.data.access_token)).data.qualityHandled,undefined);
assert.equal((await leases()).find(l=>l.sid===firstMonitored.sid).quality.level,'good','foreign credentials cannot update another customer receipt');
const replacementMonitor=await media('live',channels[0].stream_id,'m3u8',90,{headers:{[monitorHeader]:monitorNonces[0]}}),replacementTicket=replacementMonitor.headers.get(monitorResponse);await replacementMonitor.text();
assert.notEqual(replacementTicket,monitorTickets[0]);assert.equal((await leases()).find(l=>l.sid===firstMonitored.sid).quality,undefined,'a replacement reservation clears the old quality');
await reportQuality(monitorTickets[0],monitorMetric(9000));assert.equal((await leases()).find(l=>l.sid===firstMonitored.sid).quality,undefined,'delayed old receipt cannot mark its replacement as poor');
assert.equal((await reportQuality(replacementTicket)).data.qualityHandled,true);assert.equal((await leases()).find(l=>l.sid===firstMonitored.sid).quality.level,'good');
const releaseNative=(receipt,access=monitorAuth.data.access_token)=>post({op:'playback_release',access_token:access,quality_ticket:receipt,sid:'caller-controlled-ignored'});
assert.equal((await releaseNative('A'.repeat(80))).status,403);
assert.equal((await releaseNative(replacementTicket,foreignAuth.data.access_token)).status,403,'foreign accounts cannot release another viewer');
assert.equal((await leases()).length,3);
assert.equal((await releaseNative(monitorTickets[0])).status,200);assert.equal((await leases()).length,3,'a delayed close cannot remove a newer request that reused its lease');
assert.equal((await releaseNative(replacementTicket)).status,200);assert.equal((await leases()).length,2,'only the exact closed viewer is released');
assert.equal((await releaseNative(replacementTicket)).status,200);assert.equal((await leases()).length,2,'repeated close is idempotent');
for(const lease of await leases())await objects.get('__smn_accounts_v1').fetch(new Request('https://private/accounts/release-session',{method:'POST',body:JSON.stringify({sid:lease.sid})}));
assert.equal((await leases()).length,0);

const filteredSeries = await (await api('get_series', {category_id:seriesCategories[1].category_id})).json();
assert.deepEqual(filteredSeries.map(s => s.name), ['Series 1']);
const episodes = [];
for (let i=0;i<2;i++) {
  const details = await (await api('get_series_info',{series_id:series[i].series_id})).json();
  assert.equal(details.info.name, 'Series '+i); assert.equal(details.episodes['1'].length, 1);
  assert.equal(details.seasons.length,1);assert.equal(details.seasons[0].season_number,1);
  assert.equal(details.seasons[0].episode_count,1);assert.equal(details.seasons[0].id,1);
  assert.equal(details.episodes['1'][0].season,1);
  const episode = details.episodes['1'][0]; episodes.push(episode);
  assert.equal(episode.smn_profile.type,'series');assert.equal(episode.smn_profile.episodeId,'88');assert.equal(episode.smn_profile.id,series[i].smn_profile.id);assert.equal(episode.smn_profile.server,series[i].smn_profile.server);
  assert.equal(new URL(episode.direct_source).origin, origin); noProviderSecrets(details);
}
assert.notEqual(episodes[0].id, episodes[1].id);
offset+=31000;invalidSeriesDetail=true;
try{
 const failedDetail=await api('get_series_info',{series_id:series[0].series_id});
 assert.equal(failedDetail.status,502);
 assert.equal(failedDetail.headers.get('X-SMN-Error-Code'),'series_catalog_invalid_reply');
 assert.deepEqual(await failedDetail.json(),{error:'series_catalog_invalid_reply'});
}finally{invalidSeriesDetail=false;offset-=31000;}
assert.equal((await api('get_vod_info',{vod_id:series[0].series_id})).status, 404);
assert.equal((await media('movie',channels[0].stream_id,'mp4')).status, 404);
assert.equal((await media('series',series[0].series_id,'mkv')).status, 404);
assert.equal((await api('delete_user')).status, 403);
assert.deepEqual(profile.smn_watch_progress,{version:1,read:'get_watch_progress',write:'set_watch_progress',unit:'seconds'});
const nativeProfile=(op,patches)=>post({op,access_token:monitorAuth.data.access_token,patches});
const watchMovie=movies[0],watchEpisode=episodes[1],checkpointAt=Date.now()-1000;
const nativeMovie={...watchMovie.smn_profile,kind:'progress',key:`movie:${watchMovie.smn_profile.server}:${watchMovie.smn_profile.id}`,time:1200,duration:4800,updatedAt:checkpointAt};
assert.equal((await nativeProfile('profile_patch',[nativeMovie])).status,200);
const otherTv=await (await api('get_watch_progress',{stream_id:watchMovie.stream_id},95)).json();
assert.deepEqual(otherTv.records,[nativeMovie],'the DNS player reads the native account’s checkpoint');
const report={stream_id:watchEpisode.id,position_seconds:'1200',duration_seconds:'3000',updated_at:String(checkpointAt)};
assert.equal((await api('set_watch_progress',report,96)).status,405);
assert.equal((await api('set_watch_progress',{...report,stream_id:channels[0].stream_id},96,'POST')).status,404);
assert.equal((await api('set_watch_progress',{...report,position_seconds:'-1'},96,'POST')).status,400);
assert.equal((await api('set_watch_progress',report,96,'POST')).status,200);
const nativeEpisode=(await nativeProfile('profile_get')).data.records.find(row=>row.type==='series');
assert.equal(nativeEpisode.time,1200);
assert.deepEqual({id:nativeEpisode.id,server:nativeEpisode.server,episodeId:nativeEpisode.episodeId},
  {id:watchEpisode.smn_profile.id,server:watchEpisode.smn_profile.server,episodeId:watchEpisode.smn_profile.episodeId});
await api('set_watch_progress',{...report,position_seconds:'600',updated_at:String(checkpointAt-1)},95,'POST');
assert.equal((await nativeProfile('profile_get')).data.records.find(row=>row.type==='series').time,1200,'a delayed report cannot rewind the active checkpoint');
// A second Xtream device imports only the standard catalog fields.
// The account bookmark must remain identifiable even when both providers
// use the same upstream movie and episode numbers.
{
 const refreshed=await api('get_series',{},95,'POST');
 assert.match(refreshed.headers.get('cache-control'),/no-store/);
 const list=await refreshed.json();
 assert.deepEqual(list,[{...series[1],name:'RETOMAR 20:00 · Series 1'},series[0]]);
 const detail=await (await api('get_series_info',{series_id:list[0].series_id},95)).json();
 assert.deepEqual(detail.episodes['1'],[{...watchEpisode,title:'RETOMAR 20:00 · Episode one'}]);
 assert.match(detail.seasons[0].name,/^RETOMAR/);
 const other=await (await api('get_series_info',{series_id:list[1].series_id},95)).json();
 assert.deepEqual(other.episodes['1'],[episodes[0]]);
 const outside=await (await api('get_series',{category_id:series[0].category_id},95)).json();
 assert.deepEqual(outside,[series[0]]);
 const otherAccount=await (await api('get_series',foreignMonitor,94)).json();
 assert.deepEqual(otherAccount,series,'account history is never part of the shared catalog');
 const refreshedMovies=await (await api('get_vod_streams',{},95)).json();
 assert.deepEqual(refreshedMovies,[{...movies[0],name:'RETOMAR 20:00 · Movie 0'},movies[1]]);
 noProviderSecrets(list);noProviderSecrets(detail);
}
const done=await (await api('set_watch_progress',{stream_id:watchEpisode.id,completed:'true'},96,'POST')).json();
assert.equal(done.records[0].completed,true);
assert.deepEqual(await (await api('get_series',{},95)).json(),series,'a completion removes the marker');
assert.equal(done.records[0].episodeId,watchEpisode.smn_profile.episodeId);
const foreignWatch=await post({op:'profile_get',access_token:foreignAuth.data.access_token});
assert.deepEqual(foreignWatch.data.records,[],'another subscriber cannot read the account profile');
const epg = await (await api('get_short_epg',{stream_id:channels[1].stream_id})).json();
assert.equal(atob(epg.epg_listings[0].title), 'Test program 1');

const movie = await media('movie', movies[1].stream_id, 'mp4', 1, {headers:{range:'bytes=0-3'}});
assert.equal(movie.status,206); assert.equal(movie.headers.get('content-range'),'bytes 0-3/1000'); assert.equal(await movie.text(),'data');
assert.equal((await leases()).length,0, 'completed media releases its reservation');
const head = await media('movie',movies[0].stream_id,'mp4',1,{method:'HEAD'});
assert.equal(head.status,200); assert.equal(head.headers.get('content-length'),'1000');
// Unsatisfied seeks must retain only safe range metadata, not provider errors.
const rangeLeaseOwners=async()=>(await leases()).map(l=>l.sid+'|'+l.request_id).sort(),leasesBeforeRangeErrors=await rangeLeaseOwners();
for(const [index,test] of [
 {kind:'movie',id:movies[0].stream_id,ext:'mp4',method:'GET',range:'bytes */1000',accept:'bytes'},
 {kind:'series',id:episodes[0].id,ext:'mkv',method:'GET',range:'bytes */0',accept:'none'},
 {kind:'movie',id:movies[0].stream_id,ext:'mp4',method:'HEAD',range:'bytes */1000',accept:'bytes'},
 {kind:'movie',id:movies[0].stream_id,ext:'mp4',method:'GET',range:'bytes */'+'9'.repeat(20),accept:'bytes'},
 {kind:'movie',id:movies[0].stream_id,ext:'mp4',method:'GET',range:'bytes */private-token',accept:'private-token',invalid:true},
 {kind:'movie',id:movies[0].stream_id,ext:'mp4',method:'GET',range:'bytes */'+'9'.repeat(21),accept:'bytes',invalid:true},
 {kind:'movie',id:movies[0].stream_id,ext:'mp4',method:'GET',range:null,accept:null}
].entries()){
 await objects.get('__smn_accounts_v1').state.storage.delete('provider-health');
 rangeErrorHeaders={'content-length':'22','x-provider-secret':'private-token','set-cookie':'private-token','location':'https://private.invalid/secret','etag':'"private-token"',...(test.range?{'content-range':test.range}:{}),...(test.accept?{'accept-ranges':test.accept}:{})};
 const before=providerCalls.length,canceled=rangeErrorCancellations;
 const rejected=await media(test.kind,test.id,test.ext,50+index,{method:test.method,headers:{Range:'bytes=9999-'}});
 assert.equal(rejected.status,416);assert.equal(rejected.headers.get('content-range'),test.invalid?null:test.range);
 assert.equal(rejected.headers.get('accept-ranges'),['bytes','none'].includes(test.accept)?test.accept:null);
 assert.equal(rejected.headers.get('access-control-allow-origin'),'https://snapmovienow.github.io');assert.match(rejected.headers.get('access-control-expose-headers'),/Content-Range/);
 assert.equal(rejected.headers.get('content-length'),null,'the upstream error body length is not the JSON error length');
 for(const name of ['x-provider-secret','set-cookie','location','etag'])assert.equal(rejected.headers.get(name),null);
 const body=await rejected.text();if(test.method==='HEAD')assert.equal(body,'');else assert.deepEqual(JSON.parse(body),{error:'upstream_unavailable'});
 assert.ok(!JSON.stringify([...rejected.headers]).includes('private-token'));assert.ok(!body.includes('private-provider-error'));
 assert.equal(providerCalls.slice(before).filter(c=>/^\/(movie|series)\//.test(c.path)).length,1,'416 does not retry or switch content');
 assert.equal(rangeErrorCancellations,canceled+1,'the failed upstream body is canceled');assert.deepEqual(await rangeLeaseOwners(),leasesBeforeRangeErrors,'failed range releases only its own reservation');
}
rangeErrorHeaders=null;await objects.get('__smn_accounts_v1').state.storage.delete('provider-health');
const episodeResponse = await media('series',episodes[1].id,'mkv');
assert.equal(episodeResponse.status,200); assert.equal(await episodeResponse.text(),'data');
assert.ok(providerCalls.some(c => c.origin===providerOrigins[1] && /\/series\/.+\/88\.mkv$/.test(c.path)), 'episodes use their original provider and ID');
renewEpisode=true;
const renewed=await media('series',episodes[1].id,'mkv');assert.equal(renewed.status,206);assert.equal(await renewed.text(),'abcd');
assert.equal(signedEpisodes,2,'recovery renews the original authorised entry point instead of reusing an expired signed URL');
assert.equal((await leases()).length,0);renewEpisode=false;

assert.equal((await admin('provider-save', {mode:'single',url:providerOrigins[0],username:'upstream-backup',password:'provider-password-test-backup'})).status, 200);
failMedia = true;
const failoverStart = providerCalls.length;
const alternative = await media('movie', movies[0].stream_id, 'mp4');
assert.equal(alternative.status, 200); assert.equal(await alternative.text(), 'data');
const failoverCalls = providerCalls.slice(failoverStart).filter(c => c.path.startsWith('/movie/'));
assert.equal(failoverCalls.length, 2); assert.ok(failoverCalls[0].path.includes('/upstream-0/')); assert.ok(failoverCalls[1].path.includes('/upstream-backup/'));
assert.equal((await leases()).length, 0, 'failed and finished alternative streams release their reservations');
failMediaStatus=404;
const missingOnFirstAccount=await media('movie',movies[0].stream_id,'mp4');
assert.equal(missingOnFirstAccount.status,200);assert.equal(await missingOnFirstAccount.text(),'data');
assert.equal((await leases()).length,0,'a provider 404 retries another authorised account and releases failed reservations');
// Each injected status is an independent failover scenario. Production keeps
// health/circuit history and avoids retrying a source already known to fail.
for(const [i,status]of [500,520,522,524,525,526].entries()){
 await objects.get('__smn_accounts_v1').state.storage.delete('provider-health');
 failMediaStatus=status;const before=providerCalls.length;
 const resumed=await media('series',episodes[0].id,'mkv',30+i,{headers:{range:'bytes=0-3'}});
 assert.equal(resumed.status,206,'a gateway '+status+' can recover an episode seek on another authorised source');
 assert.equal(resumed.headers.get('content-range'),'bytes 0-3/1000');assert.equal(await resumed.text(),'data');
 const calls=providerCalls.slice(before).filter(c=>c.path.startsWith('/series/'));
 assert.equal(calls.length,2);assert.ok(calls[0].path.includes('/upstream-0/'));assert.ok(calls[1].path.includes('/upstream-backup/'));
 assert.equal(await (await openLeaseStore(objects.get('__smn_accounts_v1').state.storage)).count(),0,'failed and completed seek attempts release their own reservations');
}
failMedia = false;failMediaStatus=503;

// A slow reseller refresh must not block a new native playback with a recent
// inventory, including an hour-old retained pool. Individual playback credentials still receive a fresh check.
const accountsStore = objects.get('__smn_accounts_v1').state.storage;
const stale = await accountsStore.get('pool'); stale.syncedAt = stale.attemptedAt = Date.now()-3600000; await accountsStore.put('pool', stale);
const savedFetch = globalThis.fetch;
let unblockRefresh; const refreshGate = new Promise(resolve => {unblockRefresh=resolve});
let checkingRefresh = true;
globalThis.fetch = async (url, opts) => {if(checkingRefresh && new URL(url).pathname==='/player_api.php' && new URL(url).searchParams.get('username')==='upstream-backup' && !new URL(url).searchParams.has('action')) {checkingRefresh=false; await refreshGate} return savedFetch(url, opts)};
const background = [], context = {waitUntil:task => background.push(task)};
// A fresh viewer isolates refresh latency from the previous viewer's valid
// backup-account affinity established by the failover checks above.
const nativeRequest = new Request(`${origin}/movie/${customer.username}/${customer.password}/${movies[0].stream_id}.mp4`, {headers:headers(9)});
let deadline;
try {
  const quick = await Promise.race([worker.fetch(nativeRequest, env, context), new Promise((_,reject) => {deadline=setTimeout(()=>reject(Error('playback_waited_for_pool_refresh')),2000)})]);
  assert.equal(quick.status,200); assert.equal(background.length,5,'inventory refresh, validation lifetime, successful media reporting, account selection and timing persistence run without blocking playback'); assert.equal(await quick.text(),'data');
} finally {clearTimeout(deadline); unblockRefresh(); await Promise.all(background); globalThis.fetch=savedFetch}

const afterDNS=(await nativeProfile('profile_get')).data.records;
assert.equal(afterDNS.find(r=>r.key==='lastMovie').id,watchMovie.smn_profile.id);
assert.equal(afterDNS.find(r=>r.key===nativeMovie.key).time,nativeMovie.time,'selection alone cannot overwrite a measured position');

// A normal playback in a player which never submits a timestamp.
{
 const playFromA=async (url) => {
   const tasks=[];
   const response=await worker.fetch(new Request(url,{headers:headers(48)}),env,{waitUntil:p=>tasks.push(p)});
   assert.ok(response.ok);await response.text();while(tasks.length)await Promise.all(tasks.splice(0));
 };
 await playFromA(movies[1].direct_source);
 assert.deepEqual(await (await api('get_vod_streams',{},49)).json(),[{...movies[1],name:'RETOMAR · Movie 1'},movies[0]]);
 assert.deepEqual(await (await api('get_vod_streams',foreignMonitor,49)).json().then(a=>a.map(x=>x.name)),['Movie 0','Movie 1']);
 await playFromA(episodes[0].direct_source);
 const next=await (await api('get_series_info',{series_id:series[0].series_id},49)).json();
 assert.equal(next.episodes['1'][0].title,'RETOMAR · Episode one');
 assert.deepEqual(await (await api('get_series',{},49)).json(),[{...series[0],name:'RETOMAR · Series 0'},series[1]]);
 await playFromA(channels[1].direct_source);
 const liveAfter=await (await api('get_live_streams',{},49)).json();
 assert.deepEqual(liveAfter,[{...channels[1],name:'RETOMAR · Channel 1'},channels[0]]);
 assert.deepEqual((await (await api('get_live_streams',foreignMonitor,49)).json()).map(x=>x.name),['Channel 0','Channel 1']);
 assert.equal((await nativeProfile('profile_get')).data.records.find(r=>r.key===nativeMovie.key).time,nativeMovie.time);
}

// After the bounded validation cache expires, an upstream outage still fails closed.
offset+=120001;failValidation=true;
const unavailablePlayback=await media('movie',movies[0].stream_id,'mp4');
assert.equal(unavailablePlayback.status,503);assert.equal((await unavailablePlayback.json()).error,'provider_unavailable');
assert.equal((await leases()).length,0);
const retainedInventory=await accountsStore.get('pool');retainedInventory.attemptedAt=0;await accountsStore.put('pool',retainedInventory);
const retainedCatalog=await api('get_vod_categories');assert.equal(retainedCatalog.status,200);
assert.equal((await accountsStore.get('pool')).lines.length,3,'a provider HTTP 503 with a JSON body does not mark accounts inactive');
failValidation=false;
const recoveredPlayback=await media('movie',movies[0].stream_id,'mp4');assert.equal(recoveredPlayback.status,200);await recoveredPlayback.text();

invalidLive=true;
const invalidMaster=await media('live',channels[0].stream_id,'m3u8');
assert.equal(invalidMaster.status,502,'HTTP 200 HTML after a redirect must not be advertised as a healthy HLS signal or as exhausted capacity');
assert.ok(!(await invalidMaster.text()).startsWith('#EXTM3U'));
assert.equal((await leases()).length,0,'invalid signals release all attempted reservations');
invalidLive=false;
const hls = await media('live',channels[0].stream_id,'m3u8');
assert.equal(hls.status,200);const master=await hls.text();noProviderSecrets(master);
assert.ok(master.includes('#EXT-X-STREAM-INF:'),'a native player loads a master and polls its signed media playlist');
const signedPlaylist=master.split('\n').find(line=>line.startsWith('https://'));
const callsBeforePrepared=providerCalls.length;
const preparedPlaylist=await worker.fetch(new Request(signedPlaylist),env);assert.equal(preparedPlaylist.status,200);
assert.equal(providerCalls.length,callsBeforePrepared,'the prepared first playlist is reused without another provider connection');
const manifest=await preparedPlaylist.text();noProviderSecrets(manifest);
const segmentUrl = manifest.split('\n').find(line => line.startsWith('https://'));
const keyUrl = manifest.match(/URI="([^"]+)"/)[1];
assert.equal(new URL(segmentUrl).origin, origin);
assert.equal((await worker.fetch(new Request(keyUrl),env)).status,200);
const repeated = await media('live',channels[0].stream_id,'m3u8'); const repeatedMaster=await repeated.text();
assert.equal((await leases()).length,1, 'playlist polling reuses the original provider reservation');
assert.equal((await worker.fetch(new Request(signedPlaylist),env)).status,410,'a replacement invalidates old HLS tickets so an old player cannot renew its reservation');
const renewedPlaylist=repeatedMaster.split('\n').find(x=>x.startsWith('https://'));
const renewedText=await(await worker.fetch(new Request(renewedPlaylist),env)).text();
const renewedSegment=renewedText.split('\n').find(x=>x.startsWith('https://'));
assert.equal((await leases()).length,1,'refreshing the new signed playlist preserves its one reservation');
for (let i=0;i<2;i++) {
  offset+=80000;
  const segment = await worker.fetch(new Request(renewedSegment),env);
  assert.equal(segment.status,200); assert.equal((await segment.arrayBuffer()).byteLength,4);
}
assert.equal((await leases()).length,1, 'HLS renews beyond 90 seconds without web-player heartbeats');
for (let device=2;device<=3;device++) {const response=await media('live',channels[0].stream_id,'m3u8',device);assert.equal(response.status,200);await response.text()}
assert.equal((await media('live',channels[0].stream_id,'m3u8',4)).status,409, 'a customer cannot exceed three concurrent device sessions');
assert.equal((await (await api()).json()).user_info.active_cons,'3');
assert.equal((await admin('xtream-save',{enabled:false})).status,200);
assert.equal((await leases()).length,0); assert.equal((await api()).status,403);
assert.equal((await worker.fetch(new Request(segmentUrl),env)).status,410);
assert.equal((await post({op:'auth',...customer})).status,200, 'disabling Xtream preserves the web service');
await admin('xtream-save',{enabled:true});
assert.equal((await worker.fetch(new Request(segmentUrl),env)).status,410, 'reenabling does not resurrect old stream tickets');

// The real native TV route must deliver source EOF before a delayed release.
// The reservation is still released once the separate account service responds.
const originalGet=env.PLAYBACK_SESSIONS.get,pendingReleases=[];
let unblockRelease,eofTimer;
const releaseGate=new Promise(resolve=>{unblockRelease=resolve;});
env.PLAYBACK_SESSIONS.get=function(id){
 const stub=originalGet.call(this,id);
 return id!=='__smn_accounts_v1'?stub:{fetch(url,options){
  if(new URL(url).pathname!=='/accounts/release')return stub.fetch(url,options);
  const task=releaseGate.then(()=>stub.fetch(url,options));pendingReleases.push(task);return task;
 }};
};
endLiveSource=true;
try{
 const ended=await media('live',channels[0].stream_id,'ts');assert.equal(ended.status,200);
 const reader=ended.body.getReader();assert.deepEqual([...(await reader.read()).value],[0x47,1,2,3]);
 const eof=await Promise.race([reader.read(),new Promise(resolve=>{eofTimer=setTimeout(()=>resolve('release_blocked_native_eof'),500);})]);
 assert.notEqual(eof,'release_blocked_native_eof','native TV signals EOF while capacity release is still pending');
 assert.equal(eof.done,true);assert.equal(pendingReleases.length,1);
}finally{
 clearTimeout(eofTimer);endLiveSource=false;unblockRelease();
 await Promise.all(pendingReleases);env.PLAYBACK_SESSIONS.get=originalGet;
}
assert.equal((await leases()).length,0,'background EOF cleanup releases the exact native TV reservation');

// Actual Worker native route: a pending session read must not bypass idle cleanup.
{
 const get=env.PLAYBACK_SESSIONS.get,interval=setInterval,clear=clearInterval;
 let tick,hold=false,unblock,checkStarted=false;
 globalThis.setInterval=(fn,ms)=>ms===25000?(tick=fn,1):interval(fn,ms);
 globalThis.clearInterval=id=>{if(id!==1)clear(id)};
 env.PLAYBACK_SESSIONS.get=function(id){const stub=get.call(this,id);return {fetch(url,options){
  if(hold&&String(id).startsWith('xtream:')&&new URL(url).pathname==='/check'){checkStarted=true;return new Promise(resolve=>{unblock=()=>resolve(Response.json({ok:true}))})}
  return stub.fetch(url,options);
 }}};
 let pending;
 try{
  const response=await media('live',channels[0].stream_id,'ts');assert.equal(response.status,200);
  const reader=response.body.getReader();await reader.read();
  const blocked=reader.read();const rejected=assert.rejects(blocked,/stream_idle/);
  await new Promise(resolve=>setTimeout(resolve,0));hold=true;offset+=25000;pending=tick();
  await new Promise(resolve=>setTimeout(resolve,0));assert.equal(checkStarted,true);
  offset+=25001;await tick();await rejected;
  unblock();await pending;assert.equal((await leases()).length,0);
 }finally{hold=false;unblock?.();await pending;offset=0;env.PLAYBACK_SESSIONS.get=get;globalThis.setInterval=interval;globalThis.clearInterval=clear}
}

const cancellationsBeforeRaw=cancellations.length;
const raw = await media('live',channels[0].stream_id,'ts');
assert.equal(raw.status,200); await raw.body.cancel();
assert.equal(cancellations.length,cancellationsBeforeRaw+1); assert.equal((await leases()).length,0, 'native player disconnect releases capacity');
const first = await media('live',channels[0].stream_id,'ts');
const replacement = await media('live',channels[0].stream_id,'ts');
await first.body.cancel(); assert.equal((await leases()).length,1, 'a late canceled request cannot release its replacement');
await replacement.body.cancel(); assert.equal((await leases()).length,0);
// A failing earlier preparation must not allocate again after a channel switch.
const upstreamFetch=globalThis.fetch;let oldEntered,finishOld;
const entered=new Promise(resolve=>oldEntered=resolve),lateFailure=new Promise(resolve=>finishOld=resolve);
let holdOld=true;
globalThis.fetch=async(url,opts)=>{if(holdOld&&new URL(url).pathname.endsWith('.ts')){holdOld=false;oldEntered();await lateFailure;return new Response('late provider failure',{status:503})}return upstreamFetch(url,opts)};
const pendingOld=media('live',channels[0].stream_id,'ts');await entered;
const latest=await media('live',channels[0].stream_id,'ts');assert.equal(latest.status,200);
finishOld();assert.equal((await pendingOld).status,410,'superseded retry cannot acquire another account');
assert.equal((await leases()).length,1,'only the replacement owns a reservation');
await latest.body.cancel();assert.equal((await leases()).length,0);globalThis.fetch=upstreamFetch;


await admin('save',{create:false,...customer,status:'active',permissions:{movies:true,series:true,tv:false}});
assert.deepEqual(await (await api('get_live_categories')).json(),[]);
assert.deepEqual(await (await api('get_live_streams')).json(),[]);
assert.equal((await media('live',channels[0].stream_id,'m3u8')).status,403);
assert.equal((await api('get_vod_streams')).status,200);
await admin('save',{create:false,...customer,status:'active',permissions:{movies:false,series:false,tv:true}});
assert.deepEqual(await (await api('get_series')).json(),[]);
assert.equal((await api('get_vod_info',{vod_id:movies[0].stream_id})).status,403);
const beforeSuspend = await media('live',channels[0].stream_id,'m3u8'); const beforeSuspendText = await beforeSuspend.text();
const revokedSegment = beforeSuspendText.split('\n').find(line => line.startsWith('https://'));
await admin('save',{create:false,...customer,status:'suspended'});
assert.equal((await api()).status,401); assert.equal((await worker.fetch(new Request(revokedSegment),env)).status,410);
await admin('save',{create:false,...customer,status:'active',password:'changed-password-test'});
assert.equal((await api()).status,401); customer.password='changed-password-test'; assert.equal((await api()).status,200);
await admin('save',{create:false,...customer,status:'active',expiresAt:Date.now()+1000}); offset+=2000;
assert.equal((await api()).status,401, 'expired customer is rejected even with a cached password check');
await admin('save',{create:false,...customer,status:'active'});
await admin('delete',{username:customer.username}); assert.equal((await api()).status,401);

const privateRegistry=env.PLAYBACK_SESSIONS.get('__smn_xtream_catalog_v1');
const register=async entries => {
  const response=await privateRegistry.fetch('https://private/accounts/xtream-register',{method:'POST',body:JSON.stringify({entries})}); assert.equal(response.status,200); return response.json();
};
const batch=Array.from({length:130},(_,i)=>({kind:'movie',server:'test-server',upstreamId:String(10000+i),ext:'mp4'}));
const ids=await register(batch); assert.equal(new Set(ids).size,130); assert.deepEqual(await register(batch),ids);
const concurrent=await Promise.all([register(batch.slice(0,60)),register(batch.slice(30,90))]);
assert.deepEqual(concurrent[0],ids.slice(0,60)); assert.deepEqual(concurrent[1],ids.slice(30,90));
const safe=publicMetadata({poster:'https://images.example.test/clean.jpg',bad:'http://[broken',hidden:'//ccf.center:8444/movie/upstream-0/provider-password-test-0/123.mp4'}, {origin:providerOrigins[0],username:'upstream-0',password:'provider-password-test-0'});
assert.equal(safe.poster,'https://images.example.test/clean.jpg'); assert.equal(safe.bad,''); assert.equal(safe.hidden,'');

// Exercise revocation of an open native response without waiting 25 real seconds.
const interval=globalThis.setInterval,clear=globalThis.clearInterval;
let tick, released=0, canceled=0;
globalThis.setInterval=fn=>{tick=fn;return 1}; globalThis.clearInterval=()=>{};
try {
  const guarded=guardXtreamResponse(new Response(new ReadableStream({cancel(){canceled++}})),async()=>false,async()=>{released++});
  const read=guarded.body.getReader().read(); const rejected=assert.rejects(read,/access_revoked/); await tick(); await rejected;
  assert.equal(released,1);assert.equal(canceled,1);
} finally {globalThis.setInterval=interval;globalThis.clearInterval=clear;Date.now=now}
// Backpressure without client consumption must not renew a reservation forever.
{
 const originalInterval=globalThis.setInterval,originalClear=globalThis.clearInterval,originalNow=Date.now;
 let clock=1000,tick,renewals=0,releases=0;
 Date.now=()=>clock;globalThis.setInterval=fn=>{tick=fn;return 1};globalThis.clearInterval=()=>{};
 try {
  const response=guardXtreamResponse(new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array([1]))}})),async()=>{renewals++;return true},async()=>{releases++});
  await new Promise(resolve=>setTimeout(resolve,0));clock+=50000;await tick();
  assert.equal(renewals,0);assert.equal(releases,1);
  await assert.rejects(response.body.getReader().read(),/stream_idle/);
 } finally {Date.now=originalNow;globalThis.setInterval=originalInterval;globalThis.clearInterval=originalClear}
}
// Incoming HTTP abort cancels upstream and releases once, even after repeated aborts.
{
 const abort=new AbortController();let releaseCount=0,cancelCount=0;
 const response=guardXtreamResponse(new Response(new ReadableStream({cancel(){cancelCount++}})),async()=>true,async()=>{releaseCount++},undefined,abort.signal);
 const pending=response.body.getReader().read();const rejected=assert.rejects(pending,/client_disconnected/);
 abort.abort();abort.abort();await rejected;await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(releaseCount,1);assert.equal(cancelCount,1);
}
console.log('PASS: Xtream login; two-provider catalogs and stable IDs; movie Range and episodes; HLS heartbeat and private keys; capacity, cancellation, user permissions, suspension, password, expiry, deletion and admin revocation.');
