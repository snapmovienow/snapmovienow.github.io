import assert from 'node:assert/strict';
import {test} from 'node:test';
import {handleXtream, snapWebCountryCatalog} from '../src/xtream.mjs';

const pairs = [
  ['COLOMBIA', 'COLOMBIA (LOCAL)'],
  ['CHILE', 'CHILE [GEO BLOQUEO]'],
  ['ECUADOR', 'ECUADOR-LOCAL'],
  ['MÉXICO', 'MEXICO-LOCAL']
];

function catalog() {
  const names = [...pairs.flat(), 'CANALES-DEPORTES', 'LOCAL KANSAS', 'PERU'];
  const categories = names.map((name, index) => ({
    category_name: name, category_id: String(index + 1), _server: 'one'
  }));
  const channels = categories.map((folder, index) => ({
    name: 'Misma señal', category_id: folder.category_id, stream_id: index + 1,
    _server: 'one', epg_channel_id: 'guide-' + index, geo: index === 3
  }));
  const entries = new Map(), records = new Map();
  const register = async rows => rows.map(row => {
    const key = JSON.stringify([row.kind, row.server, String(row.upstreamId)]);
    if (!entries.has(key)) {
      const id = entries.size + 100;
      entries.set(key, id);
      records.set(String(id), row);
    }
    return entries.get(key);
  });
  const deps = {
    register, resolve: async id => records.get(String(id)),
    authenticate: async () => ({username: 'fixture', user: {id: 'fixture', permissions: {tv: true, adults: true}}}),
    catalog: async action => action === 'get_live_categories' ? categories : channels,
    json: data => Response.json(data)
  };
  return {deps, categories, channels, records};
}

async function list(deps, action, folder) {
  const fields = new URLSearchParams({username: 'fixture', password: 'fixture', action});
  if (folder) fields.set('category_id', folder);
  const response = await handleXtream(new Request('https://example.test/player_api.php', {method: 'POST', body: fields}), deps);
  assert.equal(response.status, 200);
  return response.json();
}

test('all four country folders keep the original stream IDs and both old folder IDs work', async () => {
  const {deps, categories, channels, records} = catalog();
  const folders = await list(deps, 'get_live_categories');
  assert.deepEqual(folders.map(row => row.category_name), ['COLOMBIA', 'CHILE', 'ECUADOR', 'MEXICO', 'DEPORTES', 'LOCAL KANSAS', 'PERU']);
  const all = await list(deps, 'get_live_streams');
  assert.equal(all.length, channels.length);
  for (const row of all) {
    const record = records.get(String(row.stream_id));
    const channel = channels.find(source => String(source.stream_id) === record.upstreamId);
    assert.equal(row.name, channel.name);
    assert.equal(row.epg_channel_id, channel.epg_channel_id);
    assert.equal(row.geo, channel.geo);
    assert.equal(row.smn_profile.server, channel._server);
    assert(new URL(row.direct_source).pathname.endsWith('/' + row.stream_id + '.m3u8'));
  }
  for (let pair = 0; pair < pairs.length; pair++) {
    const [base, alias] = await deps.register(categories.slice(2 * pair, 2 * pair + 2).map(row => ({
      kind: 'live_category', server: row._server, upstreamId: row.category_id
    })));
    const projected = all.filter(row => row.category_id === String(base));
    assert.equal(projected.length, 2);
    for (const id of [base, alias]) {
      const filtered = await list(deps, 'get_live_streams', String(id));
      assert.deepEqual(filtered.map(row => row.stream_id), projected.map(row => row.stream_id));
      assert(filtered.every(row => row.category_id === String(base)));
    }
  }
});

test('web country keys can cross sources without changing the channel source or an unrelated folder', async () => {
  const folders = [
    {_server: 'one', category_id: '8', category_name: 'CHILE'},
    {_server: 'two', category_id: '3', category_name: 'CHILE [GEO BLOQUEO]'},
    {_server: 'one', category_id: '3', category_name: 'PERU'}
  ];
  const channels = [{_server: 'two', category_id: '3', stream_id: 1}, {_server: 'one', category_id: '3', stream_id: 1}];
  const current = await snapWebCountryCatalog('live', channels, async () => folders);
  assert.deepEqual(current, [{_server:'two', category_id:'8', _category_server:'one', stream_id:1}, channels[1]]);
  assert.deepEqual(await snapWebCountryCatalog('live_categories', folders), [folders[0], folders[2]]);
  assert.deepEqual(await snapWebCountryCatalog('vod_categories', [{category_name:'CANALES-DEPORTES'}]), [{category_name:'DEPORTES'}]);
});
