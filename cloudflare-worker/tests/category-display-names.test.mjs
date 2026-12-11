import assert from 'node:assert/strict';
import {presentCategoryNames, presentCategoryText} from '../src/category-display-names.mjs';
const pairs = [
  ['CANALES-REALITY LIVE', 'REALITY LIVE'], ['CANALES-DEPORTES', 'DEPORTES'],
  ['CANALES-CINE Y SERIES', 'CINE Y SERIES'], ['CANALES-DOCUMENTALES', 'DOCUMENTALES'],
  ['CANALES-INFANTILES', 'INFANTILES'], ['CANALES-NOVELAS', 'NOVELAS'],
  [' Canales – Deportes ', 'Deportes'], ['CANALES   Deportes','Deportes'],
  ['MX - CANALES - DEPORTES','MX - DEPORTES'], ['DEPORTES — Canales','DEPORTES'],
  ['Cine canales clásico','Cine clásico'], ['CANALES-CANALES-DEPORTES','DEPORTES'],
  ['CANALES-CINE-CLÁSICO','CINE-CLÁSICO'], ['CANALES -','GENERAL'],
  ['SUBCANALES','SUBCANALES'], ['CANALESUR','CANALESUR'], ['ÑCANALES','ÑCANALES'],
  ['DEPORTES PPV','DEPORTES PPV'], ['LOCAL KANSAS','LOCAL KANSAS'],
  ['Tele  2','Tele  2'], ['EVENTO NCAA (SOLO EVENTOS)','EVENTO NCAA (SOLO EVENTOS)']
];
const input = Object.freeze(pairs.map(([name],i) => Object.freeze({category_name:name, category_id:String(i+1), parent_id:0})));
for(const action of ['get_live_categories','get_vod_categories','get_series_categories','live_categories','vod_categories','series_categories']){
  const actual=presentCategoryNames(action,input);
  assert.deepEqual(actual.map(x=>x.category_name),pairs.map(x=>x[1]));
  assert.deepEqual(actual.map(x=>[x.category_id,x.parent_id]),input.map(x=>[x.category_id,x.parent_id]));
  assert.deepEqual(presentCategoryNames(action,actual),actual);
  assert.deepEqual(input.map(x=>x.category_name),pairs.map(x=>x[0]));
}
for(const act of ['get_live_streams','get_vod_info','get_series_info','get_series','get_short_epg','auth','stream_token']){
  assert.strictEqual(presentCategoryNames(act,input),input);
}
assert.equal(presentCategoryText('live_categories', 'invalid body'), 'invalid body');
assert.equal(presentCategoryText('live_categories', '{"error":"denied"}'), '{"error":"denied"}');
assert.equal(presentCategoryText('get_live_streams', '[  ]'), '[  ]');
assert.deepEqual(JSON.parse(presentCategoryText('live_categories', JSON.stringify(input))).map(r=>r.category_name),pairs.map(p=>p[1]));
