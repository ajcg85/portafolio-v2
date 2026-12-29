const {chromium}=require('playwright'),{execSync}=require('child_process');const B='http://localhost:3222',D=process.argv[2];
const PX={us:{AAPL:[345.67,.95,'Apple Inc.'],VOO:[679.91,.8],NVDA:[141.83,.72,'NVIDIA'],MSFT:[466.63,1.4,'Microsoft'],QQQ:[680.84,.53],GOOG:[289.2,1.3,'Alphabet']},cripto:{BTC:[49800,1],ETH:[1590,.7]}};
(async()=>{const b=await chromium.launch();const errs=[];const go=async(vp,dark)=>{const c=await b.newContext({viewport:vp,locale:'es-MX',timezoneId:'America/Mexico_City',colorScheme:dark?'dark':'light'});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.setDefaultTimeout(8000);
await p.route('**/api/fx',r=>r.fulfill({json:{usdmxn:19.85}}));await p.route('**/api/udi',r=>r.fulfill({json:{udi:9.000216}}));await p.route('**/api/quotes?*',r=>{const q=new URL(r.request().url()).searchParams,o={at:Date.now()};for(const m of['us','cripto'])o[m]=Object.fromEntries((q.get(m)||'').split(',').filter(Boolean).map(s=>[s,{price:PX[m][s][0],change:PX[m][s][1],name:PX[m][s][2]||null}]));r.fulfill({json:o})});await p.goto(B);return p};
const p=await go({width:390,height:844});await p.click('text=Crear cuenta');await p.fill('[type=email]','demo@ajcg.com.mx');await p.fill('[name=nueva]','Clave-larga-1');await p.click('button.primary');await p.waitForSelector('[autocomplete=given-name]');
for(let i=0;i<2;i++)console.log(execSync(`psql -v ON_ERROR_STOP=1 -f /home/claude/portafolio-v2/scripts/demo.sql 2>&1`).toString());
await p.reload();await p.waitForSelector('[type=checkbox]');for(const c of await p.locator('[type=checkbox]').all())await c.check();await p.click('text=Continuar');await p.waitForSelector('.donut');await p.waitForTimeout(800);await p.screenshot({path:D+'/demo1.png',fullPage:true});

// Revision visual: recorre cada pantalla en cada medida, deslizando, y busca cosas encimadas, cortadas o tapadas.
const ls=await p.locator('.rows a[href^="/cuenta/"]').evaluateAll(x=>[...new Set(x.map(a=>a.getAttribute('href')))]);let bad=0,n=0;
const no=(...a)=>{bad++;console.log('FALLA',...a)};
const hits=()=>p.evaluate(()=>{const q=[...document.querySelectorAll('.hero .donut,.hero .seg,.hero .jump,.top3,.acts,.sec>h2,.head2,ul.rows,.later,.peak,.tiles,.share,.next,main>.stack>.card,.title')].filter(e=>e.offsetParent&&!e.parentElement.closest('ul.rows,.later')).map(e=>[e.className||e.tagName,e.getBoundingClientRect()]);const o=[];for(let i=0;i<q.length;i++)for(let j=i+1;j<q.length;j++){const a=q[i][1],b=q[j][1];if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)o.push(q[i][0]+' x '+q[j][0])}return o});
const dock=()=>p.evaluate(()=>{const d=document.querySelector('.dock');if(!d)return null;const r=d.getBoundingClientRect(),c=r.left+r.width/2;
 const cols=[...document.querySelectorAll('main,main>*')].map(e=>e.getBoundingClientRect()).map(r=>r.left+r.width/2);
 const tapa=[...document.querySelectorAll('main button,main a,main input,main summary')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&Math.min(b.right,r.right)-Math.max(b.left,r.left)>2&&Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>2}).map(e=>e.textContent.slice(0,30));
 return{alineado:cols.some(x=>Math.abs(x-c)<4),visible:r.top<innerHeight-10,tapa}});
const titulo=()=>p.evaluate(()=>{const t=document.querySelector('.title.narrow'),m=document.querySelector('main');return !t||Math.abs(t.getBoundingClientRect().left-m.getBoundingClientRect().left)<6});
const M=[[320,640],[382,580],[390,844],[669,825],[825,669],[951,543],[1024,768],[1280,800],[1440,900]],P=['/','/perfil','/ajustes',...ls];
const quieto=(u)=>p.waitForSelector(u==='/'?'.donut':u==='/perfil'?'.peak':u==='/ajustes'?'.duo':'.top3');
const revisa=async(w,u,de)=>{n++;const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o>0)no('desborde',w,u,de,o);if(!await titulo())no('titulo desalineado',w,u,de);const d=await dock();if(d&&!d.alineado)no('menu desalineado',w,u,de)};
for(const[w,h]of M){await p.setViewportSize({width:w,height:h});for(const u of P){await p.goto(B+u);await quieto(u);await p.waitForTimeout(250);await revisa(w,u,'arriba');
 for(const y of[150,300,500,800,1300]){await p.evaluate(v=>scrollTo(0,v),y);await p.waitForTimeout(40);n++;const r=await hits();if(r.length)no('encimado',w,u,y,r.slice(0,3))}
 for(const y of[0,160,120,600,500]){await p.evaluate(v=>scrollTo(0,v),y);await p.waitForTimeout(60);const d=await dock();if(d&&!d.visible)no('el menu se oculta',w,u,y)}
 await p.evaluate(()=>scrollTo(0,99999));await p.waitForTimeout(350);const f=await dock();if(f&&!f.visible)no('sin menu al final',w,u);if(f&&f.tapa.length)no('menu tapa al final',w,u,f.tapa)}}
// Abrir, girar y cerrar el Duo sin recargar.
for(const u of P){await p.setViewportSize({width:382,height:580});await p.goto(B+u);await quieto(u);await p.evaluate(()=>scrollTo(0,200));for(const[w,h]of[[669,825],[951,543],[669,825],[382,580]]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(350);await revisa(w,u,'al abrir o cerrar');const d=await dock();if(d&&!d.visible)no('menu perdido al abrir o cerrar',w,u)}}
// Duo abierto con hora, wifi y camara a la derecha (84) o a la izquierda si se gira: nada debe quedar debajo.
const cdp=await p.context().newCDPSession(p);
for(const lado of['right','left']){await p.setViewportSize({width:951,height:669});await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,topMax:0,bottom:34,bottomMax:34,left:0,leftMax:0,right:0,rightMax:0,[lado]:84,[lado+'Max']:84}});
 for(const u of P){await p.goto(B+u);await quieto(u);await p.waitForTimeout(300);await revisa(951,u,'margen '+lado);const t=await p.evaluate(l=>[...document.querySelectorAll('main *,header *,.dock *,h1')].filter(e=>{if(e.ownerSVGElement)return false;const r=e.getBoundingClientRect();return r.width&&(l==='right'?r.right>innerWidth-83:r.left<83)}).map(e=>e.className||e.tagName).slice(0,4),lado);if(t.length)no('bajo la hora del Duo',u,lado,t);
 const f=await p.evaluate(()=>{const m=[...document.querySelectorAll('main,main .split')].find(e=>getComputedStyle(e).display==='grid'&&getComputedStyle(e).gridTemplateColumns.split(' ').length===2);if(!m)return null;const x=[...m.children].map(e=>e.getBoundingClientRect()).filter(r=>r.width);return x.some(r=>r.left<innerWidth/2-10&&r.right>innerWidth/2+10&&r.width<innerWidth*.7)});if(f)no('contenido sobre el doblez',u,lado);
 if(process.env.FOTOS&&lado==='right'){await p.evaluate(()=>scrollTo(0,150));await p.waitForTimeout(150);await p.screenshot({path:D+'/y'+P.indexOf(u)+'.png'})}}}
await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{}});
if(process.env.FOTOS)for(const[w,h]of[[951,543],[669,825]])for(const u of['/perfil','/ajustes']){await p.setViewportSize({width:w,height:h});await p.goto(B+u);await quieto(u);await p.waitForTimeout(500);await p.screenshot({path:D+'/x'+w+u.slice(1)+'.png'})}
if(errs.length)no('errores del navegador',errs);
console.log('revisiones',n,bad?bad+' FALLAS':'TODO BIEN');await b.close()})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
