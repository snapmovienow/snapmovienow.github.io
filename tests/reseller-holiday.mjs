import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {PORTAL_SCRIPT,PORTAL_CSS} from '../cloudflare-worker/src/reseller-panel-assets.mjs';
import {applyHolidayStyles} from '../cloudflare-worker/src/reseller-holiday.mjs';
const style=applyHolidayStyles(PORTAL_CSS);
const target={id:'demo',slug:'demo',name:'Reseller ficticio',role:'reseller',status:'active',balance:5200,revision:0};
const snapshot=owner=>({actor:owner?{id:'owner',role:'owner',name:'Propietario ficticio'}:target,target,overview:false,accounts:owner?[target]:[],lines:[],ledger:[],operations:[],packages:[{id:'months-1',name:'1 mes',months:1,bonus_months:0,cost:100,connections:3,active:1,revision:1}],authMode:'password',serverTime:Date.now(),stats:{total:0,expiring:0,suspended:0},integration:{connected:true,accountId:target.id,accountName:target.name,accounts:[{accountId:target.id}]}});
mkdirSync('out',{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true});
const csp="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; form-action 'self'; base-uri 'none'";
try{
for(const [width,height,mode] of [[320,720,'unified'],[390,844,'fixed'],[412,915,'unified'],[690,825,'fixed'],[768,910,'unified'],[915,412,'unified'],[1363,936,'unified'],[1280,740,'fixed'],[1024,820,'owner']]){
const context=await b.newContext({viewport:{width,height},serviceWorkers:'block'});
const page=await context.newPage(),errs=[],unexpected=[];
page.setDefaultTimeout(4500);
let authed=mode==='owner',posted=0;
page.on('pageerror',e=>errs.push(e.message));
page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Content Security Policy')&&!m.text().includes('tailwind'))errs.push(m.text().slice(0,110))});
await context.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url()),p=u.pathname;
 if(u.host!=='portal.test'){unexpected.push(u.host);return route.abort()}
 if(p==='/')return route.fulfill({contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':csp},body:'<!doctype html><html lang="es" data-portal-base="" data-portal-mode="'+mode+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/panel.css"></head><body><div id="portal-root"></div><script src="/assets/panel.js" defer></script></body></html>'});
 if(p==='/assets/panel.js')return route.fulfill({contentType:'text/javascript; charset=utf-8',body:PORTAL_SCRIPT});
 if(p==='/assets/panel.css')return route.fulfill({contentType:'text/css; charset=utf-8',body:style});
 if(p==='/api/portal/login'&&req.method()==='POST'){posted++;authed=posted===2}
 if(p==='/api/portal/logout'){authed=false;return route.fulfill({json:{ok:true}})}
 if(p.startsWith('/api/'))return route.fulfill({status:authed?200:401,json:authed?snapshot(mode==='owner'):{error:'no_session',message:'Ensayo sin sesión'}});
 return route.fulfill({status:404,body:''})
});
await page.goto('https://portal.test/');
const animations=()=>page.evaluate(()=>document.getAnimations().map(a=>a.animationName).filter(n=>n?.startsWith('nx-')).sort());
const hooks=async()=>page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);
if(!authed){
 await page.locator('.portal-form').waitFor();
 const user=page.locator('#portal-username'),pass=page.locator('#portal-password'),toggle=page.locator('.portal-password-toggle'),go=page.locator('.portal-submit');
 assert.equal(await user.isEditable(),mode==='unified');
 assert.equal(await pass.isEditable(),true);
 const [sw,sh]=await hooks();assert.equal(sw,width);
 await page.screenshot({path:"out/access-"+width+".png",fullPage:true});
 const hat=await page.evaluate(()=>{const logo=document.querySelector('.portal-mark').getBoundingClientRect(),d=document.querySelector('.portal-brand>div'),r=d.getBoundingClientRect(),s=getComputedStyle(d,'::before');return [Math.round(r.right-parseFloat(s.right)-parseFloat(s.width)),Math.round(r.y+parseFloat(s.top)),s.pointerEvents,s.backgroundImage.includes('image/webp'),logo.width]});
 console.log("Hat bounds",width,hat);assert.ok(hat[0]>=0&&hat[1]>=0&&hat[2]==='none'&&hat[3],JSON.stringify(hat));
 assert.deepEqual(await animations(),['nx-breeze','nx-flakes','nx-glow','nx-north']);
 const state=()=>page.evaluate(()=>document.getAnimations().filter(a=>a.animationName?.startsWith('nx-')).map(a=>a.currentTime));
 const initial=await state();
 await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok)))));
 assert.ok((await state()).every((ms,i)=>ms>initial[i]),'Each animation advances');
 const art=await page.evaluate(async()=>Promise.all(['sky','hat','nord','east','west','hill'].map(async key=>{const css=getComputedStyle(document.getElementById('portal-root')).getPropertyValue('--nx-'+key),img=new Image();img.src=css.slice(css.indexOf('data:'),css.lastIndexOf(')')).replace(/["']/g,'');await img.decode();return img.naturalWidth})));
 assert.ok(art.every(n=>n>100));
 const y=(await go.boundingBox()).y;
 console.log('Login',mode,width,height,'height',sh,'button',Math.round(y),'hat',hat[0],hat[1],art.join('/'));
 
 await page.emulateMedia({reducedMotion:'reduce'});assert.deepEqual(await animations(),[]);
 await page.emulateMedia({reducedMotion:'no-preference'});
 if(mode==='unified')await user.fill('demo');
 await pass.fill('12345678901234567');
 await toggle.click();assert.equal(await pass.getAttribute('type'),'text');
 await toggle.click();assert.equal(await pass.getAttribute('type'),'password');
 await go.click();await page.locator('.portal-error').waitFor();
 await pass.fill('12345678901234567');await go.click();
}
try{await page.locator('.shell').waitFor()}catch(e){console.log('Panel errors',errs);throw e}
assert.deepEqual(await animations(),['nx-glow','nx-indoor']);
await page.screenshot({path:'out/workspace-'+width+'.png'});
const menu=page.locator('.menu-button');
if(width<=850){await menu.click();await page.locator('.sidebar.open').waitFor()}
await page.locator('.sidebar nav button').first().click();
assert.equal(await page.locator('.sidebar>.brand').count(),1);
await page.emulateMedia({reducedMotion:'reduce'});assert.deepEqual(await animations(),[]);
if(mode!=='owner'){
 if(await page.locator('.sidebar.open').count())await page.getByRole('button',{name:'Cerrar menú'}).click({position:{x:width-15,y:139}});
 await page.getByRole('button',{name:'Cerrar sesión'}).click();
 await page.locator('.portal-form').waitFor();assert.equal(posted,2);
}
assert.deepEqual(errs,[]);assert.deepEqual(unexpected,[]);
console.log('PASS',width,height,mode,'UI and synthetic session, no external traffic');
await context.close();
}
} finally {await b.close()}
