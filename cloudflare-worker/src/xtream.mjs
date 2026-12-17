import {snapPromoList, snapPromoLocal} from './promo-channel.mjs';
import {isAdult} from './content-permissions.mjs';
import {normaliseSeries} from './xtream-series.mjs';
import {cleanPlaybackActivity,episodeActivity} from './playback-activity.mjs';
import {watchProgress,watchProgressCapability} from './xtream-progress.mjs';
// Xtream player compatibility. Provider passwords and playback origins stay private.
const ACTIONS = {
  get_live_categories: ['tv', 'live_category'], get_live_streams: ['tv', 'live'],
  get_vod_categories: ['movies', 'movie_category'], get_vod_streams: ['movies', 'movie'],
  get_series_categories: ['series', 'series_category'], get_series: ['series', 'series_list'],
  get_vod_info: ['movies', 'movie'], get_series_info: ['series', 'series_list'],
  get_short_epg: ['tv', 'live'], get_simple_data_table: ['tv', 'live']
};
const EXTENSIONS = new Set(['mp4', 'mkv', 'avi', 'mov', 'm4v', 'webm', 'ts', 'm3u8']);
const numeric = value => /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value));
const categoryKind = kind => kind === 'live' ? 'live_category' : kind === 'movie' ? 'movie_category' : 'series_category';
const idField = kind => kind.endsWith('_category') ? 'category_id' : kind === 'series_list' ? 'series_id' : 'stream_id';
const permission = kind => kind === 'live' ? 'tv' : kind === 'movie' ? 'movies' : 'series';
const entry = (kind, server, id, extra = {}) => ({kind, server, upstreamId: String(id), ...extra});

const snapCategoryLabelActions = new Set([
  'get_live_categories', 'get_vod_categories', 'get_series_categories',
  'live_categories', 'vod_categories', 'series_categories'
]);

function snapPresentCategoryNames(action, rows) {
  if (!snapCategoryLabelActions.has(action) || !Array.isArray(rows)) return rows;
  return rows.map((row) => {
    const name = row?.category_name;
    if (typeof name !== 'string') return row;
    const remainder = name.replace(/(?<![\p{L}\p{M}\p{N}])canales(?![\p{L}\p{M}\p{N}])(?:\s*[-‐‑‒–—−]+\s*)?/giu, '');
    if (remainder === name) return row;
    const label = remainder.replace(/^[\s\-‐‑‒–—−]+|[\s\-‐‑‒–—−]+$/gu, '').replace(/\s{2,}/gu, ' ');
    return {...row, category_name: label || 'GENERAL'};
  });
}

function snapPresentCategoryText(action, body) {
  if (!snapCategoryLabelActions.has(action)) return body;
  let rows;
  try {
    rows = JSON.parse(body);
  } catch {
    return body;
  }
  return Array.isArray(rows) ? JSON.stringify(snapPresentCategoryNames(action, rows)) : body;
}

function snapCountryLabel(name) {
  if (typeof name !== "string") return null;
  const label = name.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase()
    .replace(/[\s_()[\]\-‐‑‒–—−]+/gu, " ").trim();
  const match = /^(COLOMBIA|ECUADOR|MEXICO)(?: (LOCAL))?$|^(CHILE)(?: (GEO BLOQUEO))?$/.exec(label);
  return match ? { name: match[1] || match[3], bare: !match[2] && !match[4] } : null;
}

function snapFolderKey(server, id) {
  return String(server || "") + ":" + String(id);
}

function snapCountryPlan(categories) {
  const plan = snapCountryGroups(categories);
  plan.eventPpvFolders = new Set();
  for (const row of categories) {
    const name = typeof row?.category_name === "string" ? row.category_name.trim().toUpperCase() : "";
    if (name === "EVENTOS PPV" && row.category_id != null) {
      plan.eventPpvFolders.add(snapFolderKey(row._server, row.category_id));
    }
  }
  return plan;
}
function snapCountryGroups(categories) {
  const groups = new Map(), members = new Map();
  for (const row of categories) {
    const label = snapCountryLabel(row?.category_name);
    if (!label || row.category_id == null || String(row.category_id) === "") continue;
    const key = snapFolderKey(row._server, row.category_id);
    let group = groups.get(label.name);
    if (!group) {
      group = { name: label.name, row, key, bare: label.bare };
      groups.set(label.name, group);
    } else if ((label.bare && !group.bare) || (label.bare === group.bare && key < group.key)) {
      Object.assign(group, { row, key, bare: label.bare });
    }
    members.set(key, group);
  }
  return members;
}

function snapCountryCategories(rows, plan) {
  const out = [], seen = new Set();
  for (const row of rows) {
    const group = plan.get(snapFolderKey(row?._server, row?.category_id));
    if (!group) { out.push(row); continue; }
    if (row !== group.row || seen.has(group)) continue;
    seen.add(group);
    out.push(row.category_name === group.name ? row : { ...row, category_name: group.name });
  }
  return out;
}

let snapPpvCheckRecorded = false;
function snapVisibleEventPpv(rows, plan) {
  if (!plan?.eventPpvFolders?.size) return rows;
  const check = !snapPpvCheckRecorded && Date.now() < Date.UTC(2026, 11, 17, 0);
  let hiddenMask = 0, keptMask = 0, removed = 0;
  const visible = rows.filter(row => {
    if (typeof row?.name !== "string" || !plan.eventPpvFolders.has(snapFolderKey(row._server, row.category_id))) return true;
    const promo = /^\s*PPV\s+([123])\s*[-‐‑‒–—−]\s*Promoci[oó]n/iu.exec(row.name);
    if (promo) {
      removed++;
      if (check) hiddenMask |= 1 << (Number(promo[1]) - 1);
      return false;
    }
    if (check) {
      const control = /^\s*PPV\s+([456])\s*[-‐‑‒–—−]/iu.exec(row.name);
      if (control) keptMask |= 1 << (Number(control[1]) - 4);
    }
    return true;
  });
  if (check && hiddenMask === 7 && keptMask === 7) {
    snapPpvCheckRecorded = true;
    console.info({event:"snap_eventos_ppv_filter_check", hiddenMask, keptMask, removed, before:rows.length, after:visible.length});
  }
  return removed ? visible : rows;
}
function snapCountryChannels(rows, plan, selected) {
  rows = snapVisibleEventPpv(rows, plan);
  if (!plan?.size) return rows;
  const result = [];
  for (const row of rows) {
    if (!row) { if (!selected) result.push(row); continue; }
    const groupFor = id => plan.get(snapFolderKey(row._server, id));
    const primary = groupFor(row.category_id);
    const extra = Array.isArray(row.category_ids) ? row.category_ids : null;
    if (selected && primary !== selected && !extra?.some(id => groupFor(id) === selected)) continue;
    const target = selected || primary;
    let item = row;
    if (target && (String(row.category_id) !== String(target.row.category_id) || row._server !== target.row._server)) {
      item = { ...row, category_id: String(target.row.category_id) };
      if (row._server !== target.row._server) item._category_server = target.row._server || "ccf";
    }
    if (extra?.some(id => { const group = groupFor(id); return group && String(group.row.category_id) !== String(id); })) {
      const seen = new Set(), category_ids = [];
      for (const id of extra) {
        const group = groupFor(id);
        if (group && seen.has(group)) continue;
        if (group) seen.add(group);
        category_ids.push(group ? String(group.row.category_id) : id);
      }
      item = { ...item, category_ids };
    }
    result.push(item);
  }
  return result;
}

async function snapCatalogExtras(deps, input) {
  let rows = input.rows;
  for (const service of [deps.contentSources, deps.localLive, deps.localSeries, deps.comedySeries]) {
    if (service) rows = await service.list({ ...input, rows });
  }
  return rows;
}

// Only folder metadata is cached. Each entry belongs to an authenticated
// account, its permissions, and the exact provider category snapshot.
const snapCountrySnapshots = new WeakMap();
function snapManagedScope(auth) {
  return JSON.stringify([auth.user.id || auth.username, auth.user.version, auth.user.permissions]);
}

function snapRememberCountryIndex(raw, visible, mapped, named, auth) {
  const publicIds = new Map();
  let index = 0;
  for (const row of visible) {
    if (!row._server || !numeric(row.category_id)) continue;
    publicIds.set(snapFolderKey(row._server, row.category_id), String(mapped[index++].category_id));
  }
  const state = { publicIds, plan: snapCountryPlan(named), until: Date.now() + 60000 };
  let scopes = snapCountrySnapshots.get(raw);
  if (!scopes) snapCountrySnapshots.set(raw, scopes = new Map());
  const key = snapManagedScope(auth);
  if (!scopes.has(key) && scopes.size >= 128) scopes.delete(scopes.keys().next().value);
  scopes.set(key, state);
  return state;
}

async function snapManagedCountryIndex(deps, input) {
  let raw;
  try { raw = await deps.catalog("get_live_categories"); } catch { return null; }
  if (!Array.isArray(raw)) return null;
  const saved = snapCountrySnapshots.get(raw)?.get(snapManagedScope(input.auth));
  if (saved && saved.until > Date.now()) return saved;
  const action = "get_live_categories";
  const visible = input.auth.user.permissions.adults === false ? await deps.adultPolicy.filter(action, raw) : raw;
  const mapped = await mapList(visible, "live_category", input.auth, deps, input.base);
  const complete = await snapCatalogExtras(deps, { ...input, action, rows: mapped, categoryId: null });
  return snapRememberCountryIndex(raw, visible, mapped, snapPresentCategoryNames(action, complete), input.auth);
}

function snapProviderCountryRows(rows, state, selected, repairedLive = false) {
  const out = [];
  for (const row of rows) {
    const toPublic = id => state.publicIds.get(snapFolderKey(row._server, id));
    const country = id => state.plan.get(snapFolderKey("", toPublic(id)));
    const primary = country(row.category_id);
    const extra = Array.isArray(row.category_ids) ? row.category_ids : null;
    if (selected && primary !== selected && !extra?.some(id => country(id) === selected)) continue;
    // mapList already translates the primary category. Its optional category_ids
    // array comes from the provider and needs the same public ID namespace.
    if (extra && repairedLive) {
      const visible = [row.category_id, ...extra].map(toPublic).filter(Boolean);
      out.push({...row, category_ids: [...new Set(visible)]});
    } else if (extra && (primary || extra.some(country))) {
      out.push({ ...row, category_ids: extra.map(id => toPublic(id) ?? id) });
    } else out.push(row);
  }
  return out;
}

export async function snapWebCountryCatalog(op, data, loadCategories) {
  const named = snapPresentCategoryNames(op, data);
  if (!Array.isArray(named)) return named;
  if (op === "live_categories") return snapCountryCategories(named, snapCountryPlan(named));
  if (op !== "live" || !named.length) return named;
  let categories;
  try { categories = await loadCategories(); } catch { return named; }
  if (!Array.isArray(categories)) return named;
  const promoPlan = snapCountryPlan(snapPresentCategoryNames("live_categories", categories));
  return snapPromoList(snapCountryChannels(named, promoPlan), promoPlan);
}

export async function snapLegacyCountryText(op, body, loadCategories) {
  if (op !== "live" && op !== "live_categories") return snapPresentCategoryText(op, body);
  let data;
  try { data = JSON.parse(body); } catch { return body; }
  return Array.isArray(data) ? JSON.stringify(await snapWebCountryCatalog(op, data, loadCategories)) : body;
}

export function matchesXtream(path) {
  return path === '/player_api.php' || /^\/(live|movie|series|exclusive)\//.test(path);
}

function playbackURL(base, login, kind, id, ext) {
  return `${base}/${kind}/${encodeURIComponent(login.username)}/${encodeURIComponent(login.password)}/${id}.${ext}`;
}

export function mobileAppleLivePlayer(request) {
  const agent = request.headers.get('User-Agent') || '';
  const mobileApple = /\b(?:iPhone|iPad|iPod)(?:\d+,\d+)?\b|\b(?:iOS|iPadOS)\b/i.test(agent);
  if (/^AppleCoreMedia\//i.test(agent)) return mobileApple;
  const smarters = /^(?:IPTV(?:[ -]|%20)*)?Smarters(?:[ -]|%20)*Player(?:[ -]|%20)*Lite\b/i.test(agent);
  // App requests can identify Apple's networking stack without naming the device.
  const appleNetwork = /\bCFNetwork\//i.test(agent) && /\bDarwin\//i.test(agent);
  return smarters && (mobileApple || appleNetwork);
}

function loginInfo(req, auth, profile) {
  const url = new URL(req.url), user = auth.user;
  return {
    user_info: {
      username: user.username, password: auth.password, message: 'SNAPMOVIENOW', auth: 1,
      status: 'Active', exp_date: user.expiresAt ? String(Math.floor(user.expiresAt / 1000)) : null,
      is_trial: '0', active_cons: String(auth.connections || 0), max_connections: '3',
      created_at: String(Math.floor((user.createdAt || Date.now()) / 1000)),
      allowed_output_formats: ['m3u8', 'ts']
    },
    server_info: {
      url: url.hostname, port: url.port || '443', https_port: url.port || '443',
      server_protocol: 'https', rtmp_port: '0', timezone: 'UTC',
      timestamp_now: Math.floor(Date.now() / 1000), time_now: new Date().toISOString().slice(0, 19).replace('T', ' ')
    },
    ...(profile?{smn_watch_progress:watchProgressCapability}:{})
  };
}

async function mapList(rows, kind, auth, deps, base) {
  const field = idField(kind), categories = categoryKind(kind);
  const entries = [], refs = [], categoryIndexes = new Map();
  const isCategory = kind.endsWith('_category');
  for (const row of rows) {
    if (!numeric(row[field])) continue;
    const server = row._server;
    if (!server) continue;
    const activity=cleanPlaybackActivity({title:row.name||row.title},kind==='series_list'?'series':kind);
    const index = entries.push(entry(kind, server, row[field], {ext: EXTENSIONS.has(row.container_extension) ? row.container_extension : 'mp4',...(activity?{activity}:{})})) - 1;
    let category = null;
    if (!isCategory && row.category_id != null) {
      const key = JSON.stringify([server, String(row.category_id)]);
      category = categoryIndexes.get(key);
      if (category === undefined) {
        category = entries.push(entry(categories, server, row.category_id)) - 1;
        categoryIndexes.set(key, category);
      }
    }
    refs.push({row, index, category});
  }
  const ids = await deps.register(entries);
  return refs.map(({row, index, category}, num) => {
    const item = {...row, [field]: ids[index]}; delete item._server;
    if (category !== null) item.category_id = String(ids[category]);
    if (isCategory) {item.parent_id = 0; item.category_id = String(ids[index]);}
    else {
      item.smn_profile={type:kind==='series_list'?'series':kind,id:String(row[field]),server:row._server};
      item.num = num + 1;
      if (kind !== 'series_list') {
        const ext = kind === 'live' ? 'm3u8' : EXTENSIONS.has(row.container_extension) ? row.container_extension : 'mp4';
        item.direct_source = playbackURL(base, auth, kind, ids[index], ext);
        item.stream_type = kind === 'live' ? 'live' : 'movie';
        item.container_extension = ext;
        // Strict VOD importers require this key. Never restore the private
        // provider SID that publicMetadata deliberately removed.
        if (kind === 'movie') item.custom_sid = '';
      }
    }
    return item;
  });
}

async function details(params, kind, auth, deps, base) {
  const publicId = params.get(kind === 'movie' ? 'vod_id' : 'series_id');
  if (!numeric(publicId)) return deps.json({error: 'invalid_stream'}, 400);
  const record = await deps.resolve(publicId);
  if (!record || record.kind !== kind) return deps.json({error: 'not_found'}, 404);
  if (deps.comedySeries?.matches(record)) return kind==='series_list'?deps.comedySeries.details({record,auth,base,register:deps.register,catalog:deps.catalog,adultPolicy:deps.adultPolicy}):deps.json({error:'not_found'},404);
  if (deps.localSeries?.matches(record)) return kind==='series_list'?deps.localSeries.details({record,auth,base,register:deps.register,catalog:deps.catalog,adultPolicy:deps.adultPolicy}):deps.json({error:'not_found'},404);
  if (auth.user.permissions.adults === false && !await deps.adultPolicy.allowed(record)) return deps.json({error:'adult_content_disabled'},403);
  const action = kind === 'movie' ? 'get_vod_info' : 'get_series_info';
  let data = await deps.catalog(action, record.server, {[kind === 'movie' ? 'vod_id' : 'series_id']: record.upstreamId});
  if(kind==='series_list'&&deps.supplementInfo)data=await deps.supplementInfo(data,{server:record.server,seriesId:record.upstreamId},auth.user.permissions);
  if (auth.user.permissions.adults === false && (isAdult(data.info) || isAdult(data.movie_data))) return deps.json({error:'adult_content_disabled'},403);
  if (kind === 'movie') {
    const row = {...data.movie_data, stream_id: Number(publicId), container_extension: record.ext || 'mp4',smn_profile:{type:'movie',id:record.upstreamId,server:record.server}};
    row.direct_source = playbackURL(base, auth, 'movie', publicId, row.container_extension);
    if (row.category_id != null) row.category_id = String((await deps.register([entry('movie_category', record.server, row.category_id)]))[0]);
    return deps.json({...data, movie_data: row});
  }
  const series = normaliseSeries(data, auth.user.permissions.adults !== false);
  const episodes = {}, flat = [];
  for (const [season, rows] of Object.entries(series.episodes)) {
    episodes[season] = [];
    for (const row of rows) flat.push({season, row});
  }
  const ids = await deps.register(flat.map(({season,row}) => entry('episode', record.server, row.id, {parentId:record.upstreamId,activity:episodeActivity(series.info,row,season),ext: EXTENSIONS.has(row.container_extension) ? row.container_extension : 'mp4'})));
  flat.forEach(({season, row}, i) => {
    const ext = EXTENSIONS.has(row.container_extension) ? row.container_extension : 'mp4';
    // The provider's custom_sid is private and has already been removed by
    // publicMetadata. Strict Xtream clients still require the key: their
    // JSONObject.getString("custom_sid") aborts the whole episode list if it
    // is absent. Restore a safe empty string, never the upstream value.
    episodes[season].push({...row, smn_profile:{type:'series',id:record.upstreamId,server:record.server,episodeId:String(row.id)}, id: String(ids[i]),
      added:typeof row.added==='string'?row.added:Number.isFinite(row.added)?String(row.added):'',custom_sid:'',
      container_extension: ext, direct_source: playbackURL(base, auth, 'series', ids[i], ext)});
  });
  const info = series.info;
  if (info.category_id != null) info.category_id = String((await deps.register([entry('series_category', record.server, info.category_id)]))[0]);
  return deps.json({...data, info, episodes, seasons:series.seasons});
}

// An Xtream refresh imports names, not the player's local watch database.
// Read once per authenticated list/detail in parallel with the catalog. Never
// cache an account marker in a provider snapshot or in the global ID registry.
async function snapResumeSelection(deps, auth, type) {
  if (!deps.profile || !auth.session?.managed || !auth.session.uid || auth.serviceCheck) return null;
  let timer;
  try {
    const read = async () => {
      const reply = await deps.profile(auth.session, 'get');
      if (!reply.ok) return null;
      const {records} = await reply.json();
      if (!Array.isArray(records)) return null;
      const key = {live:'lastLive', movie:'lastMovie', series:'lastSeries'}[type];
      const selected = records.find(p => p.kind === 'preference' && p.key === key);
      const candidates = records.filter(p => p.kind === 'progress' && p.type === type &&
        !p.deleted && p.time > 0 && (!p.duration || p.time < p.duration) &&
        p.key === type + ':' + p.server + ':' + p.id && (type !== 'series' || p.episodeId));
      if (selected && !selected.deleted && selected.type === type) {
        const checkpoint = records.find(p => p.kind === 'progress' &&
          p.key === type + ':' + selected.server + ':' + selected.id);
        if (!checkpoint || checkpoint.updatedAt < selected.updatedAt) {
          // Opening a different episode cannot inherit the preceding one's time.
          const same = candidates.includes(checkpoint) &&
            checkpoint.id === selected.id && checkpoint.server === selected.server &&
            (type !== 'series' || checkpoint.episodeId === selected.episodeId);
          candidates.push(same ? {...checkpoint, updatedAt:selected.updatedAt} : selected);
        }
      }
      return candidates.sort((a,b) => b.updatedAt - a.updatedAt)[0] || null;
    };
    return await Promise.race([read(), new Promise(resolve => {timer = setTimeout(resolve, 450, null);})]);
  } catch { return null; }
  finally { clearTimeout(timer); }
}

function snapResumeLabel(selection, name) {
  const t = selection.kind === 'progress' ? selection.time : 0;
  const two = n => String(Math.floor(n)).padStart(2, '0');
  const clock = t > 0 ? ' ' + (t >= 3600 ? two(t / 3600) + ':' : '') + two(t / 60 % 60) + ':' + two(t % 60) : '';
  return 'RETOMAR' + clock + ' · ' + name;
}

function snapResumeMatch(item, selection) {
  if (selection.type === 'live' && selection.server === 'snap-live-public-id') {
    return item?.stream_id != null && String(item.stream_id) === selection.id;
  }
  const ref = item?.smn_profile;
  return ref && ref.type === selection.type && ref.server === selection.server && ref.id === selection.id;
}

function snapResumeList(rows, selection) {
  if (!selection || !Array.isArray(rows)) return rows;
  const index = rows.findIndex(item => snapResumeMatch(item, selection));
  if (index < 0 || !rows[index].name) return rows;
  // Preserve public IDs, original folder, channel numbers and playback URLs.
  const copy = rows.slice(), [item] = copy.splice(index, 1);
  copy.unshift({...item, name:snapResumeLabel(selection, item.name)});
  return copy;
}

function snapResumeSeries(data, selection) {
  if (!selection?.episodeId || !data?.episodes) return data;
  for (const [season, episodes] of Object.entries(data.episodes)) {
    if (!Array.isArray(episodes)) continue;
    const index = episodes.findIndex(item => snapResumeMatch(item, selection) &&
      item.smn_profile.episodeId === selection.episodeId);
    if (index < 0) continue;
    const copy = episodes.slice(), episode = episodes[index];
    copy[index] = {...episode, title:snapResumeLabel(selection, episode.title || 'Episodio ' + episode.episode_num)};
    const seasons = Array.isArray(data.seasons) ? data.seasons.map(row =>
      String(row.season_number) === season ? {...row, name:'RETOMAR · ' + (row.name || 'Temporada ' + season)} : row
    ) : data.seasons;
    return {...data, seasons, episodes:{...data.episodes, [season]:copy}};
  }
  return data;
}

export async function handleXtream(req, deps) {
  deps = snapPromoLocal(deps);
  const url = new URL(req.url);
  if (url.protocol !== 'https:') return deps.json({error: 'https_required'}, 400);
  if (!['GET', 'HEAD', 'POST'].includes(req.method)) return deps.json({error: 'method_not_allowed'}, 405);
  const stream = url.pathname.match(/^\/(live|movie|series)\/([^/]+)\/([^/]+)\/(\d+)\.([a-zA-Z0-9]+)$/);
  let params = new URLSearchParams(url.search);
  if (req.method === 'POST') {
    if ((req.headers.get('content-type') || '').includes('application/json')) {
      for (const [key, value] of Object.entries(await req.json())) params.set(key, String(value));
    } else for (const [key, value] of new URLSearchParams(await req.text())) params.set(key, value);
  }
  const username = stream ? decodeURIComponent(stream[2]) : params.get('username');
  const password = stream ? decodeURIComponent(stream[3]) : params.get('password');
  const action = params.get('action') || '';
  if (!username || !password || username.length > 80 || password.length > 256) return deps.json({user_info: {auth: 0}, error: 'credentials_required'}, 401);
  const auth = await deps.authenticate(username, password, req, action);
  if (auth instanceof Response) return auth;
  auth.password = password;
  const supportType={get_live_streams:'live',get_vod_streams:'movie',get_series:'series'}[action];
  if(stream)deps.onSupportRequest?.({kind:'playback',type:stream[1],publicId:stream[4]});
  else if(supportType)deps.onSupportRequest?.({kind:'catalog',type:supportType,selection:params.get('category_id')?'category':'all'});
  if (stream) {
    const [, kind, , , publicId, ext] = stream;
    if (!EXTENSIONS.has(ext.toLowerCase())) return deps.json({error: 'invalid_stream'}, 400);
    if (!auth.user.permissions[permission(kind)]) return deps.json({error: 'content_disabled'}, 403);
    const record = await deps.resolve(publicId), expected = kind === 'series' ? 'episode' : kind;
    if (!record || record.kind !== expected) return deps.json({error: 'not_found'}, 404);
    const fromSources = kind === 'live' && deps.contentSources?.matches(record);
    const localService = [deps.localLive, deps.comedySeries, deps.localSeries].find(service => service?.matches(record));
    const localItem = fromSources ? {type:kind,server:'snap-live-public-id',upstreamId:publicId} : {...record, type:kind};
    const rememberLocal = response => {
      if (response?.ok && response.body && req.method === 'GET' && !auth.serviceCheck) {
        try { auth.onLocalSelection?.(response, localItem, localService); } catch {}
      }
      return response;
    };
    if (fromSources) return rememberLocal(await deps.contentSources.play(req, auth, record));
    if (localService) {
      if (kind !== (localService === deps.localLive ? 'live' : 'series')) return deps.json({error:'not_found'},404);
      return rememberLocal(await localService.play(req, auth, {...record, ext:ext.toLowerCase()}));
    }
    if (kind === 'series' && deps.supplementPlay) {
      const local = await deps.supplementPlay(req, auth, {...record, ext:ext.toLowerCase()});
      if (local) return rememberLocal(local);
    }
    if (auth.user.permissions.adults === false && !await deps.adultPolicy.allowed(record)) return deps.json({error:'adult_content_disabled'},403);
    deps.onResolvedMedia?.(kind,publicId);
    if (kind === 'live' && ext.toLowerCase() === 'ts' &&
        (req.method === 'GET' || req.method === 'HEAD') && mobileAppleLivePlayer(req)) {
      // The sibling URL preserves the authenticated path without copying credentials to Location.
      return new Response(null, {status: 307, headers: {
        Location: publicId + '.m3u8', 'Cache-Control': 'private, no-store', Vary: 'User-Agent',
        'Referrer-Policy': 'no-referrer'
      }});
    }
    return deps.play(req, auth.session, {...record, type: kind, ext: ext.toLowerCase()});
  }
  if (url.pathname !== '/player_api.php') return deps.json({error: 'not_found'}, 404);
  if (!action) return deps.json(loginInfo(req, auth, deps.profile));
  if (deps.profile&&(action===watchProgressCapability.read||action===watchProgressCapability.write))return watchProgress(req,action,params,auth,deps);
  const spec = ACTIONS[action];
  if (!spec) return deps.json({error: 'operation_not_allowed'}, 403);
  if (!auth.user.permissions[spec[0]]) return deps.json(action.endsWith('_info') ? {error: 'content_disabled'} : [] , action.endsWith('_info') ? 403 : 200);
  const resumeType = action === 'get_series_info' ? 'series' : supportType;
  if (resumeType && req.method !== 'HEAD') {
    const resume = snapResumeSelection(deps, auth, resumeType);
    // Wrap only this request's final response, after visibility checks and
    // numbering. Neither the cached category index nor other accounts change.
    const reply = deps.json;
    let rendered = false;
    deps = {...deps, json:async (data, status) => {
      rendered = true;
      if (Array.isArray(data) && data.length) return reply(snapResumeList(data, await resume), status);
      if (data?.episodes) return reply(snapResumeSeries(data, await resume), status);
      return reply(data, status);
    }};
    if (action === 'get_series_info') {
      const response = await details(params, spec[1], auth, deps, url.origin);
      // Local series adapters serialize their own response.
      if (rendered || !response.ok || !response.body || !(await resume)) return response;
      return reply(snapResumeSeries(await response.json(), await resume));
    }
  }
  if (action.endsWith('_info')) return details(params, spec[1], auth, deps, url.origin);
  if (action === 'get_short_epg' || action === 'get_simple_data_table') {
    const record = await deps.resolve(params.get('stream_id'));
    if (!record || record.kind !== 'live') return deps.json({epg_listings: []});
    if (deps.localLive?.matches(record)) return deps.json({epg_listings: []});
    if (auth.user.permissions.adults === false && !await deps.adultPolicy.allowed(record)) return deps.json({epg_listings: []});
    return deps.json(await deps.catalog(action, record.server, {stream_id: record.upstreamId, limit: String(Math.min(100, Math.max(1, Number(params.get('limit')) || 10)))}));
  }
  const repairedLive = action === 'get_live_streams' && auth.user.liveCatalogCompatibility === true;
  const filterId = params.get('category_id');
  const categoryId = repairedLive && /^(?:0|-1|all)$/i.test(filterId?.trim() || '') ? null : filterId;
  const raw = await deps.catalog(action);
  if (!Array.isArray(raw)) throw Error("invalid_catalog");
  // FTG replaces the local TV table on a 200 with an empty array. Treat a
  // cold, empty full feed as temporary, even if local extras could mask it.
  // Disabled permissions and individual empty folders keep their normal reply.
  const protectLive = auth.user.liveCatalogCompatibility === true &&
    (action === "get_live_categories" || (repairedLive && !categoryId));
  if (protectLive && !raw.length) return deps.json({error:'upstream_unavailable'}, 503);
  let rows = auth.user.permissions.adults === false ? await deps.adultPolicy.filter(action, raw) : raw;
  const input = { action, auth, base: url.origin, categoryId, catalog: deps.catalog, register: deps.register, adultPolicy: deps.adultPolicy };
  const liveState = action === "get_live_streams" ? await snapManagedCountryIndex(deps, input) : null;
  const country = categoryId && liveState?.plan.get(snapFolderKey("", categoryId));
  if (categoryId && !country && !spec[1].endsWith("_category")) {
    const category = await deps.resolve(categoryId);
    if (repairedLive && category?.kind === 'live_category' && liveState) {
      // Remap secondary memberships only within the same visible provider.
      const visibleId = liveState.publicIds.get(snapFolderKey(category.server, category.upstreamId));
      rows = rows.flatMap(row => {
        if (row._server !== category.server) return [];
        if (String(row.category_id) === category.upstreamId) return [row];
        if (visibleId !== String(categoryId) || !Array.isArray(row.category_ids) ||
            !row.category_ids.some(id => String(id) === category.upstreamId)) return [];
        return [{...row, category_id: category.upstreamId, category_ids: [row.category_id, ...row.category_ids]}];
      });
    } else {
      rows = !category || category.kind !== categoryKind(spec[1]) ? [] : rows.filter((row5) => row5._server === category.server && String(row5.category_id) === category.upstreamId);
    }
  }
  if (liveState) {
    rows = snapProviderCountryRows(rows, liveState, country, repairedLive);
  }
  const mapped = await mapList(rows, spec[1], auth, deps, url.origin);
  const completed = await snapCatalogExtras(deps, { ...input, rows: mapped, categoryId: country ? null : categoryId });
  const named = snapPresentCategoryNames(action, completed);
  if (protectLive && !named.length && rows.length) return deps.json({error:"upstream_unavailable"}, 503);
  if (action === "get_live_categories") {
    const state = snapRememberCountryIndex(raw, rows, mapped, named, auth);
    return deps.json(snapCountryCategories(named, state.plan));
  }
  const result = liveState ? await snapPromoList(snapCountryChannels(named, liveState.plan, country), liveState.plan, input) : named;
  if (repairedLive) {
    return deps.json(result.map((row, index) => ({
      ...row,
      num: index + 1,
      added: String(row.added ?? '0'),
      tv_archive: Number(row.tv_archive) === 1 ? 1 : 0,
      tv_archive_duration: Number.isInteger(Number(row.tv_archive_duration)) && Number(row.tv_archive_duration) >= 0 && Number(row.tv_archive_duration) <= 2147483647 ? Number(row.tv_archive_duration) : 0,
      custom_sid: ''
    })));
  }
  return deps.json(result);
}
