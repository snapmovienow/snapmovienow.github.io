import assert from 'node:assert/strict';
import test from 'node:test';
import {handleXtream} from '../src/xtream.mjs';

const first={kind:'preference',key:'lastSeries',type:'series',server:'ccf',id:'40',episodeId:'50',updatedAt:100};
const clock={...first,kind:'progress',key:'series:ccf:40',time:377,duration:1000,updatedAt:200};
const catalog=Object.freeze([Object.freeze({_server:'ccf',series_id:40,name:'A',category_id:'2'})]);
const episodes={1:[{id:50,episode_num:1,title:'One'},{id:51,episode_num:2,title:'Two'}]};
const call=async (action,rows,overrides={})=>{
 const {auth,...extra}=overrides;
 const response=await handleXtream(new Request('https://example.test/player_api.php?username=one&password=test&action='+action+'&series_id=8'),{
  authenticate:()=>({username:'one',session:{managed:true,uid:'account1'},user:{permissions:{series:true}},...auth}),
  profile:async session=>{assert.equal(session.uid,'account1');return Response.json({records:rows});},
  resolve:()=>({kind:'series_list',upstreamId:'40',server:'ccf'}),
  catalog:action=>action==='get_series_info'?{info:{name:'A'},episodes}:catalog,
  register:entries=>entries.map((_,i)=>8+i),
  json:(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}}),
  ...extra
 });
 assert.equal(response.status,200);
 return response.json();
};

test('A selection is distinct from progress, completions and the next episode',async()=>{
 const list=rows=>call('get_series',rows).then(data=>data[0].name);
 assert.equal(await list([first]),'RETOMAR · A');
 assert.equal(await list([first,clock]),'RETOMAR 06:17 · A');
 assert.equal(await list([first,{...clock,time:93784,duration:100000}]),'RETOMAR 26:03:04 · A');
 assert.equal(await list([first,{...clock,deleted:true,completed:true}]),'A');
 assert.equal(await list([first,{kind:'progress',key:clock.key,updatedAt:201,deleted:true}]),'A');
 const switched=[{...first,episodeId:'51',updatedAt:201},clock];
 assert.equal(await list(switched),'RETOMAR · A');
 const data=await call('get_series_info',switched);
 assert.deepEqual(data.episodes['1'].map(x=>[x.title,x.episode_num]),[['One',1],['RETOMAR · Two',2]]);
 assert.equal(episodes[1][1].title,'Two');
 assert.equal(await list([]),'A');
});

test('History failures, timeouts, probes and disabled permissions leave visible lists intact',async()=>{
 const untouched=async opts=>assert.equal((await call('get_series',[first],opts))[0].name,'A');
 await untouched({profile:()=>{throw Error('offline')}});
 await untouched({profile:()=>new Promise(()=>{})});
 await untouched({profile:()=>Response.json({error:true},{status:503})});
 let reads=0;
 const profile=async()=>{reads++;return Response.json({records:[first]});};
 await untouched({profile,auth:{serviceCheck:true}});
 await untouched({profile,auth:{session:{managed:false}}});
 assert.deepEqual(await call('get_series',[],{profile,auth:{user:{permissions:{series:false}}}}),[]);
 assert.equal(reads,0);
 assert.equal(catalog[0].name,'A');
});

test('Local adapters keep original episode IDs, season order and visibility',async()=>{
 const localSeries={matches:()=>true,details:()=>Response.json({seasons:[{season_number:2,name:'T2'}],
   episodes:{2:[{id:'87',episode_num:4,title:'Four',smn_profile:{type:'series',server:'other',id:'40',episodeId:'50'}}]}})};
 const other=await call('get_series_info',[first],{localSeries});
 assert.equal(other.episodes['2'][0].title,'Four');
 const current=await call('get_series_info',[{...first,server:'other'}],{localSeries});
 assert.equal(current.seasons[0].name,'RETOMAR · T2');
 assert.equal(current.episodes['2'][0].title,'RETOMAR · Four');
 assert.equal(current.episodes['2'][0].id,'87');
});
