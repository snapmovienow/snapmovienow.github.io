import assert from 'node:assert/strict';import fs from 'node:fs';import http from 'node:http';import path from 'node:path';import {chromium} from 'playwright';
const root=process.cwd(),errors=[],requests=[];let browser;const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname,file=path.join(root,pathname==='/'?'index.html':pathname.slice(1));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);res.end();return}res.setHeader('content-type',file.endsWith('.html')?'text/html':file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.svg')?'image/svg+xml':'text/plain');res.end(fs.readFileSync(file))});
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,...(process.env.SMN_BROWSER_EXECUTABLE?{executablePath:process.env.SMN_BROWSER_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const context=await browser.newContext({viewport:{width:390,height:844}}),profile=new Map();let legacy=false,malformedCatalog=false,mfaEnabled=false,mfaError=null,backups=[],replacing=false,recoveryProof={status:"unknown"},inventoryStale=false,monitorFailure=false;
 await context.route('http://127.0.0.1:8787/**',async route=>{
  const request=route.request();if(request.method()==='OPTIONS'){await route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':base,'Access-Control-Allow-Methods':'POST,GET,OPTIONS','Access-Control-Allow-Headers':'content-type'}});return}
  const b=request.postDataJSON()||{},op=b.op||b.action;requests.push(op);let value=[];
  if(legacy&&['security-status','backup-list','playback-health','alerts-status'].includes(op)){await route.fulfill({status:403,contentType:'application/json',headers:{'Access-Control-Allow-Origin':base},body:JSON.stringify({error:'operation_not_allowed'})});return}
  if(op==='auth'||op==='session_info')value={user_info:{auth:1,username:'testuser'},access_token:'synthetic-ui-token',permissions:{movies:true,series:true,tv:true,adults:false},server_time:Date.now(),session_expires_at:Date.now()+3600000};
  if(op==='vod')value=[{stream_id:42,name:'Película de prueba',_server:'ccf'}];
  if(malformedCatalog){
   if(op==='vod')value=null;
   if(op==='series')value=[null,{series_id:7,name:'Serie disponible',_server:'ccf'},42];
   if(op==='live')value=[null,{stream_id:8,name:'Canal disponible',_server:'ccf'}];
   if(op==='live_categories')value={error:'invalid provider response'};
   if(op==='gnula_catalog')value={error:'provider unavailable'};
  }
  if(op==='vod_info')value={info:{plot:'Descripción de prueba'}};
  if(op==='profile_get')value={records:[...profile.values()]};
  if(op==='profile_patch'){for(const p of b.patches)profile.set(p.kind+':'+p.key,p);value={records:[...profile.values()]}}
  if(op==='exclusive-list')value={items:[],revision:1};
  if(op==='status')value={configured:true};if(op==='login')value={access_token:'synthetic-admin-token'};
  if(op==='users')value=[{username:'testuser',name:'Prueba',status:'active',permissions:{movies:true,series:true,tv:true,adults:false}}];
  if(op==='overview')value={provider:null,connections:0};if(op==='xtream-settings')value={enabled:true,url:'https://api.snaptvnow.com',port:'443'};
  if(op==='xtream-series-check'){assert.equal(b.username,'testuser');assert.equal(b.query,'El Halcón');value={results:[{name:'El Halcón (test)',publicId:20,httpStatus:200,state:'ready',episodes:8,seasons:[{number:1,episodes:8}]}]}}
  if(op==='provider-dashboard')value={sources:[],accounts:[],assignments:[],generatedAt:Date.now(),stale:inventoryStale,summary:{accounts:1,activeAccounts:1,totalCapacity:3,reported:0,reserved:1,available:2}};
  if(op==='security-status')value={mfaEnabled,recoveryRemaining:mfaEnabled?8:0,loginAlert:{available:true,last:{minimumCount:10,windowMinutes:5,detectedAt:Date.now()}}};if(op==='playback-health')value={groups:[],alerts:[]};
  if(op==='mfa-confirm'&&mfaError){await route.fulfill({status:401,contentType:'application/json',headers:{'Access-Control-Allow-Origin':base},body:JSON.stringify({error:mfaError})});return}
  if(op==='mfa-confirm'||op==='mfa-recovery-renew'){mfaEnabled=true;value={replaced:op==='mfa-confirm'&&replacing,recoveryCodes:Array.from({length:8},(_,i)=>(op==='mfa-recovery-renew'?'SYNTHETIC-NEW-':'SYNTHETIC-RECOVERY-')+i)}};
  if(op==='alerts-status'&&monitorFailure){await route.fulfill({status:503,contentType:'application/json',headers:{'Access-Control-Allow-Origin':base},body:JSON.stringify({error:'monitor_unavailable'})});return}
  if(op==='alerts-status'||op==='alerts-check')value={settings:{enabled:true,channel:'panel',to:'',from:'',keyConfigured:false},lastCheckedAt:Date.now(),monitorStale:false,monitorReadings:{providers:{status:'unavailable',received:0,expected:1,lastValidAt:Date.now()-300000},playback:{status:'empty',lastValidAt:Date.now()},backups:{status:'valid',lastValidAt:Date.now()},catalogReferences:{status:'empty',lastValidAt:Date.now()}},incidents:[{id:'synthetic-outage',key:'provider:synthetic',kind:'provider',title:'Proveedor sin respuesta o sin cuentas activas',detail:'Proveedor 1',status:'open',openedAt:Date.now()}],history:[{id:'synthetic-notice',createdAt:Date.now(),changes:[{kind:'opened',title:'Proveedor sin respuesta o sin cuentas activas'}],delivery:'panel'}],delivery:{status:'not_configured'},pendingEmails:0};
  if(op==='backup-list')value=backups;
  if(op==='backup-status')value={status:backups.length?'success':'unknown',lastSuccessAt:backups[0]?.createdAt||null,stale:!backups.length,lastAutomaticAt:null,automaticStatus:'unknown',automaticStale:true,recovery:recoveryProof,scheduleUTC:'05:17'};
  if(op==='backup-create'){backups=[{id:'2026-10-10',createdAt:Date.now()}];value={ok:true,...backups[0]}}
  if(op==='backup-verify'){backups[0].verifiedAt=Date.now();value={verified:true,users:2,providers:1}}
  if(op==='backup-drill'){recoveryProof={status:'success',completedAt:Date.now(),backupCreatedAt:backups[0].createdAt,lastFileCheckAt:b.blob?Date.now():null};backups[0].restoredAt=Date.now();value={ok:true,cleaned:true,users:2,providers:1}}
  if(op==='backup-preview')value={users:2,providers:1,createdAt:backups[0].createdAt,confirmation:'synthetic-confirmation'};
  if(op==='mfa-begin'||op==='mfa-replace-begin'){replacing=op==='mfa-replace-begin';value={seed:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',expiresInSeconds:600,uri:'otpauth://test'};}
  await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':base},body:JSON.stringify(value)});
 });
 await context.route('https://cdn.jsdelivr.net/npm/hls.js@1.6.15/dist/hls.min.js',route=>route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:fs.readFileSync(path.join(root,'node_modules/hls.js/dist/hls.min.js'))}));
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto(base);await page.evaluate(()=>SMNPlaybackTransport.loadHls());
 const nativeTracks=await page.evaluate(()=>{
  player=gnulaPlayer;profilePreferences={subtitle:'es'};
  const metadata=gnulaPlayer.addTextTrack('metadata','Metadata','und'),captions=gnulaPlayer.addTextTrack('captions','Español','es');
  metadata.mode='hidden';captions.mode='disabled';trackControls.reset();syncTrackControls();
  const select=document.getElementById('subtitleSelect');
  const result={enabled:!select.disabled,options:select.options.length,selected:select.value,mode:captions.mode};
  select.value='off';select.dispatchEvent(new Event('change'));result.disabledMode=captions.mode;result.preference=profilePreferences.subtitle;
  player=moviePlayer;profilePreferences={};trackControls.reset();syncTrackControls();return result;
 });
 assert.deepEqual(nativeTracks,{enabled:true,options:2,selected:'1',mode:'showing',disabledMode:'disabled',preference:'off'},'actual native TextTrackList preserves caption indices and saves the disable choice');
 await page.locator('header [data-action="menu"]').click();assert.equal(await page.locator('#drawer').evaluate(e=>e.classList.contains('open')),true);await page.locator('#drawer [data-action="menu"]').click();
 await page.locator('#heroLogin').click();await page.locator('#user').fill('testuser');await page.locator('#pass').fill('customer-password-test');await page.locator('#submit').click();await page.locator('#movieRow .card').first().waitFor();
 await page.waitForFunction(()=>document.body.classList.contains('authenticated')&&document.querySelector('#movieRow b')?.textContent==='Película de prueba');
 await page.locator('#movieRow .card').first().click();await page.locator('#heartBtn').click();await page.waitForTimeout(1500);assert.ok([...profile.values()].some(p=>p.kind==='favorite'&&!p.deleted));
 await page.locator('#detailClose').click();await page.locator('header [data-action="menu"]').click();await page.locator('#favoritesMenu').click();assert.equal(await page.locator('#favoritesResults .card').count(),1);await page.locator('#favoritesClose').click();
 // An independent account update must appear without a new login or a page reload.
 profile.set('progress:movie:ccf:42',{kind:'progress',key:'movie:ccf:42',type:'movie',server:'ccf',id:'42',time:377,duration:5000,updatedAt:Date.now()});
 await page.locator('#refreshProfile').click();
 await page.locator('#profileStatus').filter({hasText:'Historial actualizado.'}).waitFor();
 await page.locator('#continueRow').filter({hasText:'Continuar · 6:17'}).waitFor();
 assert.equal(await page.locator('#refreshProfile').isEnabled(),true);
 assert.equal(await page.locator('#refreshProfile').evaluate(e=>e.getBoundingClientRect().right<=innerWidth),true);
 const panel=await context.newPage();panel.on('pageerror',e=>errors.push(e.message));await panel.goto(base+'/admin.html');await panel.locator('#loginForm [name="username"]').fill('owner');await panel.locator('#loginForm [name="password"]').fill('owner-password-test');await panel.locator('#loginForm button').click();await panel.locator('#securityState').filter({hasText:'desactivado'}).waitFor();
 await panel.locator('#adminLoginAlert').filter({hasText:'10 intentos rechazados en 5 minutos'}).waitFor();
 await panel.locator('#capacityInventory').filter({hasText:'3 cupos totales'}).waitFor();
 await panel.locator('#alertSummary').filter({hasText:'1 incidencias abiertas'}).waitFor();
 assert.match(await panel.locator('#alertApiStatus').textContent(),/API del panel accesible/);
 assert.match(await panel.locator('#alertSummary').textContent(),/Última ejecución finalizada:.*Lecturas parciales/);
 assert.match(await panel.locator('#alertReadings').textContent(),/Fuentes configuradas.*Lectura sin confirmar.*0 de 1 lecturas válidas.*Última lectura válida:/);
 assert.match(await panel.locator('#alertIncidents').textContent(),/Proveedor sin respuesta/);
 monitorFailure=true;await panel.locator('#alertRefresh').click();
 await panel.locator('#alertApiStatus').filter({hasText:'API del panel accesible · Estado del monitor no actualizado (HTTP 503)'}).waitFor();
 assert.match(await panel.locator('#alertSummary').textContent(),/Último estado guardado.*1 incidencias abiertas/);
 assert.match(await panel.locator('#alertIncidents').textContent(),/Proveedor sin respuesta/);
 monitorFailure=false;
 assert.equal(await panel.locator('#alertTest').isDisabled(),true,'mail cannot be sent without a configured recipient and encrypted key');
 await panel.locator('#automaticAlerts').getByText('Configurar avisos',{exact:true}).click();
 await panel.locator('#alertForm [name="channel"]').selectOption('email');
 await panel.locator('#alertForm [name="to"]').fill('owner@example.com');
 await panel.locator('#alertRefresh').click();
 assert.equal(await panel.locator('#alertForm [name="to"]').inputValue(),'owner@example.com','automatic status updates preserve unsaved settings');
 assert.equal(await panel.locator('#automaticAlerts').evaluate(e=>e.scrollWidth>e.clientWidth||e.getBoundingClientRect().right>innerWidth),false,'automatic alerts fit the phone viewport');
 await panel.locator('#alertForm [name="channel"]').selectOption('panel');

 await panel.locator('#seriesDiagnostic [name="query"]').fill('El Halcón');await panel.locator('#seriesDiagnostic button').click();
 await panel.locator('#seriesDiagnostic li').filter({hasText:'1 temporadas y 8 episodios disponibles'}).waitFor();
 assert.equal(await panel.locator('#seriesDiagnostic').evaluate(e=>e.scrollWidth>e.clientWidth||e.getBoundingClientRect().right>innerWidth),false,'series diagnostic fits the mobile viewport');
 await panel.locator('#capacityExample').click();await panel.locator('#capacityResults').waitFor();
 assert.match(await panel.locator('#capacityNumbers').textContent(),/1[.,]?620 GB/);assert.match(await panel.locator('#capacityCost').textContent(),/Introduce ambos costes/);
 await panel.locator('#capacityForm [name="viewers"]').fill('5');
 await panel.locator('#capacityForm [name="providerCost"]').fill('30');assert.match(await panel.locator('#capacityCost').textContent(),/Introduce ambos costes/);
 await panel.locator('#capacityForm [name="hostingCost"]').fill('20');
 assert.match(await panel.locator('#capacitySlots').textContent(),/Faltan 2 cupos totales/);
 const costs=await panel.locator('#capacityNumbers dd').allTextContents();assert.equal(costs[3],'50 USD');assert.equal(costs[4],'10 USD');assert.match(costs[5],/0[.,]1667 USD/);
 await panel.locator('#capacityForm [name="viewers"]').fill('3');assert.match(await panel.locator('#capacitySlots').textContent(),/ahora faltan 1 cupos libres/);
 inventoryStale=true;await panel.locator('#providerRefresh').click();await panel.locator('#capacityInventory').filter({hasText:'sin confirmar'}).waitFor();assert.match(await panel.locator('#capacitySlots').textContent(),/Cupos pendientes de confirmar/);
 inventoryStale=false;await panel.locator('#providerRefresh').click();await panel.locator('#capacityInventory').filter({hasText:'Última consulta'}).waitFor();
 await panel.locator('#capacityForm [name="viewers"]').fill('2');assert.match(await panel.locator('#capacitySlots').textContent(),/asignables actuales cubren/);
 if(process.env.SMN_CAPACITY_SCREENSHOT){await panel.locator('#capacityPlanning').screenshot({path:process.env.SMN_CAPACITY_SCREENSHOT});}
 assert.equal(await panel.locator('#capacityNumbers').evaluate(e=>getComputedStyle(e).display),'grid','capacity stylesheet is applied');
 assert.equal(await panel.locator('#capacityPlanning').evaluate(e=>e.scrollWidth>e.clientWidth||e.getBoundingClientRect().right>innerWidth),false,'capacity panel fits the phone viewport');
 await panel.locator('#capacityForm [name="hostingCost"]').fill('');assert.match(await panel.locator('#capacityCost').textContent(),/Introduce ambos costes/);
 await panel.locator('#backupStatus').filter({hasText:'sin copia creada'}).waitFor();await panel.locator('#securityForm [name="password"]').fill('owner-password-test');await panel.locator('#backupCreate').click();await panel.locator('#securityNotice').filter({hasText:'Copia creada en el servidor'}).waitFor();assert.equal(await panel.locator('#securityForm [name="password"]').inputValue(),'');
 await panel.locator('#backupVerify').click();await panel.locator('#securityNotice').filter({hasText:'Integridad comprobada: 2 usuarios y 1 servidores'}).waitFor();assert.match(await panel.locator('#automaticBackups option:checked').textContent(),/verificada/);
 assert.match(await panel.locator('#backupStatus').textContent(),/Aún no hay una ejecución diaria confirmada/);
 await panel.locator('#securityForm [name="password"]').fill('owner-password-test');await panel.locator('#backupDrill').click();await panel.locator('#securityNotice').filter({hasText:'Restauración aislada comprobada'}).waitFor();assert.match(await panel.locator('#recoveryStatus').textContent(),/Archivo fuera del servidor: pendiente/);assert.equal(await panel.locator('#securityForm [name="password"]').inputValue(),'');
 await panel.locator('#backupFile').setInputFiles({name:'synthetic-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'SNAP-encrypted-backup-v1',blob:'synthetic-encrypted-file'}))});await panel.locator('#backupFileDrill').waitFor();await panel.locator('#securityForm [name="password"]').fill('owner-password-test');await panel.locator('#backupFileDrill').click();await panel.locator('#securityNotice').filter({hasText:'Archivo guardado comprobado'}).waitFor();assert.match(await panel.locator('#recoveryStatus').textContent(),/Archivo guardado: ensayo correcto/);assert.equal(requests.includes('backup-restore'),false,'checking a file never restores live users');
 await panel.locator('#rows button').filter({hasText:'Editar'}).click();assert.equal(await panel.locator('#userForm [name="adults"]').isChecked(),false);await panel.locator('#cancel').click();
 await panel.locator('#securityForm [name="password"]').fill('owner-password-test');await panel.locator('#mfaBegin').click();await panel.locator('#mfaSeed').filter({hasText:'AAAA'}).waitFor();assert.equal(await panel.locator('#mfaConfirm').isVisible(),true);
 await panel.locator('#mfaExpiry').filter({hasText:'minutos'}).waitFor();
 mfaError='mfa_invalid';await panel.locator('#securityForm [name="code"]').fill('123456');await panel.locator('#mfaConfirm').click();await panel.locator('#securityNotice').filter({hasText:'Código incorrecto'}).waitFor();assert.equal(await panel.locator('#securityNotice').getAttribute('role'),'alert');
 await panel.waitForFunction(()=>{const r=document.querySelector('#securityNotice').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight});
 assert.equal(await panel.locator('#mfaSeed').textContent(),'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA','a wrong code preserves the unexpired enrollment');mfaError=null,backups=[],replacing=false,recoveryProof={status:"unknown"};
 await panel.evaluate(()=>{window.realSecurityNow=Date.now;Date.now=()=>window.realSecurityNow()+610000});
 await panel.locator('#securityNotice').filter({hasText:'La configuración venció'}).waitFor();assert.equal(await panel.locator('#mfaSeed').textContent(),'');assert.equal(await panel.locator('#mfaConfirm').isVisible(),false);assert.equal(await panel.locator('#securityForm [name="code"]').inputValue(),'');
 await panel.evaluate(()=>{Date.now=window.realSecurityNow});await panel.locator('#mfaBegin').click();await panel.locator('#mfaSeed').filter({hasText:'AAAA'}).waitFor();
 await panel.locator('#exit').click();assert.equal(await panel.locator('#mfaSeed').textContent(),'');assert.equal(await panel.locator('#mfaEnrollment').isVisible(),false);
 assert.equal(await panel.locator('#seriesDiagnostic li').count(),0);assert.equal(await panel.locator('#seriesDiagnostic [name="query"]').inputValue(),'','logout clears series diagnostics');
 assert.equal(await panel.locator('#capacityForm [name="providerCost"]').inputValue(),'');assert.equal(await panel.locator('#capacityResults').isVisible(),false);assert.equal(await panel.locator('#capacityNumbers').textContent(),'','logout removes private cost results');
 await panel.locator('#loginForm [name="username"]').fill('owner');await panel.locator('#loginForm [name="password"]').fill('owner-password-test');await panel.locator('#loginForm button').click();await panel.locator('#securityState').filter({hasText:'desactivado'}).waitFor();await panel.locator('#securityForm [name="password"]').fill('owner-password-test');await panel.locator('#mfaBegin').click();await panel.locator('#mfaConfirm').waitFor();await panel.locator('#securityForm [name="code"]').fill('123456');await panel.locator('#mfaConfirm').click();await panel.locator('#mfaRecovery').waitFor();assert.match(await panel.locator('#securityState').textContent(),/Segundo factor activado/);assert.equal(await panel.evaluate(()=>sessionStorage.getItem('smn_admin_token')),null);assert.equal((await panel.locator('#mfaCodes').inputValue()).split('\n').length,8);await panel.locator('#mfaSaved').click();assert.equal(await panel.locator('#mfaCodes').inputValue(),'');
 await panel.locator('#loginForm [name="username"]').fill('owner');await panel.locator('#loginForm [name="password"]').fill('owner-password-test');await panel.locator('#loginForm [name="code"]').fill('234567');await panel.locator('#loginForm button').click();await panel.locator('#securityState').filter({hasText:'activado'}).waitFor();assert.equal(await panel.locator('#mfaBegin').isVisible(),false);assert.equal(await panel.locator('#mfaRenew').isVisible(),true);
 await panel.locator('#securityForm [name="password"]').fill('owner-password-test');await panel.locator('#securityForm [name="code"]').fill('SYNTHETIC-RECOVERY-0');const callsBefore=requests.filter(op=>op==='mfa-recovery-renew').length;await panel.locator('#mfaRenew').click();await panel.locator('#securityNotice').filter({hasText:'seis dígitos nuevos'}).waitFor();assert.equal(requests.filter(op=>op==='mfa-recovery-renew').length,callsBefore,'recovery codes do not authorize renewal');
 await panel.locator('#securityForm [name="code"]').fill('345678');await panel.locator('#mfaRenew').click();await panel.locator('#mfaRecovery').waitFor();assert.equal(await panel.evaluate(()=>sessionStorage.getItem('smn_admin_token')),null);assert.match(await panel.locator('#mfaRecoveryHelp').textContent(),/anteriores dejaron de funcionar/);assert.match(await panel.locator('#mfaCodes').inputValue(),/^SYNTHETIC-NEW-/);assert.equal(await panel.locator('#securityForm [name="password"]').inputValue(),'');assert.equal(await panel.locator('#securityForm [name="code"]').inputValue(),'');assert.equal(await panel.locator('#mfaSeed').textContent(),'');assert.equal(await panel.locator('#mfaCodes').evaluate(e=>e.getBoundingClientRect().width<=e.closest('dialog').getBoundingClientRect().width),true,'recovery codes fit a mobile dialog');await panel.locator('#mfaSaved').click();assert.equal(await panel.locator('#mfaCodes').inputValue(),'');
 await panel.locator('#loginForm [name="username"]').fill('owner');await panel.locator('#loginForm [name="password"]').fill('owner-password-test');await panel.locator('#loginForm [name="code"]').fill('456789');await panel.locator('#loginForm button').click();await panel.locator('#mfaReplace').waitFor();await panel.locator('#securityForm [name="password"]').fill('owner-password-test');await panel.locator('#securityForm [name="code"]').fill('567890');await panel.locator('#mfaReplace').click();await panel.locator('#mfaSeed').filter({hasText:'AAAA'}).waitFor();await panel.locator('#securityNotice').filter({hasText:'El autenticador actual sigue activo'}).waitFor();assert.equal(await panel.locator('#securityForm [name="code"]').inputValue(),'');await panel.locator('#securityForm [name="code"]').fill('678901');await panel.locator('#mfaConfirm').click();await panel.locator('#mfaRecovery').waitFor();assert.match(await panel.locator('#mfaRecoveryHelp').textContent(),/autenticador y los códigos anteriores dejaron/);await panel.locator('#mfaSaved').click();assert.equal(await panel.locator('#mfaSeed').textContent(),'');
 await panel.locator('#loginForm [name="username"]').fill('owner');await panel.locator('#loginForm [name="password"]').fill('owner-password-test');await panel.locator('#loginForm [name="code"]').fill('789012');await panel.locator('#loginForm button').click();await panel.locator('#passwordForm').waitFor();await panel.locator('#passwordForm [name="password"]').fill('owner-password-test');await panel.locator('#passwordForm [name="code"]').fill('890123');await panel.locator('#passwordForm [name="newPassword"]').fill('synthetic-new-owner-password');await panel.locator('#passwordForm [name="confirmPassword"]').fill('synthetic-new-owner-password');await panel.locator('#passwordChange').click();await panel.locator('#notice').filter({hasText:'Contraseña cambiada'}).waitFor();assert.equal(await panel.locator('#passwordForm [name="newPassword"]').inputValue(),'');assert.equal(await panel.evaluate(()=>sessionStorage.getItem('smn_admin_token')),null);
 legacy=true;await panel.locator('#loginForm [name="username"]').fill('owner');await panel.locator('#loginForm [name="password"]').fill('owner-password-test');await panel.locator('#loginForm button').click();await panel.locator('#securityState').filter({hasText:'pendientes'}).waitFor();await panel.locator('#healthStatus').filter({hasText:'pendientes'}).waitFor();assert.equal(await panel.locator('#mfaBegin').isDisabled(),true);await panel.locator('#rows button').filter({hasText:'Editar'}).click();assert.equal(await panel.locator('#userForm [name="adults"]').isChecked(),false);await panel.locator('#cancel').click();assert.equal(await panel.locator('#notice').textContent(),'Sesión iniciada.');

 malformedCatalog=true;
 const degraded=await context.newPage();degraded.on('pageerror',e=>errors.push(e.message));
 await degraded.goto(base);await degraded.locator('#welcome').filter({hasText:'Parte del catálogo'}).waitFor();
 assert.equal(await degraded.locator('body').evaluate(e=>e.classList.contains('authenticated')),true,'partial catalog keeps the restored session');
 assert.equal(await degraded.locator('#movieStatus').textContent(),'0 títulos');
 assert.equal(await degraded.locator('#seriesRow .card b').first().textContent(),'Serie disponible');
 assert.equal(await degraded.locator('#liveStatus').textContent(),'2 canales');
 assert.equal(await degraded.locator('#liveCategory option').count(),2);
 await degraded.locator('#liveCategory').selectOption({label:'Venezuela'});
 assert.equal(await degraded.locator('#liveGrid .channel').count(),1);
 assert.match(await degraded.locator('#liveGrid .channel').textContent(),/Meridiano TV · señal oficial/);
 await degraded.evaluate(()=>localStorage.removeItem('smn_session'));await degraded.reload();
 await degraded.locator('#heroLogin').click();await degraded.locator('#user').fill('testuser');await degraded.locator('#pass').fill('customer-password-test');await degraded.locator('#submit').click();
 await degraded.locator('#welcome').filter({hasText:'Parte del catálogo'}).waitFor();
 assert.equal(await degraded.locator('body').evaluate(e=>e.classList.contains('authenticated')),true,'partial catalog keeps a new login');
 assert.deepEqual(errors,[],'frontend has no script or CSP errors');assert.ok(requests.includes('profile_patch')&&requests.includes('playback-health'));
 console.log('PASS: mobile Chromium login/menu, isolated favorite sync, adult editor, health dashboard, capacity traffic/costs/inventory, MFA enrollment, inline errors, countdown expiry, recovery renewal, mobile recovery dialog, authenticator replacement, password rotation, secret cleanup, older-backend fallback and partial-catalog new/restored sessions; no JavaScript/CSP errors.');
}finally{await browser?.close();server.close()}
