import {playbackErrorCode} from './playback-outcomes.mjs';

// Provide an outcome for a single verified line. No titles, notes, device data,
// addresses, source IDs, account credentials or raw history leave storage.
export function liveRepairHealth(sql,user,now=Date.now()){
 const since=now-48*3600000;
 const stamp=t=>Number.isSafeInteger(t)&&t>0&&t<=now?t:null;
 const health={compatibility:user.liveCatalogCompatibility===true,requestedAt:stamp(user.liveRefreshAt),list:null,error:null,play:null};
 if(!sql||!user.id||!user.resellerBridge)return health;
 try{
  const row=sql.exec("SELECT data FROM smn_support_lists WHERE user_id=? AND content_type='live' AND requested_at>=?",user.id,since).toArray()[0];
  const item=row&&JSON.parse(row.data);
  if(item&&stamp(item.lastRequestedAt)&&item.lastRequestedAt>=since)health.list={
   at:item.lastRequestedAt,respondedAt:stamp(item.lastRespondedAt),
   http:Number.isInteger(item.httpStatus)?item.httpStatus:null,
   items:Number.isSafeInteger(item.itemCount)?item.itemCount:null,
   full:item.selection==='all',xtream:item.access==='xtream'
  };
 }catch{}
 try{
  const event=sql.exec("SELECT data FROM smn_support_incidents WHERE user_id=? AND last_seen_at>=? AND json_extract(data,'$.contentType')='live' AND json_extract(data,'$.type') IN ('catalog','playback') ORDER BY last_seen_at DESC LIMIT 1",user.id,since).toArray()[0];
  const item=event&&JSON.parse(event.data);
  if(item&&stamp(item.lastSeenAt))health.error={at:item.lastSeenAt,playback:item.type==='playback',code:playbackErrorCode(item.code)||null,http:Number.isInteger(item.httpStatus)?item.httpStatus:null};
 }catch{}
 try{
  const {accountId,lineId}=user.resellerBridge;
  const last=sql.exec("SELECT started_at,last_seen_at,json_extract(data,'$.trafficObserved') AS traffic FROM smn_client_history WHERE account_id=? AND line_id=? AND username=? AND kind='playback' AND started_at>=? AND json_extract(data,'$.type')='live' ORDER BY started_at DESC LIMIT 1",accountId,lineId,user.username,since).toArray()[0];
  if(last&&stamp(last.started_at))health.play={at:last.started_at,seenAt:stamp(last.last_seen_at),traffic:last.traffic===1};
 }catch{}
 return health;
}

// Private signed inspection of known reseller lines. Never return credentials.
export async function resellerIntegrity(store,b){
 const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,80}$/.test(x);
 if(!id(b.accountId)||!Array.isArray(b.lines)||!b.lines.length||b.lines.length>100||b.lines.some(x=>!id(x.lineId)||!/^[a-z0-9_.@!-]{3,80}$/.test(x.username||''))||new Set(b.lines.map(x=>x.lineId)).size!==b.lines.length)return Response.json({error:'bridge_input'},{status:400});
 const lines=[];
 for(const x of b.lines){
  const u=await store.get('user:'+x.username),receipt=await store.get('reseller-line:'+b.accountId+':'+x.lineId),adoption=await store.get('native-adoption:'+b.accountId+':'+x.username);
  const owned=u?.resellerBridge?.accountId===b.accountId&&u.resellerBridge.lineId===x.lineId;
  const single=owned&&b.lines.length===1;
  const aligned=single&&u.status==='active'&&String(u.username).trim().toLowerCase()===x.username&&receipt?.username===x.username&&!receipt.revoked;
  lines.push({...x,...(single?{liveHealth:aligned?liveRepairHealth(store.sql,u):{state:'not_synced'}}:{}),state:u?(owned?'present':'conflict'):'missing',version:receipt?.username===x.username?receipt.version:null,recoverableNative:!u&&adoption?.lineId===x.lineId&&typeof adoption.sourceHash==='string',...(owned?{status:u.status,expiresAt:u.expiresAt,permissions:u.permissions,native:u.resellerBridge.native===true,...(u.resellerBridge.native&&adoption?.lineId===x.lineId?{originalIdentityMatches:u.id===adoption.original?.id}:{})}:{})});
 }
 const events=(await store.get('security-audit')||[]).filter(x=>['backup_restored','user_deleted','reseller_line_applied','reseller_native_recovered'].includes(x.action)).slice(-12).map(x=>({at:x.at,action:x.action}));
 return Response.json({ok:true,checkedAt:Date.now(),lines,events});
}
