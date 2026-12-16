import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({Date,setTimeout,clearTimeout});vm.runInContext(readFileSync(new URL('../profile-sync.js',import.meta.url),'utf8'),ctx);
const base={kind:'favorite',key:'movie:ccf:42',type:'movie',id:'42',server:'ccf'};
let now=Date.now(),local=[{...base,updatedAt:now}],out=[],sent=[],timers=new Set();
const schedule=fn=>{timers.add(fn);return fn},cancel=fn=>timers.delete(fn);
const sync=ctx.SMNProfiles.create({api:async(op,b)=>{if(op==='profile_get')return{records:[{...base,deleted:true,updatedAt:now-1}]};sent.push(b.patches);return{records:b.patches}},local:()=>local,onData:rows=>{out=rows;local=[]},schedule,cancel});
await sync.initial;assert.equal(sent[0][0].deleted,undefined,'initial local data is captured before remote hydration');assert.equal(out[0].updatedAt,now);sync.stop();assert.equal(timers.size,0);
let resolveGet,updates=0;
const closed=ctx.SMNProfiles.create({api:()=>new Promise(r=>resolveGet=r),local:()=>[],onData:()=>updates++,schedule,cancel});await Promise.resolve();const beforeStop=updates;closed.stop();resolveGet({records:[base]});await closed.initial;assert.equal(updates,beforeStop,'a previous account cannot hydrate the next login');
let offline=true,persisted=[];
const saved=ctx.SMNProfiles.create({api:async(op,b)=>{if(offline)throw Error('offline');return{records:b?.patches||[]}},local:()=>[],onPersist:rows=>persisted=rows,onData:()=>{},schedule,cancel});await saved.initial;saved.rememberFavorites([base]);saved.favorites([]);assert.equal(persisted[0].deleted,true,'offline removals persist as tombstones');offline=false;await saved.flush();saved.stop();
let releasePatch,patches=0;
const racing=ctx.SMNProfiles.create({api:async(op,b)=>{if(op==='profile_get')return{records:[]};patches++;if(patches===1)await new Promise(r=>releasePatch=r);return{records:b.patches}},local:()=>[],onData:()=>{},schedule,cancel});await racing.initial;racing.progress({...base,time:10,duration:100});const first=racing.flush();await Promise.resolve();racing.progress({...base,time:20,duration:100});releasePatch();await first;await racing.flush();assert.equal(patches,2,'new progress survives an older in-flight acknowledgement');racing.stop();
let unsupportedRequests=0,legacySaved=[];
const legacy=ctx.SMNProfiles.create({api:async()=>{unsupportedRequests++;throw Error('operation_not_allowed')},local:()=>[base],onData:()=>{},onPersist:rows=>legacySaved=rows,schedule,cancel});await legacy.initial;legacy.progress({...base,time:30,duration:100});await legacy.flush();await legacy.refresh();assert.equal(unsupportedRequests,1,'an older backend is not retried repeatedly');assert.ok(legacySaved.some(p=>p.kind==='progress'&&p.time===30),'local progress remains usable while the backend awaits deployment');legacy.stop();assert.equal(timers.size,0);
for(const initialFailure of [false,true]){
 let finishGet,latest=[],uploaded=[];
 const older={...base,kind:'progress',time:10,duration:100,updatedAt:Date.now()-1000};
 const hydrating=ctx.SMNProfiles.create({api:async(op,b)=>{if(op==='profile_get')return new Promise((resolve,reject)=>finishGet=()=>initialFailure?reject(Error('offline')):resolve({records:[]}));uploaded.push(...b.patches);return{records:b.patches}},local:()=>[older],onData:rows=>latest=rows,schedule,cancel});
 await Promise.resolve();hydrating.progress({...base,time:20,duration:100});finishGet();await hydrating.initial;await hydrating.flush();
 assert.equal(latest.find(p=>p.kind==='progress').time,20,'delayed initial hydration preserves progress recorded while the request was pending');
 assert.equal(uploaded.find(p=>p.kind==='progress').time,20,'initial success or offline retry uploads the latest progress');hydrating.stop();
}
let deleteResponse,deletedRows=[];
const tombstone={...base,deleted:true,updatedAt:Date.now()};
const deleting=ctx.SMNProfiles.create({api:async(op,b)=>op==='profile_get'?new Promise(r=>deleteResponse=r):{records:b.patches},local:()=>[tombstone],onData:rows=>deletedRows=rows,schedule,cancel});
await Promise.resolve();deleteResponse({records:[{...base,updatedAt:tombstone.updatedAt}]});await deleting.initial;
assert.equal(deletedRows[0].deleted,true,'an equal-timestamp remote favorite cannot resurrect a local deletion');deleting.stop();
assert.equal(timers.size,0);
console.log('PASS: local/remote merge ordering, stopped-account isolation, persisted offline removals, concurrent progress acknowledgement, delayed hydration, deletion precedence and older-backend fallback.');

// Closing a page must dispatch the final position before an older POST responds.
{
 const sent=[],replies=[];let latest=[];
 const page=ctx.SMNProfiles.create({api:async(op,body)=>{
  if(op==='profile_get')return {records:[]};
  sent.push(body.patches[0]);
  return new Promise(resolve=>replies.push(()=>resolve({records:body.patches})));
 },local:()=>[],onData:rows=>latest=rows,schedule,cancel,now:()=>100});
 await page.initial;
 page.progress({...base,time:10,duration:200});const old=page.flush();
 page.progress({...base,time:48,duration:200});const final=page.flush({urgent:true});
 assert.deepEqual(sent.map(p=>p.time),[10,48]);assert.ok(sent[1].updatedAt>sent[0].updatedAt);
 replies[1]();replies[0]();await Promise.all([old,final]);
 assert.equal(latest[0].time,48,'older acknowledgement cannot overwrite the final position');page.stop();
}
{
 const events=[];let fail=false;
 const page=ctx.SMNProfiles.create({api:async(op,body)=>{
  events.push(op);if(fail)throw Error('offline');return {records:body?.patches||[]};
 },local:()=>[],onData:()=>{},schedule,cancel});
 await page.initial;page.progress({...base,time:20,duration:200});
 const first=page.refresh(),second=page.refresh();
 assert.equal(first,second,'foreground and manual refresh can share one read');
 assert.equal(await first,true);assert.deepEqual(events,['profile_get','profile_patch','profile_get']);
 fail=true;assert.equal(await page.refresh(),false,'offline refresh cannot report success');page.stop();
}
{
 const live={kind:'preference',key:'lastLive',type:'live',id:'32',server:'ccf',updatedAt:100};
 const title={kind:'preference',key:'lastSeries',type:'series',id:'42',episodeId:'11',server:'ccf',updatedAt:70};
 const progress={...base,kind:'progress',time:44,duration:200,updatedAt:50},sent=[];
 const page=ctx.SMNProfiles.create({api:async(op,body)=>{
  if(op==='profile_get')return {records:[]};
  sent.push(...body.patches);
  if(body.patches.some(p=>p.key==='lastLive'))throw Error('invalid_profile');
  return {records:body.patches};
 },local:()=>[live,title,progress],onData:()=>{},schedule,cancel});
 assert.equal(await page.initial,false);
 assert.deepEqual(sent.map(p=>p.key),['lastLive','movie:ccf:42'],'legacy live refusal cannot block VOD or promote title-only DNS records');
 assert.equal(await page.refresh(),true);page.stop();
}
assert.equal(timers.size,0);
console.log('PASS: last-chance save during an older request, refresh ordering, truthful offline status and title-only references.');
