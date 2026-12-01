import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {earlyRenewalMedia} from '../src/juanito-renewal-media.mjs';
import {PORTAL_ACCOUNT} from '../src/reseller-portal.mjs';
import {renewCatalog, renewDue, renewalAccessPermitted} from '../src/juanito-renewal-window.mjs';
import {renewalReplacements} from '../../scripts/juanito-expiry-worker-patch.mjs';

const hour = 60 * 60 * 1000;
const now = Date.UTC(2026, 10, 30, 18);
const line = {
  id: 'line-fixture', username:'cliente001', status:'active',
  permissions:{tv:true}, resellerBridge:{accountId:PORTAL_ACCOUNT}, expiresAt:now + 36 * hour,
};
const clock = Date.now;
Date.now = () => now;
test.after(() => { Date.now = clock; });

test('the full window uses elapsed time across midnight and DST and resets after a renewal', () => {
  for (const start of [now, Date.UTC(2026, 2, 7, 12), Date.UTC(2026, 9, 31, 12)]) {
    const user = {...line, expiresAt:start + 36 * hour};
    assert.equal(renewDue(user, start - 1), false);
    assert.equal(renewDue(user, start), true);
    assert.equal(renewDue(user, user.expiresAt - 1), true);
    assert.equal(renewDue(user, user.expiresAt), false);
    assert.equal(renewDue(user, user.expiresAt + 1), false);
    const renewed = {...user, expiresAt:user.expiresAt + 31 * 24 * hour};
    assert.equal(renewDue(renewed, start), false);
    assert.equal(renewDue(renewed, renewed.expiresAt - 36 * hour), true);
  }
  for (const expiresAt of [0, null, undefined, '', 'invalid', NaN, Infinity]) {
    assert.equal(renewDue({...line, expiresAt}, now), false);
  }
  assert.equal(renewDue({...line, permissions:{tv:false}}, now), false);
  assert.equal(renewDue({...line, permissions:{tv:1}}, now), true);
});

function catalog({persisted = line, authUser = line, readyStatus = 200, offline = false} = {}) {
  const registryCalls = [];
  const auth = {
    username:authUser.username, password:'test-only!', user:{
      ...authUser,
      async renewCall(op) {
        assert.equal(op, 'ready');
        if (offline) throw Error('fixture unavailable');
        const ready = renewalAccessPermitted(persisted, authUser.id);
        return Response.json(ready ? {ready, expiresAt:Number(persisted.expiresAt)} : {ready}, {status:readyStatus});
      },
    },
  };
  return {
    registryCalls,
    async list(action, rows, selected) {
      const deps = {json:data => data, register: async ([key]) => {
        registryCalls.push(key);
        assert.equal(key.server, 'snap-expiry-notice-v1');
        assert.equal(key.upstreamId, '1');
        return [key.kind === 'live_category' ? 70 : 71];
      }};
      const params = new URLSearchParams(selected == null ? {} : {category_id:String(selected)});
      const direct = await renewCatalog(auth, deps, action, params, 'https://example.test');
      return direct || deps.json(rows);
    },
  };
}

test('only current direct lines receive the warning, even when accounts have the same username', async () => {
  const controls = [
    {persisted:{...line, resellerBridge:{accountId:'other-panel'}}},
    {persisted:{...line, resellerBridge:undefined}},
    {persisted:{...line, id:'reassigned'}},
    {persisted:{...line, status:'suspended'}},
    {persisted:{...line, permissions:{tv:false}}},
    {persisted:{...line, expiresAt:now}},
    {persisted:{...line, expiresAt:line.expiresAt + 720 * hour}},
    {persisted:{...line, expiresAt:line.expiresAt - hour}},
    {offline:true}, {readyStatus:503},
  ];
  for (const check of controls) {
    const c = catalog(check);
    const rows = [{category_id:'42', name:'Sports'}];
    for (const action of ['get_live_categories', 'get_live_streams']) {
      assert.deepEqual(await c.list(action, rows), rows);
    }
    assert.equal(c.registryCalls.length, 0);
  }
  assert.equal(renewalAccessPermitted(null, line.id), false);
});

test('one dated category and its existing video survive refreshes and category filters', async () => {
  const client = catalog();
  const sport = {category_id:'19', category_name:'Deportes'};
  const categories = await client.list('get_live_categories', [sport]);
  assert.equal(categories.length, 2);
  assert.equal(categories[0].category_id, '70');
  assert.match(categories[0].category_name, /2.*dic|dic.*2/i);
  assert.match(categories[0].category_name, /CST|GMT-6/);
  assert.doesNotMatch(categories[0].category_name, /hoy/);
  assert.deepEqual(await client.list('get_live_categories', categories), categories);

  const stream = {stream_id:8, category_id:'19', name:'Canal'};
  const all = await client.list('get_live_streams', [stream]);
  assert.equal(all[0].name, 'Cómo renovar');
  assert.equal(all[0].stream_id, 71);
  assert.equal(all[0].direct_source, 'https://example.test/live/cliente001/test-only!/71.ts');
  assert.deepEqual(await client.list('get_live_streams', [stream], 70), [all[0]]);
  assert.deepEqual(await client.list('get_live_streams', all), all);
  assert.deepEqual(await client.list('get_live_streams', [stream], 19), [stream]);
  assert.deepEqual(await client.list('get_vod_streams', [stream]), [stream]);
});

test('literal release emits the same functions exercised above, using existing runtime symbols', () => {
  const scope = vm.createContext({Intl, Date});
  vm.runInContext('const renewServer="snap-expiry-notice-v1", renewJuan=' + JSON.stringify(PORTAL_ACCOUNT) + ';\n' +
    renewalReplacements[0].replace + '\n' + renewalReplacements[1].replace, scope);
  assert.equal(scope.renewDue(line), true);
  assert.equal(scope.renewalAccessPermitted(line, line.id), true);
  assert.equal(scope.renewalAccessPermitted({...line, resellerBridge:{}}, line.id), false);
  assert.equal(typeof scope.renewCatalog, 'function');
  assert.ok(renewalReplacements[2].replace.includes('if(!renewalAccessPermitted(u,b.uid))'));
  assert.ok(renewalReplacements[2].replace.includes('expiresAt:Number(u.expiresAt)'));
});

test('early playback uses a neutral clip only for absent or day-specific artwork', async () => {
  const dates = new Intl.DateTimeFormat('en-CA', {
    timeZone:'America/Chicago', year:'numeric', month:'2-digit', day:'2-digit',
  });
  const sameDay = {...line, expiresAt:now + hour};
  const neutral = {chunks:1, message:'Escanea el QR para renovar.'};
  assert.equal(earlyRenewalMedia(neutral, line, dates), undefined);
  for (const cfg of [null, {chunks:1, message:'Tu servicio vence hoy.'}, {chunks:1, message:'Es tu último día.'}]) {
    assert.equal(earlyRenewalMedia(cfg, sameDay, dates), undefined);
    const early = earlyRenewalMedia(cfg, line, dates);
    assert.equal(early.headers.get('cache-control'), 'private, no-store');
    assert.equal(early.headers.get('content-type'), 'video/mp2t');
    const bytes = Buffer.from(await early.arrayBuffer());
    assert.equal(bytes.length, Number(early.headers.get('content-length')));
    assert.equal(bytes.length % 188, 0);
    for (let offset = 0; offset < bytes.length; offset += 188) assert.equal(bytes[offset], 0x47);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),
      'd6c3d86210d400df6031523646202dc23658503405dc2d7bb4ba2e061fa70707');
  }
});
