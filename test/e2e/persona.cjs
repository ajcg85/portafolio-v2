// Herramientas para que personas ficticias recorran la app. Precios y tipo de cambio simulados.
const {chromium}=require('playwright');const B='http://localhost:3222',D=process.argv[2];const REV=(()=>{const d=new Date();d.setMonth(d.getMonth()+6);const f=new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'America/Mexico_City'}).formatToParts(d);const g=t=>f.find(x=>x.type==t).value;return g('day')+' '+g('month').replace('.','')+' '+g('year')})();let bad=0,homes=0;const errs=[];
const PX={us:{AAPL:[200,1.2,'Apple Inc.'],VOO:[500,-.4,null]},cripto:{BTC:[100000,2,null],ETH:[3000,0,null]}};
const ok=(n,c,x='')=>{if(!c)bad++;console.log((c?'OK    ':'FALLA ')+n+(c?'':'\n   >>> '+String(x).replace(/\n+/g,' | ').slice(0,900)))};
module.exports=async()=>{const br=await chromium.launch();
const person=async(name,{vp={width:390,height:844},dark=false,pick=2,prices=true}={})=>{const c=await br.newContext({viewport:vp,locale:'es-MX',timezoneId:'America/Mexico_City',colorScheme:dark?'dark':'light'});const p=await c.newPage();p.setDefaultTimeout(7000);
 p.on('pageerror',e=>errs.push(name+': '+e.message));p.on('console',m=>{if(m.type()=='error'&&!/40\d|422/.test(m.text()))errs.push(name+': '+m.text())});await p.addInitScript(()=>{window.confirm=()=>false});await p.route('**/api/fx',r=>r.fulfill({json:{usdmxn:20}}));
 if(prices)await p.route('**/api/quotes?*',r=>{const q=new URL(r.request().url()).searchParams,o={at:Date.now()};for(const m of['us','cripto'])o[m]=Object.fromEntries((q.get(m)||'').split(',').filter(Boolean).map(s=>[s,PX[m][s]?{price:PX[m][s][0],change:PX[m][s][1],name:PX[m][s][2]}:{price:0,change:null,name:null}]));return r.fulfill({json:o})});
 const T=()=>p.innerText('body');const has=async s=>{try{await p.waitForFunction(s=>document.body.innerText.includes(s),s,{timeout:4000});return true}catch{return false}};
 const see=async(n,...ss)=>{let m=[];for(const s of ss)if(!await has(s))m.push(s);const t=await T();ok(name+': '+n,!m.length&&!/NaN|undefined|Infinity/.test(t),'falta '+JSON.stringify(m)+' en '+t)};
 const S=p.locator('.sheet');let cur='';
 // Guardar debe llevar al inicio con un aviso. Despues se vuelve a entrar a la cuenta.
 const save=async(stay)=>{await p.waitForFunction(()=>!document.querySelector('.sheet')?.innerText.includes('Buscando '));const b=S.locator('form > button.primary');const l=await b.innerText(),t=await S.locator('header h2').innerText();if((l=='Guardar cuenta'||t=='Cambiar nombre')&&await S.locator('label',{hasText:/^Nombre/}).filter({has:p.locator('[required]')}).count())cur=await S.locator('label',{hasText:/^Nombre/}).filter({has:p.locator('[required]')}).locator('input').first().inputValue();await b.click();
  await p.waitForFunction(()=>!document.querySelector('.sheet')||document.querySelector('.sheet form > .note.bad[role=alert]'));if(await S.count())return;
  try{await p.waitForURL(B+'/');await p.waitForSelector('.toast')}catch{ok(name+': guardar regresa al inicio ('+l+')',false,p.url()+(await p.innerText('body')));return}
  homes++;if(!stay)await p.locator('main .row',{hasText:cur}).first().click().then(()=>p.waitForURL(/cuenta/))};
 const shut=()=>p.waitForSelector('.sheet',{state:'detached'});
 const F=(l)=>S.locator('label',{hasText:l}).locator('input,select').first();
 // q: cuantas, v: valor de hoy (solo sin unidades), c: costo total
 const asset=async(t,n,q,v,c,mx,usd)=>{await F('¿Qué es?').selectOption({label:t});if(usd!=null)await S.locator('.seg label',{hasText:usd?'Dólares':'Pesos'}).click();const I=k=>S.locator(`.asset [name=${k}]`);await I('name').fill(n);
  if(await I('quantity').count()){await I('quantity').fill(q);await I('price').fill(String(c==null?0:c/q));if(mx)await S.getByText('Es una empresa mexicana').click().catch(()=>{});await p.waitForFunction(()=>!document.querySelector('.sheet').innerText.includes('Buscando '))}
  else{if(v!=null)await I('value').fill(v);if(c!=null&&await I('cost').count())await I('cost').fill(c)}};
 const next=()=>S.getByText('Agregar otro',{exact:true}).click();
 const start=async(k,i,doc)=>{cur=i||'';await p.goto(B);await p.waitForSelector('text=Hola');await p.locator('.plus').click();await S.locator('.pick',{hasText:k}).first().click();if(i)await S.locator('.pick',{hasText:i}).first().click();if(!doc&&['Afore','Plan de retiro','Seguros'].includes(k))await S.getByText('Escribirlo a mano').click()};
 const mode=l=>S.locator('.seg label',{hasText:l}).click();const yes=async()=>{await S.getByRole('button',{name:'Borrar',exact:true}).click();await p.waitForSelector('.sheet',{state:'detached'});await p.waitForSelector('.toast')};const act=l=>p.locator('.acts button',{hasText:l}).click();
 const move=async(who,k,q,m)=>{await act('Registrar movimiento');if(who)await F('¿De qué activo?').selectOption({label:who});await S.locator('.seg label',{hasText:k}).click();if(q!=null)await F('¿Cuántos?').fill(q);await S.locator('.money input').fill(String(q!=null?m/q:m));const out=S.getByText('Lo saqué');if(await out.count())await out.click();await save()};
 const quiz=async(f=()=>pick)=>{for(let i=0;i<12;i++){const o=p.locator('.opt');await p.getByText(`${i+1} de 12`).waitFor();const n=await o.count();await o.nth(Math.min(f(i),n-1)).click()}};
 await p.goto(B);await p.click('text=Crear cuenta');await p.fill('[type=email]',name.toLowerCase().replace(/ /g,'')+'@x.test');await p.fill('[type=password]','clave-larga-1');await p.click('button.primary');await p.fill('[autocomplete=given-name]',name);
 const shot=(n,full=true)=>p.waitForTimeout(350).then(()=>p.screenshot({path:`${D}/${n}.png`,fullPage:full}));
 for(const c of await p.locator('[type=checkbox]').all())await c.check();await p.click('text=Continuar');
 return{p,yes,T,has,see,S,save,shut,F,asset,next,start,mode,act,move,quiz,shot,enter:async()=>{await quiz();await p.click('text=Guardar mi perfil');await has('Agrega tu primera')},home:()=>p.goto(B).then(()=>p.waitForSelector('.donut')),row:n=>p.locator('.holding',{hasText:n}).click()}};
return{person,ok,br,B,D,errs,REV,PX,bad:()=>bad,homes:()=>homes}};
