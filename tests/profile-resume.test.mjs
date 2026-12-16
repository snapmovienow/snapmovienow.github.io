// Two isolated web app instances share only the in-memory account service.
// Exercise real login, catalog, detail, player events, synchronization and logout.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=name=>readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8');
const app=['session-client','profile-sync','catalog-loader','playback-lifecycle','app'].map(source).join('\n');
const profiles=new Map(),requests=[];
let failGet=false;
function element(){
 const classes=new Set(),events=new Map();
 return {
  classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle(){}},
  currentSrc:'',currentTime:0,duration:3600,ended:false,value:'',dataset:{},style:{},disabled:false,isConnected:true,
  textContent:'',children:[],set innerHTML(_){this.children=[]},
  appendChild(x){this.children.push(x)},append(...items){this.children.push(...items)},add(x){this.children.push(x)},
  replaceChildren(...items){for(const old of this.children)old.isConnected=false;this.children=items},
  addEventListener(name,fn){if(!events.has(name))events.set(name,[]);events.get(name).push(fn)},
  async emit(name){for(const fn of events.get(name)||[])await fn({currentTarget:this})},
  click(){return this.emit('click')},scrollIntoView(){},
  querySelectorAll(selector){return this.children.filter(el=>selector==='button.episode'&&el.className==='episode')}
 };
}
const text=node=>node.textContent+node.children.map(text).join(' ');
async function device(username){
 const data=new Map(),nodes=new Map(),starts=[],window=element();
 const get=id=>{if(!nodes.has(id))nodes.set(id,Object.assign(element(),{id}));return nodes.get(id)};
 const document={...element(),getElementById:get,createElement:element,body:element()};
 const ctx=vm.createContext({
  document,window,crypto,performance,Date,AbortController,AbortSignal,setTimeout,clearTimeout,setInterval(){},Option:class{},location:{pathname:'/'},
  localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},
  createSessionExpiry:()=>({start(){},cancel(){},check(){}}),
  SMNPlaybackTracks:{create:()=>({reset(){},sync(){}})},
  SMNPlaybackTransport:{create:({onPlayer})=>({
   stop(){get('player').currentSrc='';get('gnulaPlayer').currentSrc=''},
   async start({resumeAt,type,attempt}){
    const video=get(type==='live'?'gnulaPlayer':'player');
    onPlayer(video,attempt);video.currentSrc='fixture';video.currentTime=resumeAt;video.ended=false;
    starts.push({type,resumeAt,episodeId:attempt.selection.episodeId});await video.emit('playing');
   }
  })},
  SMNConfig:{cookieMode:true},
  SMNConnection:{message:(_e,m)=>m,requestJSON:async(_url,options)=>{
   const body=JSON.parse(options.body),{op}=body;
   requests.push({op,username,body,keepalive:options.keepalive});
   assert.equal(body.username,username);assert.equal(options.credentials,'include');
   if(op==='auth')return {user_info:{auth:1,username},permissions:{movies:true,series:true,tv:true,adults:false},server_time:Date.now(),session_expires_at:Date.now()+3600000};
   if(!profiles.has(username))profiles.set(username,new Map());
   const profile=profiles.get(username);
   if(op==='profile_get'&&failGet)throw Error('offline');
   if(op==='profile_patch'){
    for(const p of body.patches){
     const key=p.kind+':'+p.key,old=profile.get(key);
     if(!old||p.updatedAt>old.updatedAt||p.updatedAt===old.updatedAt&&p.deleted)profile.set(key,p);
    }
   }
   const records=[...profile.values()];
   return ({
    profile_get:{records},profile_patch:{records},live:[{stream_id:9,_server:'ccf',name:'Canal de prueba'}],
    live_categories:[],vod:[{stream_id:'10',name:'Película de prueba'}],series:[{series_id:'20',name:'Serie de prueba'}],gnula_catalog:[],
    series_info:{episodes:{1:[{id:21,title:'Primero'},{id:22,title:'Segundo'}]}},vod_info:{info:{}},
    stream_token:{lease_id:'fake',url:'fixture'},live_epg:[]
   })[op]||{ok:true};
  }},
  fetch:async(_url,options)=>{requests.push({op:JSON.parse(options.body).op,username});return Response.json({ok:true})}
 });
 const run=script=>vm.runInContext(script,ctx);
 run(app);
 get('user').value=username;get('pass').value='fixture';
 await run('doLogin()');assert.equal(run('authenticated'),true);
 await run('profileSync.initial');assert.deepEqual(starts,[],'login never autoplays');
 return {
  run,get,starts,window,document,
  history:()=>text(get('continueRow')),
  async wait(count){
   for(let i=0;i<10&&starts.length<count;i++)await new Promise(resolve=>setImmediate(resolve));
   assert.equal(starts.length,count);return starts.at(-1);
  },
  async refresh(ok=true){
   await get('refreshProfile').click();assert.equal(get('refreshProfile').disabled,false);
   assert.match(get('profileStatus').textContent,ok?/Historial actualizado/:/No se pudo sincronizar/);
  },
  async checkpoint(time,event='pause'){
   const player=run('player');player.currentTime=time;player.ended=event==='ended';
   await player.emit(event);await run('profileSync.flush()');
  }
 };
}
const a=await device('account-one');
assert.equal(a.get('continueSection').hidden,true);
await a.get('movieRow').children[0].click();await a.get('playBtn').click();await a.wait(1);
await a.checkpoint(93);
const b=await device('account-one');
assert.match(b.history(),/1:33/);
await b.get('continueRow').children[0].click();
assert.deepEqual(await b.wait(1),{type:'movie',resumeAt:93,episodeId:undefined});
await b.checkpoint(145);await b.get('detailClose').click();
// A stale, paused device closing detail must not reclaim the position.
await a.get('detailClose').click();await a.refresh();
assert.match(a.history(),/2:25/);
await a.get('seriesRow').children[0].click();await a.get('detailEpisodes').children.at(-1).click();
await a.wait(2);await a.checkpoint(207);await a.get('detailClose').click();
await b.refresh();await b.get('continueRow').children[0].click();
assert.deepEqual(await b.wait(2),{type:'series',resumeAt:207,episodeId:'22'});
await b.checkpoint(3600,'ended');await b.get('detailClose').click();
const completed=profiles.get('account-one').get('progress:series:ccf:20');
assert.equal(completed.completed,true);assert.equal(completed.deleted,true);assert.equal(completed.episodeId,'22');
const profile=profiles.get('account-one');
profile.set('preference:lastSeries',{kind:'preference',key:'lastSeries',type:'series',id:'20',server:'ccf',episodeId:'22',updatedAt:completed.updatedAt-1});
profile.set('preference:lastMovie',{kind:'preference',key:'lastMovie',type:'movie',id:'10',server:'ccf',updatedAt:Date.now()});
await a.refresh();assert.doesNotMatch(a.history(),/Serie de prueba/);
assert.match(a.history(),/2:25/,'title-only reference cannot erase movie position');
assert.doesNotMatch(a.history(),/Reciente/);
await a.get('liveGrid').children.at(-1).onclick();await a.wait(3);
await a.checkpoint(53,'timeupdate');await a.get('detailClose').click();
await b.refresh();
const channel=profiles.get('account-one').get('preference:lastLive');
assert.deepEqual(Object.keys(channel).sort(),['id','key','kind','server','type','updatedAt']);
assert.equal(channel.id,'9');assert.equal(channel.type,'live');
assert.match(b.history(),/Volver al canal en vivo/);
await b.get('continueRow').children[0].click();
assert.deepEqual(await b.wait(3),{type:'live',resumeAt:0,episodeId:undefined});
await b.get('detailClose').click();
failGet=true;await a.refresh(false);failGet=false;
assert.match(a.history(),/Canal de prueba/);
const other=await device('account-two');await other.refresh();
assert.equal(other.get('continueSection').hidden,true);
const otherProfile=profiles.get('account-two');
otherProfile.set('preference:lastMovie',{kind:'preference',key:'lastMovie',type:'movie',id:'10',server:'ccf',updatedAt:Date.now()-3000});
otherProfile.set('preference:lastSeries',{kind:'preference',key:'lastSeries',type:'series',id:'20',server:'ccf',episodeId:'21',updatedAt:Date.now()-2000});
otherProfile.set('preference:lastLive',{kind:'preference',key:'lastLive',type:'live',id:'missing',server:'ccf',updatedAt:Date.now()});
await other.refresh();assert.equal(other.get('continueRow').children.length,2,'missing or forbidden channels are omitted');
assert.equal((other.history().match(/Reciente/g)||[]).length,2);
assert.doesNotMatch(other.history(),/NaN|Continuar ·/);
other.run('profileStorage.setItem(userStorageKey("progress")+"_series_ccf_21", "999")');
await other.get('continueRow').children[0].click();
assert.deepEqual(await other.wait(1),{type:'series',episodeId:'21',resumeAt:0});
await other.get('detailClose').click();
await other.get('continueRow').children[1].click();
assert.deepEqual(await other.wait(2),{type:'movie',episodeId:undefined,resumeAt:0});
assert.ok(!requests.some(req=>req.op==='profile_patch'&&req.username==='account-two'),'opening a recent item is not a measured checkpoint');
await a.get('movieRow').children[0].click();await a.get('playBtn').click();await a.wait(4);
a.run('player.currentTime=249');a.document.hidden=true;await a.document.emit('visibilitychange');
await a.run('profileSync.flush()');assert.equal(profiles.get('account-one').get('progress:movie:ccf:10').time,249);
a.run('player.currentTime=251');await a.run('logout()');
const movie=profiles.get('account-one').get('progress:movie:ccf:10');
assert.equal(movie.time,251,'logout captures final position before revocation');
assert.ok(requests.findIndex(r=>r.op==='logout')>requests.findIndex(r=>r.op==='profile_patch'&&r.body.patches.some(p=>p.time===251)));
for(const req of requests.filter(r=>r.op==='profile_patch'||r.op==='profile_get')){
 assert.equal(req.body.username,req.username);assert.equal(req.keepalive,req.op==='profile_patch');
}
b.run('profileSync.stop()');other.run('profileSync.stop()');
console.log('PASS: two isolated web instances, separate account, movie and episode resume, live channel, manual refresh, offline response, completion, paused client, background and logout checkpoints.');
