import assert from 'node:assert/strict';
import test from 'node:test';
import {rememberPlaybackSelection} from '../src/xtream-bridge.mjs';
import {profileRoute} from '../src/profiles.mjs';

test('DNS selections use the right profile and never fabricate playback time', async()=>{
 const tasks=[],ctx={waitUntil:task=>tasks.push(task)},profiles=new Map();
 const env={PLAYBACK_SESSIONS:{idFromName:id=>id,get:id=>({
  fetch:(url,init)=>profileRoute({transaction:fn=>fn({
   get:async()=>profiles.get(id),put:async(_,data)=>profiles.set(id,data)
  })},new Request(url,init))
 })}};
 const user={managed:true,uid:'one'},start=Date.now()-100;
 const select=async(type,n,now,options={},session=user,status=200)=>{
  const req=new Request('https://example.invalid/',options);
  const item={type,server:'ccf',upstreamId:n,parentId:20,password:'secret'};
  rememberPlaybackSelection(ctx,env,session,req,new Response('media',{status}),item,now);
  await Promise.all(tasks.splice(0));
 };
 await select('movie',4,start,{method:'HEAD'});
 await select('movie',4,start,{headers:{range:'bytes=0-1'}});
 await select('movie',4,start,{headers:{range:'bytes=4096-'}});
 await select('live',1,start,{},user,502);
 await select('live',1,start,{},{...user,client:{serviceCheck:true}});
 assert.equal(profiles.size,0);
 await select('live',3,start+10);
 await select('live',2,start);
 await select('movie',4,start+20,{headers:{range:'bytes=0-'}});
 await select('series',5,start+30);
 assert.deepEqual(profiles.get('profile:one').records,[
  {kind:'preference',key:'lastSeries',type:'series',server:'ccf',id:'20',episodeId:'5',updatedAt:start+30},
  {kind:'preference',key:'lastMovie',type:'movie',server:'ccf',id:'4',updatedAt:start+20},
  {kind:'preference',key:'lastLive',type:'live',server:'ccf',id:'3',updatedAt:start+10}
 ]);
 assert.equal(profiles.size,1);
 await select('live',6,start+40,{},{...user,uid:'two'});
 assert.equal(profiles.get('profile:two').records.length,1);
 assert.equal(profiles.get('profile:one').records[2].id,'3');
 env.PLAYBACK_SESSIONS.get=()=>{throw Error('history offline')};
 await select('live',6,start+50);
});
