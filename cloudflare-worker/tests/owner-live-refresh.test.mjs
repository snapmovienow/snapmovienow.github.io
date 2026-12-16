import test from 'node:test';
import assert from 'node:assert/strict';
import {createProviderCatalog} from '../src/provider-catalog.mjs';
import {CATALOG_LIST_FRESH_MS} from '../src/catalog-cache.mjs';

// Each lookup runs in a new request with the same server configuration and
// Worker binding. The fake clock advances only between completed requests.
function fixture(t,action,servers=['one']) {
  let now=Date.now(), reads=0, writes=0;
  const state={mode:'full',revision:1};
  const env={PLAYBACK_SESSIONS:{},TICKET_SECRET:'synthetic-refresh'};
  const accounts=servers.flatMap(server=>[0,1].map(index=>({
    server,origin:'https://fixture.invalid',username:server+index,password:'synthetic-only'
  })));
  t.mock.method(Date,'now',()=>now);
  t.mock.method(globalThis,'fetch',async url=>{
    const user=new URL(url).searchParams.get('username');
    reads++;
    if(state.mode==='empty'||(state.mode==='mixed'&&user.endsWith('0')))return Response.json([]);
    if(state.mode==='failed'||state.mode==='mixed'||(state.mode==='partial'&&user.startsWith('two')))
      return new Response(null,{status:503});
    const id=user.startsWith('two')?'2':'1';
    const name='revision '+state.revision;
    return Response.json([action==='get_live_categories'
      ? {category_id:id,category_name:name}
      : {category_id:id,stream_id:Number(id),name}]);
  });
  const pending=[];
  const deps={
    directory:async()=>Response.json(servers.map(source=>({source,encrypted:'fixture'}))),
    catalogCredentials:async()=>accounts,
    registry:async(_env,path)=>{
      if(path==='/xtream-cache-put')writes++;
      return new Response(null,{status:path==='/xtream-cache-get'?404:200});
    }
  };
  const load=async(options={})=>{
    const catalog=createProviderCatalog(deps,env,{waitUntil:p=>pending.push(p)},{timeoutMs:2000,hedgeMs:10});
    try { return await catalog(action,undefined,{},options); }
    finally { while(pending.length)await Promise.all(pending.splice(0)); }
  };
  return {
    state,load,advance:ms=>(now+=ms),reads:()=>reads,writes:()=>writes,
    cached:()=>load({cachedOnly:true,withMetadata:true})
  };
}

for(const action of ['get_live_categories','get_live_streams']) {
  test(action+' refreshes a recent snapshot once per requested repair',async t=>{
    const f=fixture(t,action);
    const initial=await f.load();
    const refreshAfter=f.advance(100);
    f.advance(100);
    f.state.revision++;
    const updated=await f.load({refreshAfter});
    assert.notDeepEqual(updated,initial);
    assert.ok((await f.cached()).savedAt>refreshAfter);
    const reads=f.reads();
    f.state.revision++;
    assert.deepEqual(await f.load({refreshAfter}),updated);
    assert.equal(f.reads(),reads,'already refreshed lists should avoid another provider read');
    const next=f.advance(100);
    f.advance(100);
    assert.notDeepEqual(await f.load({refreshAfter:next}),updated);
  });

  test(action+' a strict check requires a new complete, nonempty provider response',async t=>{
    const f=fixture(t,action,['one','two']);
    const options={fresh:true,requireComplete:true};
    assert.equal((await f.load()).length,2);
    const original=await f.cached();
    const writes=f.writes();
    for(const mode of ['failed','mixed','empty','partial']) {
      f.advance(100);
      f.state.mode=mode;
      f.state.revision++;
      await assert.rejects(f.load(options),Error,'strict refresh must reject '+mode+' replies');
      assert.deepEqual(await f.cached(),original,'failed verification must preserve the last good snapshot');
      assert.equal(f.writes(),writes);
    }
    f.state.mode='full';
    const next=await f.load(options);
    assert.equal(next.length,2);
    assert.notDeepEqual(next,original.data);
  });

  test(action+' an empty or inconclusive background refresh retains the original list and age',async t=>{
    const f=fixture(t,action);
    const initial=await f.load();
    const original=await f.cached();
    const writes=f.writes();
    f.advance(CATALOG_LIST_FRESH_MS+1);
    for(const mode of ['mixed','empty']) {
      f.state.mode=mode;
      const before=f.reads();
      assert.deepEqual(await f.load(),initial);
      assert.ok(f.reads()>before,'the background job must actually run');
      assert.deepEqual(await f.cached(),original);
      assert.equal(f.writes(),writes);
    }
  });
}
