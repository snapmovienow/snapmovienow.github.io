import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {resellerIntegrity} from '../src/reseller-integrity.mjs';
import {clientHistorySchema} from '../src/client-history.mjs';
import {clientSupportRoute} from '../src/client-support.mjs';

test('line health describes the actual app only, without disclosing logs or other customers',async()=>{
 const date=Date.now(),db=new DatabaseSync(':memory:');
 const sql={exec:(query,...values)=>{if(!values.length&&/;\s*\S/.test(query)){db.exec(query);return {toArray:()=>[]};}const rows=db.prepare(query).all(...values);return {toArray:()=>rows};}};
 const accountId='panel',lineId='line',username='example',user={username,status:'active',id:'id1',resellerBridge:{accountId,lineId},liveCatalogCompatibility:true,liveRefreshAt:date-9000,version:1};
 const map=new Map([['user:'+username,user],['reseller-line:panel:line',{username,revoked:false,version:1}]]);
 const store={sql,get:async k=>map.get(k),put:async(k,v)=>map.set(k,v)};
 const input={accountId,lines:[{lineId,username}]};
 const check=async (b=input)=>(await (await resellerIntegrity(store,b)).json()).lines[0].liveHealth;
 const empty={compatibility:true,requestedAt:date-9000,list:null,play:null,error:null};
 assert.deepEqual(await check(),empty);
 clientHistorySchema(sql);
 const observe=async (overrides={})=>clientSupportRoute(store,'/client-support-observe',{username,uid:'id1',version:1,requestId:crypto.randomUUID(),kind:'catalog',type:'live',access:'xtream',selection:'all',httpStatus:200,itemCount:12,at:date-7000,respondedAt:date-6000,...overrides});
 assert.equal((await observe({serviceCheck:true})).status,200);
 assert.deepEqual(await check(),empty);
 assert.equal((await observe()).status,200);
 assert.equal((await observe({kind:'playback',code:'live_startup_timeout',httpStatus:504,at:date-5200,respondedAt:date-4100})).status,200);
 for(const [id,owner,line,name,at] of [['a',accountId,lineId,username,date-3000],['b','foreign',lineId,username,date-2000],['c',accountId,'other',username,date-1000],['d',accountId,lineId,'other',date-200]]){
  sql.exec("INSERT INTO smn_client_history VALUES(?,?,?,?,'playback',?,?,NULL,NULL,?)",id,owner,line,name,at,at,JSON.stringify({trafficObserved:true,title:'private',type:'live'}));
 }
 assert.deepEqual(await check(),{...empty,list:{at:date-7000,respondedAt:date-6000,http:200,items:12,full:true,xtream:true},error:{at:date-5200,playback:true,code:'live_startup_timeout',http:504},play:{at:date-3000,seenAt:date-3000,traffic:true}});
 assert.equal(await check({...input,accountId:'other'}),undefined);
 assert.equal(await check({...input,lines:input.lines.concat({lineId:'other',username:'foreign'})}),undefined);
 map.get('reseller-line:panel:line').revoked=true;
 assert.deepEqual(await check(),{state:'not_synced'});
 db.close();
});
