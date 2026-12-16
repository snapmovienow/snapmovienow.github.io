// Run with node tests/dns-resume-runtime.mjs [compiled-index.js].
// Synthetic media and identities only. No request leaves this local runtime.
import {build} from 'esbuild';
import {workerBundleOptions,bundledWorkerModules,releaseWorkerModules} from '../cloudflare-worker/tests/workerd-bundle.mjs';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import assert from 'node:assert/strict';
const origin='https://example.test', source='https://source.example.test';
const outboundService=async request=>{
 const url=new URL(request.url);
 assert.equal(url.origin,source);
 const a=url.searchParams.get('action');
 if(url.pathname.startsWith('/movie/')) return new Response('data',{headers:{'content-type':'video/mp4','accept-ranges':'bytes','content-length':'4'}});
 if(!a)return Response.json({user_info:{auth:1,status:'Active',max_connections:'3',active_cons:'0'}});
 if(a==='get_vod_categories')return Response.json([{category_id:'7',category_name:'Classics',parent_id:0}]);
 if(a==='get_vod_streams')return Response.json([1,2].map(i=>({stream_id:i,name:'Movie '+i,category_id:'7',container_extension:'mp4',stream_icon:''})));
 throw Error('Unexpected synthetic provider action: '+a);
};
const modules=process.argv[2] ? releaseWorkerModules(process.argv[2]) :
  bundledWorkerModules(await build({entryPoints:['cloudflare-worker/src/index.js'],...workerBundleOptions}));
const opts={modules,compatibilityDate:'2026-10-03',compatibilityFlags:['enable_request_signal'],durableObjects:{PLAYBACK_SESSIONS:{className:'PlaybackSession',useSQLite:true},BACKUP_RECOVERY:{className:'BackupRecovery',useSQLite:true},OPERATION_ALERTS:{className:'OperationsMonitor',useSQLite:true}},bindings:{ENVIRONMENT:'production',TICKET_SECRET:'local-runtime-secret-never-deployed-123456',ADMIN_SETUP_SECRET:'local-runtime-setup-secret-never-deployed-123456'},durableObjectsPersist:false,outboundService};
const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(opts):opts);
try {
 await mf.ready;
 const req=async (url,init={})=>{const r=await mf.dispatchFetch(url,init);if(r.status!==200){let t=await r.text();throw Error('response '+r.status+' '+t.slice(0,95))}return r};
 const admin=async(action,body={})=>await (await req(origin+'/admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,...body})})).json();
 const manager={username:'owner',password:'admin-password-test'};
 await admin('setup',{...manager,setupSecret:opts.bindings.ADMIN_SETUP_SECRET});
 const {access_token}=await admin('login',manager);
 await admin('provider-save',{access_token,mode:'single',url:source,username:'upstream',password:'provider-password-local'});
 const accounts=['alice','bob'].map(username=>({username,password:'fiction-local-'+username}));
 for(const item of accounts)await admin('save',{access_token,create:true,...item,status:'active',expiresAt:Date.now()+86400000});
 const headers=device=>({'User-Agent':'Test-player-'+device,'CF-Connecting-IP':'198.51.100.'+device});
 const api=async (idx,device,action='get_vod_streams',other={})=>await (await req(origin+'/player_api.php',{method:'POST',headers:{...headers(device),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...accounts[idx],action,...other}).toString()})).json();
 const first=await api(0,1);
 assert.deepEqual(first.map(x=>x.name),['Movie 1','Movie 2']);
 const played=await req(first[1].direct_source,{headers:headers(1)});
 assert.equal(await played.text(),'data');await played.waitUntil?.();
 const refreshed=await api(0,2);
 assert.deepEqual(refreshed.map(x=>x.name),['RETOMAR · Movie 2','Movie 1']);
 assert.equal(refreshed[0].stream_id,first[1].stream_id);
 assert.deepEqual((await api(1,2)).map(x=>x.name),['Movie 1','Movie 2']);
 console.log('PASS: workerd and SQLite, a DNS GET on device 1, POST refresh on device 2 and independent second subscriber.');
 await api(0,1,'set_watch_progress',{stream_id:first[1].stream_id,position_seconds:'377',duration_seconds:'4900'});
 assert.equal((await api(0,2))[0].name,'RETOMAR 06:17 · Movie 2');
 console.log('PASS: position 377s received by second device.');
 await api(0,2,'set_watch_progress',{stream_id:first[1].stream_id,completed:'true'});
 assert.deepEqual(await api(0,1),first);
 console.log('PASS: completion on device 2 removes the marker on device 1, preserving catalog order.');
} finally {await mf.dispose()}
