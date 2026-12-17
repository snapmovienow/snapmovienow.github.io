// Channel assets are immutable. Cache only verified bytes, never account data.
const snapPromoOrigin = "https://api.snaptvnow.com";
const snapPromoPath = "/promo/referidos-v1/";
const snapPromoSeconds = 8;
const snapPromoSources = {
  "regalo.jpg": ["3973a6f16d2ffe21ba8a415f502897be68bc6848630721114af665a95bd18fea", "01b84ec5971edfc82aa3b901ce598b6ce81d8f7f"],
  "promo8.ts": ["10e1bb658b8eed3e5401a4ed8c3ec65c3a54d954cb4d9e799bb1ec2438e1d4ff", "b78a1768f917d0e11a81a9f106789b3bf955cf87"]
};
const snapPromoCache = new Map();
async function snapPromoAsset(file) {
  if (snapPromoCache.has(file)) return snapPromoCache.get(file);
  const [expected, blob] = snapPromoSources[file];
  const urls = [
    "https://raw.githubusercontent.com/snapmovienow/snapmovienow.github.io/e97916e9a0c26a1ad8374fd15312b821b6611112/media/referidos/v1/" + file,
    "https://api.github.com/repos/snapmovienow/snapmovienow.github.io/git/blobs/" + blob
  ];
  for (const url of urls) {
    try {
      const response = await fetch(url, {
        headers: {"Accept":"application/vnd.github.raw+json", "User-Agent":"SNAPTVNOW-Promo/1"},
        redirect: "error", signal: AbortSignal.timeout(4200),
        cf: {cacheEverything:true, cacheTtlByStatus:{"200-299":86400,"400-599":0}}
      });
      if (!response.ok) {
        await response.body?.cancel();
        continue;
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
      if (Array.from(digest, b => b.toString(16).padStart(2, "0")).join("") !== expected) continue;
      snapPromoCache.set(file, bytes);
      return bytes;
    } catch {
      // Try the pinned Git blob when the raw host is unavailable.
    }
  }
  throw new Error("promo_asset_unavailable");
}

// Shift clock references and continuity counters for each repeat of the same
// independently decodable segment. Never edit the shared source buffer.
function snapPromoSegment(source, sequence) {
  const data = source.slice();
  const shift = sequence * snapPromoSeconds * 90000;
  const modulo = 2 ** 33;
  const packets = {0:8,17:2,256:779,257:42,4096:8};
  for (let i = 0; i < data.length; i += 188) {
    const pid = ((data[i + 1] & 31) << 8) | data[i + 2];
    data[i + 3] = (data[i + 3] & 240) | ((data[i + 3] + sequence * packets[pid]) & 15);
    let pos = i + 4;
    if (data[i + 3] & 32) {
      if (data[pos] >= 7 && (data[pos + 1] & 16)) {
        const p = pos + 2;
        const clock = (data[p] * 33554432 + (data[p+1] << 17) + (data[p+2] << 9) +
          (data[p+3] << 1) + (data[p+4] >> 7) + shift) % modulo;
        data[p] = Math.floor(clock / 33554432);
        data[p+1] = clock >>> 17;
        data[p+2] = clock >>> 9;
        data[p+3] = clock >>> 1;
        data[p+4] = (data[p+4] & 127) | ((clock & 1) << 7);
      }
      pos += 1 + data[pos];
    }
    if (!(data[i+1] & 64) || (pid !== 256 && pid !== 257)) continue;
    const flags = data[pos+7] >> 6;
    // H.264 with no B-frames and AAC use a single presentation timestamp.
    if (flags !== 2) throw new Error("unexpected_promo_clock");
    const p = pos + 9;
    const clock = (((data[p] & 14) * 536870912) + data[p+1] * 4194304 +
      ((data[p+2] & 254) << 14) + (data[p+3] << 7) + (data[p+4] >> 1) + shift) % modulo;
    data[p] = 33 | (Math.floor(clock / 1073741824) << 1);
    data[p+1] = clock >>> 22;
    data[p+2] = ((clock >>> 14) & 254) | 1;
    data[p+3] = clock >>> 7;
    data[p+4] = (clock << 1) | 1;
  }
  return data;
}

function snapPromoLoop(source, req, expires) {
  let index = 0, stopped = false, timer, wake;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    wake?.();
    req.signal.removeEventListener("abort", stop);
  };
  req.signal.addEventListener("abort", stop, {once:true});
  return new ReadableStream({
    async pull(controller) {
      if (index && !stopped) {
        const delay = index === 1 ? 5500 : snapPromoSeconds * 1000;
        await new Promise(resolve => {
          wake = resolve;
          timer = setTimeout(resolve, delay);
        });
      }
      if (stopped || req.signal.aborted || Date.now() >= expires) {
        stop();
        if (controller.desiredSize !== null) controller.close();
        return;
      }
      controller.enqueue(snapPromoSegment(source, index++));
    },
    cancel: stop
  });
}

async function snapPromoSignal(req, expires) {
  const url = new URL(req.url);
  const head = req.method === "HEAD";
  const headers = {"Access-Control-Allow-Origin":"*", "Cache-Control":"private, no-store"};
  const current = Math.floor(Date.now() / (snapPromoSeconds * 1000));
  try {
    if (url.pathname.endsWith(".m3u8")) {
      headers["Content-Type"] = "application/vnd.apple.mpegurl";
      const lines = ["#EXTM3U","#EXT-X-VERSION:3","#EXT-X-TARGETDURATION:8",
        "#EXT-X-MEDIA-SEQUENCE:" + (current - 4), "#EXT-X-INDEPENDENT-SEGMENTS"];
      // A relative filename keeps credentials out of the playlist.
      const file = url.pathname.split("/").pop().replace(/\.m3u8$/, ".ts");
      for (let n = current - 4; n <= current; n++) {
        const params = new URLSearchParams({promo_seq:String(n)});
        if (url.pathname.startsWith(snapPromoPath)) params.set("t",url.searchParams.get("t"));
        lines.push("#EXTINF:8.000,", file + "?" + params);
      }
      return new Response(head ? null : lines.join("\n") + "\n", {headers});
    }
    if (!url.pathname.endsWith(".ts")) return new Response(null, {status:404});
    headers["Content-Type"] = "video/mp2t";
    const seq = url.searchParams.get("promo_seq");
    if (seq !== null && (!/^\d{1,10}$/.test(seq) || Math.abs(Number(seq)-current) > 90)) {
      return new Response(null, {status:404});
    }
    if (head) return new Response(null,{headers});
    const source = await snapPromoAsset("promo8.ts");
    const body = seq === null ? snapPromoLoop(source,req,expires) : snapPromoSegment(source,Number(seq));
    return new Response(body, {headers});
  } catch {
    return new Response(null,{status:503,headers:{"Retry-After":"5"}});
  }
}

function snapPromoLocal(deps) {
  const local = deps.localLive;
  const isPromo = row => row?.kind === "live" && row.server === "snap-promo" && row.upstreamId === "1";
  return {...deps, localLive:{
    ...local,
    list: input => local ? local.list(input) : input.rows,
    matches: row => isPromo(row) || local?.matches(row),
    play(req, auth, row) {
      if (!isPromo(row)) return local.play(req, auth, row);
      // This request shows a static ad. Preserve the last watched programme.
      auth.onLocalSelection = undefined;
      return snapPromoSignal(req, auth.session.exp);
    }
  }};
}

let snapPromoListed = false;
async function snapPromoList(rows, plan, input) {
  if (!plan?.eventPpvFolders?.size || !Array.isArray(rows)) return rows;
  const first = rows.findIndex(row => row && plan.eventPpvFolders.has(String(row._server || "") + ":" + row.category_id));
  if (first < 0) return rows;
  const anchor = rows[first];
  const channel = {
    name:"PROMO", stream_type:"live", stream_icon:snapPromoOrigin + snapPromoPath + "regalo.jpg",
    category_id:String(anchor.category_id), category_ids:[String(anchor.category_id)],
    epg_channel_id:"", custom_sid:"", tv_archive:0, tv_archive_duration:0, added:"1797526800",
    container_extension:"m3u8", direct_source:"", num:Math.max(1,Number(anchor.num || first + 2) - 1)
  };
  if (input) {
    try {
      const [id] = await input.register([{kind:"live",server:"snap-promo",upstreamId:"1",ext:"m3u8",activity:{title:"PROMO"}}]);
      if (!Number.isSafeInteger(id) || id < 1) return rows;
      channel.stream_id = id;
      channel.direct_source = input.base + "/live/" + encodeURIComponent(input.auth.username) + "/" +
        encodeURIComponent(input.auth.password) + "/" + id + ".m3u8";
    } catch {
      return rows;
    }
  } else {
    channel.stream_id = 1;
    channel._server = "snap-promo";
    channel._category_server = anchor._server || "ccf";
  }
  const out = rows.slice();
  out.splice(first, 0, channel);
  if (input && !snapPromoListed && Date.now() < Date.UTC(2026,11,17,23)) {
    snapPromoListed = true;
    console.info({event:"snap_promo_catalog_v1", inserted:out.length-rows.length,
      beforePpv4:/^\s*PPV\s+4\b/i.test(anchor.name), promoCount:out.filter(x => x?.stream_id === channel.stream_id).length,
      oldPromos:out.filter(x => x?.category_id===channel.category_id && /^PPV\s+[123]\s*-\s*Promoci/i.test(x.name)).length});
  }
  return out;
}

let snapPromoChecked = false;
function snapPromoWarmup(ctx) {
  if (snapPromoChecked || Date.now() >= Date.UTC(2026,11,17,23) || !ctx?.waitUntil) return;
  snapPromoChecked = true;
  ctx.waitUntil(Promise.all([snapPromoAsset("regalo.jpg"),snapPromoAsset("promo8.ts")]).then(([icon, source]) => {
    const frame = snapPromoSegment(source, 1);
    console.info({event:"snap_promo_media_v1",verified:true,iconBytes:icon.length,segmentBytes:frame.length});
  }).catch(() => console.warn({event:"snap_promo_media_v1",verified:false})));
}

async function snapPromoRoute(req, env, decode, sessionCall) {
  const url = new URL(req.url);
  const file = url.pathname.slice(snapPromoPath.length);
  if (url.protocol !== "https:" || !["HEAD","GET"].includes(req.method)) return new Response(null,{status:405});
  if (file === "regalo.jpg") {
    try {
      const bytes = await snapPromoAsset(file);
      return new Response(req.method === "HEAD" ? null : bytes, {headers:{
        "Content-Type":"image/jpeg","Cache-Control":"public,max-age=86400","Access-Control-Allow-Origin":"*"
      }});
    } catch {return new Response(null,{status:503});}
  }
  if (file !== "canal.m3u8" && file !== "canal.ts") return new Response(null,{status:404});
  const pass = await decode(env,url.searchParams.get("t") || "");
  if (pass?.kind !== "promo-ref-v1" || !pass.sid || !(await sessionCall(env,pass.sid,"/check")).ok) {
    return new Response(null,{status:401});
  }
  return snapPromoSignal(req,pass.exp);
}

async function snapPromoWeb(env, session, origin, sign) {
  const t = await sign(env, {kind:"promo-ref-v1",sid:session.sid,exp:session.exp});
  return Response.json({url:origin+snapPromoPath+"canal.m3u8?t="+encodeURIComponent(t)},
    {headers:{"Cache-Control":"no-store","Access-Control-Allow-Origin":"*"}});
}

export {snapPromoList, snapPromoLocal, snapPromoPath, snapPromoRoute, snapPromoWeb, snapPromoWarmup};
