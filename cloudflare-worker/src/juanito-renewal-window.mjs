const renewServer = 'snap-expiry-notice-v1';
const renewJuan = 'be5f1fc0-d772-4683-9c6f-2bcdee5a4e70';

export const renewalDateOptions = {
  timeZone: 'America/Chicago', day: 'numeric', month: 'short', hour: 'numeric',
  minute: '2-digit', timeZoneName: 'short',
};
const renewExpiryDisplay = new Intl.DateTimeFormat('es-US', renewalDateOptions);

export function renewDue(user, now = Date.now()) {
  const end = Number(user?.expiresAt);
  return !!user?.permissions?.tv && Number.isSafeInteger(end) &&
    end > now && end - now <= 36 * 60 * 60 * 1000;
}

export function renewalAccessPermitted(user, uid) {
  return !!user && user.id === uid && user.status === 'active' &&
    user.resellerBridge?.accountId === renewJuan && renewDue(user);
}

export async function renewCatalog(auth, deps, action, params, base) {
  const categories = action === 'get_live_categories';
  if ((!categories && action !== 'get_live_streams') || !renewDue(auth.user)) return;

  // The private directory rechecks the current username, user ID, reseller and expiry.
  // Own-account catalog requests continue normally if that optional check fails.
  let ready;
  try {
    const response = await auth.user.renewCall('ready');
    if (!response.ok) return;
    ready = await response.json();
  } catch {
    return;
  }
  if (ready?.ready !== true || ready.expiresAt !== Number(auth.user.expiresAt)) return;

  const [categoryId] = await deps.register([{kind:'live_category', server:renewServer, upstreamId:'1'}]);
  const category = String(categoryId);
  const selected = params.get('category_id');
  let notice;
  if (categories) {
    const expiry = renewExpiryDisplay.format(ready.expiresAt);
    notice = {category_id:category, category_name:'⚠ Tu servicio vence el ' + expiry, parent_id:0};
  } else {
    if (selected && selected !== category) return;
    const [id] = await deps.register([{kind:'live', server:renewServer, upstreamId:'1', ext:'ts'}]);
    notice = {
      num:1, name:'Cómo renovar', stream_type:'live', stream_id:id, stream_icon:'',
      epg_channel_id:'', added:'0', category_id:category, category_ids:[category],
      custom_sid:'', tv_archive:0, tv_archive_duration:0, container_extension:'ts',
      direct_source:base + '/live/' + encodeURIComponent(auth.username) + '/' +
        encodeURIComponent(auth.password) + '/' + id + '.ts',
    };
    if (selected === category) return deps.json([notice]);
  }
  const send = deps.json;
  const key = categories ? 'category_id' : 'stream_id';
  deps.json = (data, status) => {
    if (!Array.isArray(data)) return send(data, status);
    const rest = data.filter(row => String(row?.[key]) !== String(notice[key]));
    return send([notice, ...rest], status);
  };
}
