import {presentCategoryNames} from './category-display-names.mjs';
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

export async function handleXtream(req, deps) {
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
    if (deps.localLive?.matches(record)) return kind==='live'?deps.localLive.play(req,auth,{...record,ext:ext.toLowerCase()}):deps.json({error:'not_found'},404);
    if (deps.comedySeries?.matches(record)) return kind==='series'?deps.comedySeries.play(req,auth,{...record,ext:ext.toLowerCase()}):deps.json({error:'not_found'},404);
    if (deps.localSeries?.matches(record)) return kind==='series'?deps.localSeries.play(req,auth,{...record,ext:ext.toLowerCase()}):deps.json({error:'not_found'},404);
    if(kind==='series'&&deps.supplementPlay){const local=await deps.supplementPlay(req,auth,{...record,ext:ext.toLowerCase()});if(local)return local;}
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
  if (action.endsWith('_info')) return details(params, spec[1], auth, deps, url.origin);
  if (action === 'get_short_epg' || action === 'get_simple_data_table') {
    const record = await deps.resolve(params.get('stream_id'));
    if (!record || record.kind !== 'live') return deps.json({epg_listings: []});
    if (deps.localLive?.matches(record)) return deps.json({epg_listings: []});
    if (auth.user.permissions.adults === false && !await deps.adultPolicy.allowed(record)) return deps.json({epg_listings: []});
    return deps.json(await deps.catalog(action, record.server, {stream_id: record.upstreamId, limit: String(Math.min(100, Math.max(1, Number(params.get('limit')) || 10)))}));
  }
  const categoryId = params.get('category_id');
  let rows = await deps.catalog(action);
  if (!Array.isArray(rows)) throw Error('invalid_catalog');
  if (auth.user.permissions.adults === false) rows = await deps.adultPolicy.filter(action, rows);
  if (categoryId && !spec[1].endsWith('_category')) {
    const category = await deps.resolve(categoryId);
    rows = !category || category.kind !== categoryKind(spec[1]) ? [] : rows.filter(row => row._server === category.server && String(row.category_id) === category.upstreamId);
  }
  const mapped=await mapList(rows, spec[1], auth, deps, url.origin);
  const listInput={action,rows:mapped,auth,base:url.origin,categoryId,catalog:deps.catalog,register:deps.register,adultPolicy:deps.adultPolicy};
  const live=deps.localLive?await deps.localLive.list(listInput):mapped;
  const series=deps.localSeries?await deps.localSeries.list({...listInput,rows:live}):live;
  const result=deps.comedySeries?await deps.comedySeries.list({...listInput,rows:series}):series;
  return deps.json(presentCategoryNames(action,result));
}
