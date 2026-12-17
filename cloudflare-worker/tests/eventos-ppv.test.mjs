import assert from 'node:assert/strict';
import test from 'node:test';
import {handleXtream, snapWebCountryCatalog, snapLegacyCountryText} from '../src/xtream.mjs';

const categories = [
  {_server:'a', category_id:10, category_name:'EVENTOS PPV'},
  {_server:'a', category_id:20, category_name:'OTROS'},
  {_server:'b', category_id:10, category_name:'DEPORTES PPV'}
];
const fixture = (name, id, category_id = 10, _server = 'a') =>
  Object.freeze({name, stream_id:id, category_id, _server});
const rows = Object.freeze([
  fixture('PPV 1 - Promocional', 31), fixture('PPV 2 - Promociones', 32),
  fixture('PPV 3 - Promoción', 33), fixture('PPV 4 - (e) (720)', 34),
  fixture('PPV 5 - (e) (1080)', 35), fixture('PPV 6 - (e) (720)', 36),
  fixture('PPV 1 - Otro evento', 37), fixture('PPV 10 - Promocional', 38),
  fixture('PPV 2 - Promoción', 39, 20), fixture('PPV 1 - Promocional', 40, 10, 'b')
]);
const visible = rows.slice(3);
test('Native and legacy catalogs retain order, source identity and all unrelated entries', async () => {
  const web = await snapWebCountryCatalog('live', rows, () => categories);
  assert.equal(web[0].name, 'PROMO');
  assert.equal(web[0]._category_server, 'a');
  assert.deepEqual(web.slice(1), visible);
  const raw = rows.filter(row => row._server === 'a').map(({_server, ...rest}) => rest);
  const cats = categories.filter(row => row._server === 'a').map(({_server, ...rest}) => rest);
  assert.deepEqual(JSON.parse(await snapLegacyCountryText('live', JSON.stringify(raw), () => cats)).slice(1), raw.slice(3));
  assert.deepEqual(await snapWebCountryCatalog('vod', rows, () => categories), rows);
  assert.deepEqual(await snapWebCountryCatalog('live', rows, () => categories.slice(1)), rows);
});

for (const compatibility of [false, true]) {
  test('Xtream all, visible folder, and RETOMAR with compatibility ' + compatibility, async () => {
    const registry = new Map(), byId = new Map();
    const dependencies = {
      authenticate: () => ({username:'viewer', user:{id:'test',permissions:{tv:true}, liveCatalogCompatibility:compatibility}, session:{managed:true,uid:'test'}}),
      profile: () => Response.json({records:[{kind:'preference',key:'lastLive',type:'live',server:'a',id:'31',updatedAt:1}]}),
      catalog: action => action === 'get_live_categories' ? categories : rows,
      register: entries => entries.map(entry => {
        const key = [entry.kind,entry.server,entry.upstreamId].join(':');
        if (!registry.has(key)) {
          const id = registry.size + 100;
          registry.set(key, id);
          byId.set(id,entry);
        }
        return registry.get(key);
      }),
      resolve: id => byId.get(Number(id)),
      json: (data,status) => Response.json(data,{status})
    };
    const call = async (action, folder) => {
      const url = new URL('https://example.test/player_api.php');
      url.search = new URLSearchParams({username:'viewer', password:'demo', action, ...(folder ? {category_id:folder} : {})});
      const response = await handleXtream(new Request(url),dependencies);
      assert.equal(response.status,200);
      return response.json();
    };
    const dirs = await call('get_live_categories');
    const [promo, ...all] = await call('get_live_streams');
    assert.equal(promo.name, 'PROMO');
    assert.equal(promo.category_id, dirs[0].category_id);
    assert.deepEqual(all.map(row => row.name),visible.map(row => row.name));
    assert.deepEqual(all.map(row => row.smn_profile.id),visible.map(row => String(row.stream_id)));
    const [samePromo, ...subset] = await call('get_live_streams',dirs[0].category_id);
    assert.equal(samePromo.stream_id, promo.stream_id);
    assert.deepEqual(subset.map(row => row.stream_id),all.slice(0,5).map(row => row.stream_id));
    assert.deepEqual((await call('get_live_streams',dirs[1].category_id)).map(row=>row.smn_profile.id), ['39']);
    assert.deepEqual((await call('get_live_streams',dirs[2].category_id)).map(row=>row.smn_profile.id), ['40']);
  });
}
