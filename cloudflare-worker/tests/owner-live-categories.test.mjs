import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createAdultPolicy} from '../src/content-permissions.mjs';
import {handleXtream} from '../src/xtream.mjs';

function fixture() {
  const raw = {
    get_live_categories: [
      {_server: 'ccf', category_id: '77', category_name: 'DEPORTES'},
      {_server: 'ccf', category_id: '83', category_name: 'NOTICIAS'},
      {_server: 'ccf', category_id: '95', category_name: 'ADULTOS'}
    ],
    get_live_streams: [
      {_server: 'ccf', stream_id: 42, name: 'Shared', category_id: '77', category_ids: [77, '83']},
      {_server: 'ccf', stream_id: 43, name: 'Sports', category_id: '77', category_ids: [77]},
      {_server: 'ccf', stream_id: 44, name: 'Restricted', category_id: '83', category_ids: [83, 95]}
    ]
  };
  const catalog = async action => raw[action];
  const records = new Map(), ids = new Map();
  const register = async entries => entries.map(entry => {
    const key = [entry.kind, entry.server, entry.upstreamId].join(':');
    if (!ids.has(key)) {
      const id = 100 + ids.size;
      records.set(String(id), entry);
      ids.set(key, id);
    }
    return ids.get(key);
  });
  const deps = {
    catalog, register, adultPolicy: createAdultPolicy(catalog),
    resolve: async id => records.get(String(id)),
    json: data => Response.json(data)
  };
  async function list(folder, {repair = true, tv = true, adults = false, action = 'get_live_streams'} = {}) {
    const username = repair ? 'repaired' : 'ordinary';
    const user = {id: username, username, permissions: {tv, adults}, liveCatalogCompatibility: repair};
    const params = new URLSearchParams({username, password: 'fixture', action});
    if (folder !== undefined) params.set('category_id', folder);
    const req = new Request('https://example.test/player_api.php', {method: 'POST', body: params});
    const response = await handleXtream(req, {...deps, authenticate: async () => ({username, user})});
    assert.equal(response.status, 200);
    return response.json();
  }
  return {list, raw, deps};
}

test('repaired live lists accept all-folder selectors without broadening unknown filters', async () => {
  const {list} = fixture();
  const all = await list();
  assert.deepEqual(all.map(row => row.name), ['Shared', 'Sports']);
  for (const folder of ['0', '-1', 'all', '  ALL  ']) {
    assert.deepEqual(await list(folder), all, folder);
  }
  assert.deepEqual(await list('999'), []);
  assert.deepEqual(await list('83'), [], 'unmapped provider IDs are not public selectors');
});

test('primary and secondary folders use public IDs and preserve stream IDs and permissions', async () => {
  const {list} = fixture();
  const [sports, news, restricted] = await list(undefined, {action: 'get_live_categories', adults: true});
  const all = await list();
  const primary = await list(sports.category_id);
  const secondary = await list(news.category_id);
  assert.deepEqual(primary.map(row => row.stream_id), all.map(row => row.stream_id));
  assert.ok(primary.every(row => row.category_id === sports.category_id));
  assert.deepEqual(secondary.map(row => row.stream_id), [all[0].stream_id]);
  assert.equal(secondary[0].category_id, news.category_id);
  for (const shared of [all[0], primary[0], secondary[0]]) {
    assert.deepEqual([...shared.category_ids].sort(), [sports.category_id, news.category_id].sort());
  }
  assert.deepEqual(await list(restricted.category_id), []);
  assert.deepEqual(await list('all', {tv: false}), []);
  assert.deepEqual(await list(news.category_id, {tv: false}), []);
  assert.deepEqual((await list('all', {adults: true})).map(row => row.name), ['Shared', 'Sports', 'Restricted']);
});

test('repaired ordinals remain unique after inserting a local channel without renumbering public IDs', async () => {
  const {list, deps} = fixture();
  const before = await list();
  deps.localLive = {
    async list({action, rows}) {
      if (action !== 'get_live_streams') return rows;
      return [{...rows[0], name: 'Local', num: 1, stream_id: 500}, ...rows];
    }
  };
  const after = await list();
  assert.deepEqual(after.map(row => row.num), [1, 2, 3]);
  assert.deepEqual(after.map(row => row.stream_id), [500, ...before.map(row => row.stream_id)]);
});

test('repairs leave the shared catalog and ordinary users untouched', async () => {
  const {raw, list} = fixture();
  const original = structuredClone(raw), ordinary = {repair: false};
  const before = await list(undefined, ordinary);
  assert.deepEqual(before[0].category_ids, [77, '83']);
  await list('all');
  const [sports, news] = await list(undefined, {action: 'get_live_categories'});
  await list(news.category_id);
  assert.deepEqual(await list(undefined, ordinary), before);
  assert.deepEqual(await list(sports.category_id, ordinary), before);
  for (const folder of ['0', '-1', 'all', news.category_id]) {
    assert.deepEqual(await list(folder, ordinary), []);
  }
  assert.deepEqual(raw, original);
});

test('FTG keeps its previous table when the full upstream list is empty', async () => {
  for (const action of ['get_live_categories','get_live_streams']) {
    const {deps,raw} = fixture();
    raw[action] = [];
    async function call(repair, tv, filter = '') {
      const user = {username:'tester',permissions:{tv,adults:true},liveCatalogCompatibility:repair};
      const req = new Request('https://example.test/player_api.php?username=tester&password=fixture&action='+action+filter);
      return handleXtream(req,{...deps, json:(body,status)=>Response.json(body,{status}),authenticate:async()=>({username:'tester',user})});
    }
    assert.equal((await call(true,true)).status,503);
    if (action==='get_live_streams') {
      assert.equal((await call(true,true,'&category_id=0')).status,503);
      assert.equal((await call(true,true,'&category_id=9999')).status,200);
    }
    for(const [repair,tv] of [[true,false],[false,true]]){
      const r=await call(repair,tv);
      assert.equal(r.status,200);
      assert.deepEqual(await r.json(),[]);
    }
  }
});
