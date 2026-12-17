import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {handleXtream} from '../src/xtream.mjs';
import {snapPromoRoute, snapPromoWeb} from '../src/promo-channel.mjs';

const fixture = name => readFileSync(new URL('../../media/referidos/v1/'+name,import.meta.url));
const channel = {server:'snap-promo',upstreamId:'1',kind:'live',ext:'m3u8'};
const request = (path, extra={}) => new Request(new URL(path,'https://example.test'),extra);
const deps = {
  authenticate: () => ({user:{permissions:{tv:true}},session:{exp:Date.now()+60000}}),
  resolve: id => String(id)==='17' ? channel : {kind:'live',server:'other',upstreamId:'22'},
  play: () => new Response('normal'),
  json: (body,status=200) => Response.json(body,{status})
};
const live = '/live/test/demo/17.';
test('TV permission, local fallback, guide and separate account authentication', async () => {
  const denied = {...deps,authenticate:()=>({user:{permissions:{tv:false}}})};
  assert.equal((await handleXtream(request(live+'ts'),denied)).status,403);
  assert.equal((await handleXtream(request(live+'m3u8'),{...deps,authenticate:()=>new Response(null,{status:401})})).status,401);
  assert.equal(await (await handleXtream(request('/live/test/demo/22.ts'),deps)).text(),'normal');
  assert.equal(await (await handleXtream(request('/live/test/demo/22.ts'),{...deps,
    localLive:{matches:row=>row.server==='other',play:()=>new Response('local')}})).text(),'local');
  const guide = await handleXtream(request('/player_api.php?username=test&password=demo&action=get_short_epg&stream_id=17'),deps);
  assert.deepEqual(await guide.json(),{epg_listings:[]});
});
test('Poster and video load from verified embedded assets with no network',async t=>{
  const mock = t.mock.method(globalThis,'fetch',async()=>{throw new Error('network offline')});
  const icon = request('/promo/referidos-v1/regalo.jpg');
  const output = await snapPromoRoute(icon);
  assert.equal(output.status,200);
  assert.equal(output.headers.get('Content-Type'),'image/jpeg');
  assert.deepEqual(Buffer.from(await output.arrayBuffer()),fixture('regalo.jpg'));
  const loop = await handleXtream(request(live+'ts'),deps);
  assert.equal(loop.status,200);
  const reader=loop.body.getReader();
  assert.deepEqual(Buffer.from((await reader.read()).value),fixture('promo8.ts'));
  await reader.cancel();
  assert.equal(mock.mock.callCount(),0);
});
test('HLS manifest, authenticated MPEG-TS segments and continuous TS use one local channel',async t=>{
  t.mock.method(globalThis,'fetch',async()=>{throw new Error('network offline')});
  const path=live+'m3u8';
  const result=await handleXtream(request(path),deps);
  assert.equal(result.status,200);
  const playlist=await result.text();
  assert.ok(playlist.startsWith('#EXTM3U'));
  assert.doesNotMatch(playlist,/demo|example\.test|EXT-X-ENDLIST/);
  const links=playlist.split('\n').filter(s=>s.startsWith('17.ts?'));
  assert.equal(links.length,5);
  for (const file of links) {
    const response=await handleXtream(new Request(new URL(file,request(path).url)),deps);
    assert.equal(response.headers.get('Content-Type'),'video/mp2t');
    const data=new Uint8Array(await response.arrayBuffer());
    assert.equal(data.byteLength,fixture('promo8.ts').length);
    assert.equal(data[0],0x47);
  }
  assert.equal((await handleXtream(request(live+'ts?promo_seq=123'),deps)).status,404);
  assert.equal((await handleXtream(request(live+'ts',{method:'HEAD'}),deps)).body,null);
  const loop=await handleXtream(request(live+'ts'),deps);
  const reader=loop.body.getReader();
  assert.deepEqual(Buffer.from((await reader.read()).value),fixture('promo8.ts'));
  await reader.cancel();
});
test('Web channel authorizes only its own ticket type and a valid live session',async t=>{
  t.mock.method(globalThis,'fetch',async()=>{throw new Error('network offline')});
  const session={sid:'test',exp:Date.now()+60000};
  let claim;
  const selection=await snapPromoWeb({},session,'https://example.test',async (env,data)=>{claim=data;return 'public-test';});
  const manifest=request((await selection.json()).url);
  const ok=async()=>new Response(null);
  assert.equal((await snapPromoRoute(manifest,{},async()=>null,ok)).status,401);
  assert.equal((await snapPromoRoute(manifest,{},async()=>claim,async()=>new Response(null,{status:401}))).status,401);
  const decode=async(env,ticket)=>ticket==='public-test'?claim:null;
  const playlist=await (await snapPromoRoute(manifest,{},decode,ok)).text();
  const segment=playlist.split('\n').find(line=>line.startsWith('canal.ts?'));
  assert.ok(segment);
  const response=await snapPromoRoute(new Request(new URL(segment,manifest.url)),{},decode,ok);
  assert.equal(response.status,200);
  assert.equal((await response.arrayBuffer()).byteLength,fixture('promo8.ts').length);
});
