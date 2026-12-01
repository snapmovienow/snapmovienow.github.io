import {pathToFileURL} from 'node:url';
import {earlyRenewalMedia} from '../cloudflare-worker/src/juanito-renewal-media.mjs';
import {renewDue, renewalAccessPermitted, renewCatalog, renewalDateOptions} from '../cloudflare-worker/src/juanito-renewal-window.mjs';

// Literal edits to the already-deployed renewal catalog, preserving its registry IDs and media.
// The private publisher separately verifies the active version and one match per edit.
const previousWindow = `const renewDate=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Chicago",year:"numeric",month:"2-digit",day:"2-digit"});
function renewDue(user,now=Date.now()){
 const end=Number(user?.expiresAt);
 return !!user?.permissions?.tv && Number.isSafeInteger(end) && end>now && end-now<26*3600000 && renewDate.format(now)===renewDate.format(end);
}`;
const previousCatalog = `async function renewCatalog(auth,deps,action,params,base){
 if(!renewDue(auth.user)||!["get_live_categories","get_live_streams"].includes(action))return;
 const category=String((await deps.register([{kind:"live_category",server:renewServer,upstreamId:"1"}]))[0]);
 let insert;
 if(action==="get_live_categories")insert={category_id:category,category_name:"⚠ Tu servicio vence hoy",parent_id:0};
 else{
  const selected=params.get("category_id");
  if(selected&&selected!==category)return;
  const result=await auth.user.renewCall("ready");
  if(!result.ok)return selected===category?deps.json([]):undefined;
  if((await result.json()).ready){
   const id=(await deps.register([{kind:"live",server:renewServer,upstreamId:"1",ext:"ts"}]))[0];
   insert={num:1,name:"Cómo renovar",stream_type:"live",stream_id:id,stream_icon:"",epg_channel_id:"",added:"0",category_id:category,category_ids:[category],custom_sid:"",tv_archive:0,tv_archive_duration:0,container_extension:"ts",direct_source:base+"/live/"+encodeURIComponent(auth.username)+"/"+encodeURIComponent(auth.password)+"/"+id+".ts"};
  }
  if(selected===category)return deps.json(insert?[insert]:[]);
 }
 if(insert){const send=deps.json;deps.json=(data,status)=>send(Array.isArray(data)?[insert,...data]:data,status)}
}`;

const earlyMediaBody = earlyRenewalMedia.toString().split('\n').slice(1, -1).join('\n');

export const renewalReplacements = [
  {find:previousWindow, replace:previousWindow.split('\n')[0] + '\nconst renewExpiryDisplay = new Intl.DateTimeFormat("es-US", ' + JSON.stringify(renewalDateOptions) + ');\n' + renewDue.toString() + '\n' + renewalAccessPermitted.toString()},
  {find:previousCatalog, replace:renewCatalog.toString()},
  {find:'  if(!u||u.id!==b.uid||u.status!=="active"||!renewDue(u)||u.resellerBridge?.accountId!==renewJuan)return renewResponse({ready:false},op==="media"?404:200);\n' + "  const cfg=await tx.get(key);\n  if(op===\"ready\")return renewResponse({ready:true});", replace:'  if(!renewalAccessPermitted(u,b.uid))return renewResponse({ready:false},op==="media"?404:200);\n' + "  if(op===\"ready\")return renewResponse({ready:true,expiresAt:Number(u.expiresAt)});\n  const cfg=await tx.get(key);" + '\n' + earlyMediaBody},
  {find:'message:"Tu servicio vence hoy. Escríbeme por WhatsApp para renovar."', replace:'message:"Tu servicio está próximo a vencer. Escríbeme por WhatsApp para renovar."'},
];

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(renewalReplacements));
}
