import {mountAdminBoxPanel} from './admin-boxpanel.js?v=2';
import {mountAdminSupport} from './admin-support.js?v=client-support-1';
import {mountAdminExclusive} from './admin-exclusive.js?v=episode-check-1';
import {mountAdminSeries} from './admin-series.js?v=static-forms-1';
import {mountAdminSecurity} from './admin-security.js?v=static-forms-1';
import {mountAdminOperations} from './admin-operations.js?v=43.4';
import {mountAdminAlerts} from './admin-alerts.js?v=static-forms-1';
import {mountAdminCapacity} from './admin-capacity.js?v=static-forms-1';
import {mountAdminLiveProcessing} from './admin-live-processing.js?v=static-forms-1';
import {renderUserCards} from './admin-users.js?v=client-support-1';

import {createProviderView} from "./admin-provider-view.js?v=monitor-status-1";
const API=(globalThis.SMNConfig?.api||'https://api.snaptvnow.com')+'/admin';let adminGeneration=0;let token=sessionStorage.getItem('smn_admin_token'),users=[],creating=true;const $=id=>document.getElementById(id);const errors={reseller_archive_required:'Esta cuenta pertenece a un reseller. Archívala desde Panel admin reseller para retirarla sin desconectar una línea activa.',owner_launch_limited:'Espera un minuto antes de volver a abrir el panel reseller.',invalid_comments:'Los comentarios deben tener como máximo 2000 caracteres.',alerts_paused:'Activa la vigilancia antes de enviar una prueba.',invalid_alert_settings:'La configuración de avisos no es válida.',invalid_alert_email:'Escribe un correo de destino y un remitente válidos.',invalid_alert_key:'La clave de Resend no tiene un formato válido.',alert_key_required:'Guarda la clave de envío antes de activar el correo.',alert_test_limited:'Ya se solicitó una prueba. Espera diez minutos antes de enviar otra.',monitor_unavailable:'La vigilancia estará disponible al actualizar el servidor.',recovery_failed:'El ensayo no pudo comprobar la recuperación. Los datos actuales se conservan.',recovery_in_progress:'Ya hay un ensayo en curso. Actualiza el estado en unos momentos.',recovery_unavailable:'El ensayo estará disponible al actualizar el servidor.',backup_in_progress:'Ya hay una copia en curso. Actualiza el estado en unos momentos.',backup_changed:'La copia cambió durante la verificación. Selecciónala y verifica de nuevo.',backup_failed:'No se pudo crear la copia. La última copia guardada se conserva.',mfa_not_enabled:'Primero activa el segundo factor.',mfa_authenticator_required:'Para renovar los códigos utiliza los seis dígitos de Google Authenticator.',mfa_required:'Escribe el código del autenticador o un código de recuperación.',mfa_invalid:'Código incorrecto o ya utilizado. Usa el siguiente código del autenticador o uno de recuperación.',mfa_setup_expired:'La configuración venció. Iníciala de nuevo.',password_unchanged:'Elige una contraseña nueva diferente de la actual.',mfa_already_enabled:'El segundo factor ya está activado.',invalid_backup:'La copia no pertenece a este servidor, está dañada o tiene un formato incompatible.',restore_confirmation_required:'Escribe RESTAURAR para confirmar esta copia.',backup_too_large:'La copia excede el tamaño permitido.',invalid_server_url:'Usa una URL pública HTTP o HTTPS sin usuario, contraseña ni parámetros. Para una cuenta individual introduce solo servidor y puerto.',content_disabled:'Contenido deshabilitado para esta cuenta.',provider_unavailable:'No se pudo validar este servidor. La conexión anterior se conserva.',admin_required:'La sesión del administrador terminó.',setup_denied:'Configura una clave de activación válida en Cloudflare.',already_configured:'El administrador ya está creado.',invalid_credentials:'Usuario o contraseña incorrectos.',try_later:'Demasiados intentos. Espera 15 minutos.',username_exists:'Ese usuario ya existe.',password_length:'La contraseña debe tener entre 12 y 256 caracteres.',invalid_username:'Usa de 3 a 80 letras, números, punto, guion, @ o guion bajo.',invalid_expiry:'El vencimiento debe estar en el futuro.',xtream_disabled:'El acceso Xtream está deshabilitado.',invalid_setting:'La configuración no es válida.',provider_invalid:'CCF no confirmó una cuenta activa.',admin_unavailable:'No se pudo completar la operación del panel. Intenta nuevamente.',panel_invalid:'El panel CCF rechazó el inicio de sesión.',panel_unavailable:'No se pudo consultar el panel CCF. Intenta nuevamente.',panel_no_active_lines:'El panel no devolvió cuentas activas.',panel_format_changed:'Cambió el formato del panel CCF; es necesario actualizar el conector.',edit_conflict:'Otro cambio modificó la cuenta. Actualiza e inténtalo de nuevo.'};
function notice(s){$('notice').textContent=s}async function api(action,data={}){const generation=adminGeneration;try{const result=await SMNConnection.requestJSON(API,{method:'POST',headers:{'content-type':'application/json'},credentials:globalThis.SMNConfig?.cookieMode?'include':'omit',body:JSON.stringify({action,access_token:token==='cookie'?undefined:token,browser_cookie:globalThis.SMNConfig?.cookieMode,...data}),signal:AbortSignal.timeout(action==='xtream-series-check'?120000:60000)});if(generation!==adminGeneration)throw Error('session_changed');if(action==='provider-dashboard')ccfStatus(result);return result}catch(error){if(generation===adminGeneration&&error.status===401&&error.message==='admin_required'){token=null;sessionStorage.removeItem('smn_admin_token');showLogin()}error.code=error.code||error.message;error.message=SMNConnection.message(error,errors[error.message]||'No se pudo completar la operación'+(error.status?' (HTTP '+error.status+')':'')+'.');throw error}}
function showLogin(){clearCCF();adminGeneration++;users=[];supportView.clear();$('rows').replaceChildren();if($('editor').open)$('editor').close();$('userForm').reset();providerView.clear();securityView.clear();operationsView.clear();alertsView.clear();capacityView.clear();seriesView.clear();exclusiveView.clear();boxpanelView.clear();liveProcessingView.clear();$('dashboard').classList.add('hidden');$('login').classList.remove('hidden')}function showDashboard(){$('setup').classList.add('hidden');$('login').classList.add('hidden');$('dashboard').classList.remove('hidden')}
const supportView=mountAdminSupport({api,notice,container:document.body});
const providerView=createProviderView({document,api,notice,onInventory:snapshot=>capacityView.setInventory(snapshot)});
const securityView=mountAdminSecurity({api,notice,container:document.querySelector('#dashboard .grid'),onRestored:refresh,onFactorEnabled:()=>{adminGeneration++;token=null;sessionStorage.removeItem('smn_admin_token')},onSessionChanged:()=>{token=null;sessionStorage.removeItem('smn_admin_token');showLogin()}});
const operationsView=mountAdminOperations({api,notice,container:document.querySelector('#dashboard .grid')});
const alertsView=mountAdminAlerts({api,notice,container:document.querySelector('#dashboard .grid')});
const capacityView=mountAdminCapacity({container:document.querySelector('#dashboard .grid')});
const liveProcessingView=mountAdminLiveProcessing({api,container:document.querySelector('#dashboard .grid')});$('openLiveProcessing').onclick=()=>liveProcessingView.focus();
const seriesView=mountAdminSeries({api,container:$('xtreamSection')});
const exclusiveView=mountAdminExclusive({api,notice,container:$('dashboard')});$('openExclusives').onclick=()=>exclusiveView.focus();
const boxpanelView=mountAdminBoxPanel({api,container:$('dashboard')});$('openBoxPanel').onclick=()=>boxpanelView.focus();
function fields(form){return Object.fromEntries(new FormData(form))}async function submit(form,fn){const buttons=[...form.querySelectorAll('button'),...document.querySelectorAll('button[form="'+form.id+'"]'),...(form.id==='userForm'?[$('editorClose')]:[])];buttons.forEach(button=>button.disabled=true);form.dataset.submitting='true';try{await fn()}catch(e){notice(e.message)}finally{buttons.forEach(button=>button.disabled=false);delete form.dataset.submitting}}
$('setupForm').onsubmit=e=>{e.preventDefault();submit(e.target,async()=>{await api('setup',fields(e.target));e.target.reset();$('setup').classList.add('hidden');$('login').classList.remove('hidden');notice('Administrador creado. Inicia sesión.')})};
$('loginForm').onsubmit=e=>{e.preventDefault();submit(e.target,async()=>{const d=await api('login',fields(e.target));token=d.access_token||(globalThis.SMNConfig?.cookieMode?'cookie':null);sessionStorage.setItem('smn_admin_token',token);e.target.reset();showDashboard();await refresh();notice('Sesión iniciada.')})};
$('providerForm').onsubmit=e=>{e.preventDefault();submit(e.target,async()=>{await api('provider-save',fields(e.target));resetConnection();await refresh();notice('Conexión agregada o actualizada. Se conservan los paneles anteriores.')})};
async function refresh(){const [list,info,connections,xtream]=await Promise.all([api('users'),api('overview'),api('connections'),api('xtream-settings')]);renderXtream(xtream);renderConnections(connections);mountCCF();users=list;seriesView.setUsers(users);render();$('providerStatus').textContent=info.provider?(info.provider.mode==='panel'?(info.provider.sourceCount||1)+' conexiones guardadas · '+info.provider.activeAccounts+' cuentas utilizables':'Cuenta conectada: '+info.provider.username)+' · '+info.connections+' / '+info.provider.maxConnections+' reproducciones / plazas totales':'Todavía no hay servidores conectados.';$('summary').textContent=users.length+' usuarios · '+users.filter(u=>u.status==='active'&&(!u.expiresAt||u.expiresAt>Date.now())).length+' activos · '+users.filter(u=>u.status==='suspended').length+' suspendidos.';await providerView.load(false);await Promise.all([securityView.refresh(),operationsView.refresh(),alertsView.refresh(),exclusiveView.refresh()])}
function render(){renderUserCards({document,container:$('rows'),users,query:$('filter').value,edit,toggle,remove,notice,support:user=>supportView.open(user),permissions:async(user,key,enabled)=>{await api('save',{...user,create:false,permissions:{...(user.permissions||{movies:true,series:true,tv:true}),[key]:enabled}});await refresh();notice('Permisos guardados. El usuario debe iniciar sesión nuevamente.')}})}
function edit(u){creating=!u;const f=$('userForm');f.reset();f.elements.username.value=u?.username||'';f.elements.username.readOnly=!!u;f.elements.name.value=u?.name||'';f.elements.comments.value=u?.comments||'';f.dataset.updatedAt=u?.updatedAt?String(u.updatedAt):'';f.elements.status.value=u?.status||'active';for(const key of ['movies','series','tv','adults'])f.elements[key].checked=(u?.permissions||{movies:true,series:true,tv:true})[key]!==false;f.elements.password.required=!u;$('passwordHint').textContent=u?'Vacío: conserva la contraseña actual, que no se puede recuperar. La nueva es visible; mínimo 12 caracteres.':'La contraseña escrita es visible. Mínimo 12 caracteres.';if(u?.expiresAt){const d=new Date(u.expiresAt);f.elements.expiresAt.value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}f.dataset.originalExpiry=u?.expiresAt?String(u.expiresAt):'';f.dataset.expiryValue=f.elements.expiresAt.value;$('editorTitle').textContent=u?'Editar usuario':'Crear usuario';$('editor').showModal()}
$('userForm').onsubmit=e=>{e.preventDefault();submit(e.target,async()=>{const b=fields(e.target);if(e.target.dataset?.updatedAt)b.updatedAt=Number(e.target.dataset.updatedAt);b.permissions=Object.fromEntries(['movies','series','tv','adults'].map(key=>[key,e.target.elements[key].checked]));delete b.movies;delete b.series;delete b.tv;delete b.adults;b.expiresAt=e.target.dataset&&b.expiresAt===e.target.dataset.expiryValue?(e.target.dataset.originalExpiry?Number(e.target.dataset.originalExpiry):null):b.expiresAt?new Date(b.expiresAt).getTime():null;b.create=creating;const saved=await api('save',b);$('editor').close();e.target.reset();await refresh();notice(creating?'Usuario creado. Ya puede entrar a SNAPMOVIENOW.':saved?.sessionsRevoked===false?'Datos del usuario guardados. Su reproducción y sesiones se conservan.':'Usuario actualizado; sus sesiones anteriores fueron revocadas.')})};
async function toggle(u){if(u.expiresAt&&u.expiresAt<=Date.now()&&u.status==='suspended'){edit(u);notice('Actualiza también el vencimiento para activar esta cuenta.');return}await api('save',{...u,status:u.status==='active'?'suspended':'active',create:false});await refresh();notice('Estado actualizado y sesiones revocadas.')}
async function remove(u){if(!confirm('¿Borrar permanentemente la cuenta '+u.username+' y revocar su acceso?'))return;await api('delete',{username:u.username});await refresh();notice('Cuenta borrada y acceso revocado.')}
function resetConnection(){const form=$('providerForm');form.reset();form.elements.source.value='';form.elements.password.required=true;form.elements.password.placeholder='';form.elements.url.value='http://ccf.center:8444/NYzkggyG/'}
function renderConnections(items){const box=$('connections');box.replaceChildren();for(const item of items){const card=document.createElement('article');card.style.cssText='border:1px solid var(--line);padding:14px;border-radius:10px;margin-bottom:12px';const title=document.createElement('strong');title.textContent=item.name;const address=document.createElement('p');address.textContent=item.url;address.style.overflowWrap='anywhere';const edit=document.createElement('button');edit.type='button';edit.className='secondary';edit.textContent='Editar';edit.onclick=()=>{const f=$('providerForm');f.elements.source.value=item.source;for(const key of ['name','url','origin','mode','username'])f.elements[key].value=item[key]||'';f.elements.password.value='';f.elements.password.required=false;f.elements.password.placeholder='Vacío: conservar contraseña';f.scrollIntoView({behavior:'smooth',block:'center'})};const remove=document.createElement('button');remove.type='button';remove.className='danger';remove.textContent='Retirar';remove.onclick=async()=>{if(!confirm('¿Retirar la conexión '+item.name+'? Podrás agregarla de nuevo. Las reproducciones que dependan de ella terminarán.'))return;try{await api('provider-remove',{source:item.source});resetConnection();await refresh();notice('Conexión retirada.')}catch(e){notice(e.message)}};card.append(title,address,edit,document.createTextNode(' '),remove);box.append(card)}}
function renderXtream(settings){$('xtreamEnabled').checked=settings.enabled;$('xtreamUrl').value=settings.url;$('xtreamPort').value=settings.port;$('xtreamStatus').textContent=settings.enabled?'Acceso Xtream habilitado. Los clientes utilizan sus propias cuentas de este panel.':'Acceso Xtream deshabilitado.'}
$('xtreamEnabled').onchange=async e=>{const check=e.target,enabled=check.checked;check.disabled=true;try{renderXtream(await api('xtream-save',{enabled}));notice(enabled?'Acceso Xtream habilitado.':'Acceso Xtream deshabilitado; sus reproducciones anteriores se revocaron.')}catch(error){check.checked=!enabled;notice(error.message)}finally{check.disabled=false}};
$('copyXtream').onclick=async()=>{try{await navigator.clipboard.writeText($('xtreamUrl').value);notice('URL copiada. Pégala completa en el campo URL de Smarters.')}catch{$('xtreamUrl').focus();$('xtreamUrl').select();notice('Mantén pulsada la URL seleccionada y elige Copiar.')}};
$('checkAPI').onclick=async e=>{e.target.disabled=true;$('apiDiagnosis').textContent='Comprobando…';try{const result=await SMNConnection.check(new URL(API).origin);$('apiDiagnosis').textContent='Servidor accesible · versión '+result.version+' · '+result.elapsedMs+' ms · acceso Xtream protegido.'+(result.diagnosticStatus==='degraded'?' Diagnósticos internos incompletos; no confirma recuperación.':result.diagnosticStatus==='unknown'?' Diagnósticos internos sin verificar.':' Lectura de diagnósticos internos completa; conserva el estado de cada muestra.')+' Comprobado: '+result.checkedAt+'. Referencia: '+(result.rayId||result.requestId||'no disponible')+'. Esta prueba no valida las señales del proveedor.'}catch(error){$('apiDiagnosis').textContent=SMNConnection.message(error,'No se pudo completar el diagnóstico.')}finally{e.target.disabled=false}};
$('checkXtream').onclick=async e=>{e.target.disabled=true;try{const result=await api('xtream-check');$('xtreamStatus').textContent=result.compatible?(result.enabled?'La interfaz Xtream responde correctamente. La reproducción necesita una cuenta activa del proveedor.':'La interfaz responde, pero el acceso Xtream está deshabilitado.'):'La interfaz Xtream no respondió como se esperaba.'}catch(error){notice(error.message)}finally{e.target.disabled=false}};
$('cancelConnection').onclick=resetConnection;$('providerForm').elements.mode.onchange=e=>{if(!$('providerForm').elements.source.value)$('providerForm').elements.url.value=e.target.value==='panel'?'http://ccf.center:8444/NYzkggyG/':'http://ccf.center:8444'};
$('newUser').onclick=()=>edit();$('cancel').onclick=()=>$('editor').close();$('editorClose').onclick=()=>$('editor').close();$('editor').addEventListener('close',()=>{$('userForm').reset()});$('editor').addEventListener('cancel',event=>{if($('userForm').dataset.submitting)event.preventDefault()});$('filter').oninput=render;$('refresh').onclick=()=>refresh().catch(e=>notice(e.message));$('exit').onclick=async()=>{const closing=api('logout').catch(()=>{});token=null;sessionStorage.removeItem('smn_admin_token');users=[];$('rows').replaceChildren();showLogin();notice('Sesión cerrada.');await closing};
setInterval(()=>{if(token&&!document.hidden&&!$('dashboard').classList.contains('hidden')){providerView.load(false);alertsView.refresh().catch(e=>notice(e.message))}},30000);
(async()=>{try{const s=await api('status');if(!s.configured){$('login').classList.add('hidden');$('setup').classList.remove('hidden');if(!s.setupAvailable)notice('Falta configurar ADMIN_SETUP_SECRET en Cloudflare para activar este panel.')}else if(token){showDashboard();await refresh()}}catch(e){notice(e.message)}})();

$('openResellerAdmin').onclick=async()=>{const button=$('openResellerAdmin');button.disabled=true;notice('Comprobando acceso al panel reseller…');try{const result=await api('reseller-admin-launch'),url=new URL(result.url);if(result.ok!==true||url.origin!=='https://api.snaptvnow.com'||url.pathname!=='/owner-panel/enter'||!url.searchParams.get('code'))throw Error('No se pudo verificar el acceso.');location.assign(url.href);}catch(e){notice(e.message);}finally{button.disabled=false;}};

function clearCCF(){
 const el=$('ccfBatch');
 if(el){el.querySelector('textarea').value='';el.remove()}
}
async function importCCF(raw,call,valid,report){
 const lines=raw.split(/\r\n?|\n/),seen=new Set(),result=[];
 const [list,inventory]=await Promise.all([call('connections'),call('provider-dashboard',{refresh:false})]);
 if(!Array.isArray(list)||!Array.isArray(inventory.accounts))throw Error('inventory');
 for(const row of [...list.filter(x=>x.mode==='single'),...inventory.accounts])
   if(row.username)seen.add(row.username.trim().toLowerCase());
 let added=0,skipped=0,failed=0;
 for(const [i,line] of lines.entries()){
   if(!valid())return;
   if(!line.trim())continue;
   const match=ccfEntry(line),username=match?.[1].trim(),key=username?.toLowerCase();
   let state;
   if(!username||!match[2].trim()||/[\x00-\x1f]/.test(match[2])||/[\s/]/.test(username)){
    failed++;state='Revisa el formato';
   }else if(seen.has(key)){
    skipped++;state='Omitida por coincidencia de usuario';
   }else{
    seen.add(key);
    report('Comprobando fila '+(i+1)+'…');
    try{
     const saved=await call('provider-save',{mode:'single',username,password:match[2]});
     if(saved?.ok!==true)throw Error();
     added++;state='Guardada';
    }catch(e){
     if(!valid())return;
     failed++;state='Sin confirmar. Revisa la lista antes de repetir';
     if([401,403,429].includes(e.status)){result.push('Fila '+(i+1)+' · '+state);result.push('Carga detenida. Revisa el acceso o intenta más tarde.');break}
    }
   }
   result.push('Fila '+(i+1)+' · '+state);
 }
 if(valid())report('Guardadas '+added+' · Omitidas '+skipped+' · Por revisar '+failed+'\n'+result.join('\n'));
}
function mountCCF(){
 if($('ccfBatch'))return;
 const box=document.createElement('section');
 box.id='ccfBatch';
 box.innerHTML='<h2>Fuentes CCF</h2><button type="button" id="ccfRefresh" class="secondary">Actualizar cupos y fechas</button><div id="ccfInventory"></div><p>Agrega cuentas individuales al DNS. Cada una aporta hasta 3 conexiones simultáneas, según disponibilidad.</p><label>Una cuenta por línea · usuario:contraseña o enlace M3U de CCF<textarea rows="5" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" translate="no" placeholder="Pega aquí las cuentas" style="display:block;width:100%;box-sizing:border-box;font-size:16px;background:#101b26;color:white;border:1px solid #64808a;border-radius:10px;padding:12px;margin:10px 0;-webkit-text-security:disc"></textarea></label><div class="toolbar"><button type="button">Comprobar y agregar</button><button type="button" class="secondary">Limpiar</button></div><p role="status" style="white-space:pre-line;max-height:16rem;overflow:auto"></p>';
 $('providerStatus').closest('section').before(box);
 const input=box.querySelector('textarea'),[update,add,clear]=box.querySelectorAll('button'),out=box.querySelector('[role=status]');
 update.onclick=async()=>{update.disabled=true;try{await providerView.load(true)}finally{update.disabled=false}};
 clear.onclick=()=>{input.value='';out.textContent=''};
 add.onclick=async()=>{
  if(!input.value.trim()){out.textContent='Pega al menos una cuenta.';return}
  const generation=adminGeneration,valid=()=>generation===adminGeneration&&box.isConnected;
  const raw=input.value;input.value='';add.disabled=clear.disabled=input.disabled=true;
  out.textContent='Revisando cuentas existentes…';
  try{
   await importCCF(raw,api,valid,msg=>{if(valid())out.textContent=msg});
   if(valid())try{await refresh()}catch{out.textContent+='\nActualiza el panel para consultar los cupos.'}
  }catch{if(valid())out.textContent='No se pudo comprobar el inventario. Revisa las conexiones antes de volver a pegar el lote.'}
  finally{add.disabled=clear.disabled=input.disabled=false}
 };
}

function ccfEntry(line){
 if(!/^https?:\/\//i.test(line.trim()))return /^([^:\t]+)[:\t](.+)$/.exec(line);
 try{
  const u=new URL(line.trim());
  if(u.host!=='ccf.center:8444'||!/^\/+get\.php$/.test(u.pathname)||u.username||u.password)return null;
  const p=u.searchParams;
  if(p.getAll('username').length!==1||p.getAll('password').length!==1)return null;
  return [null,p.get('username'),p.get('password')];
 }catch{return null}
}
function ccfExpiry(ts,now){
 if(!Number.isFinite(ts)||ts<=0||ts>8640000000000000)return ['Sin fecha confirmada','#cbd5e1'];
 const left=ts-now,days=Math.ceil(left/86400000);
 const label=left<=0?'Vencida':left<86400000?'Menos de 1 día':days+' día'+(days===1?'':'s')+' restantes';
 return [new Date(ts).toLocaleString('es-US',{dateStyle:'short',timeStyle:'short',timeZone:'America/Chicago'})+' · '+label,days<=2?'#ff9090':days<=7?'#ffda78':'#63ebbb'];
}
function ccfGroups(data){
 const groups=[[],[],[]];
 for(const row of data.accounts){
  const src=row.sources||[],manual=src.find(s=>s.source?.startsWith('single:')&&row.server==='ccf'),panel=src.find(s=>s.source?.startsWith('panel:'));
  const selected=manual||panel||src[0];
  groups[manual?0:panel?1:2].push({...row,expiresAt:selected?.expiresAt,shared:!!(manual&&panel),originName:selected?.name});
 }
 return groups;
}
function ccfStatus(data){
 const root=$('ccfInventory');if(!root||!Array.isArray(data?.accounts))return;
 const now=data.generatedAt||Date.now(),groups=ccfGroups(data);
 const el=(tag,msg)=>{const e=document.createElement(tag);e.textContent=msg;return e};
 const summary=rows=>{
  const sum=k=>rows.reduce((n,r)=>n+(Number(r[k])||0),0);
  return rows.length+' cuentas · '+sum('available')+' libres · '+sum('reported')+' ocupados según proveedor · '+sum('reserved')+' reservas SNAP';
 };
 const open=new Set([...root.querySelectorAll('details[open]')].map(x=>x.dataset.group));
 const first=!root.childElementCount,scroll=[...root.querySelectorAll('details')].map(b=>b.lastElementChild.scrollTop);
 root.replaceChildren(el('h3','Total general'),el('strong',summary(data.accounts)),el('p',(data.stale||data.refreshError?'Datos guardados, verifica el inventario. ':'')+'Hora de Wichita · '+new Date(now).toLocaleTimeString('es-US',{timeZone:'America/Chicago'})+'. Las reservas pueden estar incluidas en el uso reportado. Se descuentan por precaución.'));
 groups.forEach((rows,i)=>{
  if(i===2&&!rows.length)return;
  const block=document.createElement('details');block.dataset.group=String(i);block.open=first?i===0:open.has(String(i));
  block.style.cssText='margin:12px 0;padding:12px;background:#101b26;color:white;border-radius:12px;overflow-wrap:anywhere';
  const head=el('summary',['Manuales CCF','Paneles existentes','Otras fuentes'][i]);head.style.cursor='pointer';
  head.append(el('p',summary(rows)));block.append(head);
  const list=document.createElement('div');list.style.cssText='max-height:55vh;overflow:auto';list.scrollTop=0;
  function draw(){
   if(!block.open||list.childElementCount)return;
   for(const r of rows.sort((a,b)=>(a.expiresAt||Infinity)-(b.expiresAt||Infinity))){
    const card=document.createElement('article');card.style.cssText='padding:12px 0;border-top:1px solid #37505c';
    const [when,color]=ccfExpiry(r.expiresAt,now),expiry=el('div',when);
    expiry.style.color=color;
    const state=({expired:'Vencida',suspended:'Suspendida',unavailable:'No disponible',active:r.eligible?'Activa':'Sin asignación'})[r.status]||'Sin confirmar';
    card.append(el('strong',r.username+' · '+state),el('div',r.available+' libres · '+r.reported+' ocupados · '+r.reserved+' reservas · Límite '+r.maxConnections),expiry);
    if(i&&r.originName)card.append(el('small',r.originName));
    if(r.shared)card.append(el('small','También en panel · contabilizada solo en manuales'));
    list.append(card);
   }
  }
  block.append(list);block.ontoggle=draw;root.append(block);draw();list.scrollTop=scroll[i]||0;
 });
 root.append(el('small','Rojo hasta 2 días o vencida · Amarillo hasta 7 días · Verde más de 7 días · Gris sin fecha'));
}
