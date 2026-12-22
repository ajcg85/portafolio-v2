const {chromium}=require('playwright');const B='http://localhost:3222',D=process.argv[2];let bad=0;const errs=[];
const ok=(n,c,x='')=>{if(!c)bad++;console.log((c?'OK    ':'FALLA ')+n+(c?'':'\n   >>> '+x.replace(/\n+/g,' | ').slice(0,700)))};
(async()=>{const br=await chromium.launch();
const person=async(name,vp={width:390,height:844})=>{const c=await br.newContext({viewport:vp,locale:'es-MX',timezoneId:'America/Mexico_City'});const p=await c.newPage();p.setDefaultTimeout(7000);
 p.on('pageerror',e=>errs.push(name+': '+e.message));p.on('console',m=>{if(m.type()=='error'&&!/40\d|422/.test(m.text()))errs.push(name+': '+m.text())});p.on('dialog',d=>d.accept());await p.route('**/api/fx',r=>r.fulfill({json:{usdmxn:20}}));
 const T=()=>p.innerText('body');const has=async s=>{try{await p.waitForFunction(s=>document.body.innerText.includes(s),s,{timeout:4000});return true}catch{return false}};
 const see=async(n,...ss)=>{let m=[];for(const s of ss)if(!await has(s))m.push(s);const t=await T();ok(name+': '+n,!m.length&&!/NaN|undefined|Infinity/.test(t),'falta '+JSON.stringify(m)+' en '+t)};
 const S=p.locator('.sheet');const save=()=>S.locator('button.primary').click();const shut=()=>p.waitForSelector('.sheet',{state:'detached'});
 const F=(l)=>S.locator('label',{hasText:l}).locator('input,select').first();
 const asset=async(t,n,q,v,c)=>{await F('Tipo').selectOption({label:t});await S.locator('.asset .two').first().locator('input').fill(n);if(q!=null)await S.locator('.asset > label input').fill(q);await F('¿Cuánto vale hoy?').fill(v);if(c!=null)await F('¿Cuánto pusiste?').fill(c)};
 const next=()=>S.getByText('Agregar y poner otro').click();
 const start=async(k,i)=>{await p.goto(B);await p.waitForSelector('text=Hola');const f=p.locator('.fab');if(await f.count())await f.click();else await p.locator('button',{hasText:'Agregar cuenta'}).click();await S.locator('.pick',{hasText:k}).first().click();if(i)await S.locator('.pick',{hasText:i}).first().click()};
 const mode=l=>S.locator('.seg label',{hasText:l}).click();const act=l=>p.locator('main .actions button',{hasText:l}).click();
 const move=async(who,k,q,m)=>{await act('Registrar movimiento');if(who)await F('¿De qué activo?').selectOption({label:who});await S.locator('.seg label',{hasText:k}).click();if(q!=null)await F('¿Cuántos?').fill(q);await S.locator('.money input').fill(m);await save()};
 await p.goto(B);await p.click('text=Crear cuenta');await p.fill('[type=email]',name.toLowerCase().replace(/ /g,'')+'@x.test');await p.fill('[type=password]','clave-larga-1');await p.click('button.primary');await p.fill('[autocomplete=given-name]',name);
 for(const f of await p.locator('fieldset').all()){const r=f.locator('[type=radio]');if(await r.count())await r.nth(1).check()}for(const c of await p.locator('[type=checkbox]').all())await c.check();await p.click('text=Continuar');await has('Agrega tu primera');
 return{p,T,has,see,S,save,shut,F,asset,next,start,mode,act,move,shot:(n,full=true)=>p.waitForTimeout(250).then(()=>p.screenshot({path:`${D}/${n}.png`,fullPage:full})),home:()=>p.goto(B),row:n=>p.locator('.rowbtn',{hasText:n}).click()}};

{ // 1. Caso reportado: solo total en GBM y despues desglosar
 const u=await person('Total primero');await u.start('Bolsa','GBM');await u.shot('a1',false);await u.mode('Solo el total');await u.F('¿Cuánto vale hoy?').fill('100000');await u.F('aportado').fill('80000');await u.save();
 await u.see('avisa que falta desglosar','$100,000.00','Solo tenemos el total','Sin desglosar','Ganas $20,000.00');
 await u.act('Agregar activos');await u.asset('Acción','aapl','10','40000','30000');await u.see('dice cuanto falta','Faltarían $60,000.00');await u.shot('a2',false);await u.next();await u.asset('ETF','VOO','5.5','35000','30000');await u.save();await u.shut();
 await u.see('total y ganancia no cambian','$100,000.00','AAPL','VOO','40.0% de la cuenta','$25,000.00','Ganas $20,000.00');await u.shot('a3');
 await u.act('Agregar activos');await u.asset('Efectivo','Efectivo',null,'25000','20000');await u.see('avisa que queda completo','desglosada por completo');await u.save();await u.shut();ok('Total primero: ya no hay sin desglosar',!(await u.T()).includes('Sin desglosar'),await u.T());await u.see('total final','$100,000.00','Ganas $20,000.00');
 await u.act('Agregar activos');await u.asset('Acción','AAPL','1','10','10');await u.save();await u.see('no duplica un activo','ya está en esta cuenta');await u.S.locator('header button').click();await u.shut();
 await u.start('Bolsa','E*Trade');await u.asset('Acción','AAPL','8.46','2000','1500');await u.save();await u.see('dolares','$2,000.00 USD','Ganas $500.00 USD');
 await u.start('Fondos','Actinver');for(const[n,v]of[['Acti 500','240000'],['ActiMed','70000'],['ActiGob','36000']]){await u.asset('Fondo',n,null,v);await u.next()}await u.asset('Fondo','Acti IA',null,'41000');await u.save();await u.see('ultimo fondo se guarda aunque no toque "poner otro"','$387,000.00','Acti 500','Acti IA');
 await u.home();await u.see('patrimonio 100000+2000*20+387000','$527,000');await u.p.locator('.seg label',{hasText:'Por activo'}).click();await u.see('por activo','Fondos','73.4%','Acciones','15.2%','ETF','6.6%','Efectivo y ahorro','4.7%');await u.shot('a4');
 ok('Total primero: sin scroll horizontal',!await u.p.evaluate(()=>document.documentElement.scrollWidth>innerWidth));await u.p.setViewportSize({width:1280,height:850});await u.shot('a5',false)}
{ // 2. Ahorro y CETES
 const u=await person('Ahorradora');await u.start('Ahorro','Nu');await u.asset('Apartado o cajita','Vacaciones',null,'15000');await u.next();await u.asset('Apartado o cajita','Emergencias',null,'50000','48000');await u.next();await u.save();await u.see('cajitas','$65,000.00','Vacaciones','Emergencias');
 await u.move('Vacaciones (Apartado o cajita)','Depósito',null,'2000');await u.shut();await u.see('deposito a una cajita','$67,000.00','$17,000.00');await u.move('Vacaciones (Apartado o cajita)','Retiro',null,'99999');await u.see('no retira de mas','Solo hay $17,000.00');await u.S.locator('.money input').fill('17000');await u.save();await u.shut();await u.see('retiro total','$50,000.00');
 await u.move('Emergencias (Apartado o cajita)','Interés',null,'300');await u.shut();await u.see('interes suma a ganancia','$50,000.00');
 await u.start('Ahorro','Cetesdirecto');await u.asset('Plazo fijo','CETES 28',null,'20000');await u.save();await u.see('cetes en ahorro','$20,000.00')}
{ // 3. Cripto
 const u=await person('Cripto');await u.start('Cripto','Bitso');await u.save();await u.see('error si no pone nada','Agrega al menos un activo');await u.asset('Cripto','btc','','5000');await u.save();await u.see('pide cantidad','Escribe cuánto tienes de BTC');await u.asset('Cripto','btc','0.00251234','5000','4000');await u.save();await u.see('fracciones','BTC','0.00251234','Ganas $1,000.00');
 await u.move(null,'Compra','0.001','2500');await u.shut();await u.see('compra','$7,500.00','0.00351234');await u.move(null,'Venta','1','10');await u.see('no vende de mas','Solo tienes 0.00351234');await u.F('¿Cuántos?').fill('0.00351234');await u.S.locator('.money input').fill('8000');await u.save();await u.shut();await u.see('venta total deja 0 y conserva ganancia','$0.00','Ganas $1,500.00');
 await u.act('Agregar activos');await u.asset('Cripto','ETH','1','60000');await u.save();await u.shut();await u.see('agrega despues de vender','ETH','$60,000.00')}
{ // 4. Retiro
 const u=await person('Retiro');await u.start('Afore','Afore SURA');await u.F('¿Cuánto vale hoy?').fill('300000');await u.save();await u.see('afore solo total','$300,000.00');await u.act('Agregar activos');await u.asset('Ahorro voluntario','Voluntario',null,'40000','35000');await u.save();await u.shut();await u.see('separa voluntario','$300,000.00','$260,000.00','Voluntario');
 await u.act('Actualizar valores');await u.shot('d1',false);const m=u.S.locator('.money input');await m.nth(0).fill('42000');await m.nth(1).fill('265000');await u.save();await u.shut();await u.see('actualiza todos juntos','$307,000.00','$42,000.00','$265,000.00');
 await u.move('Sin desglosar','Depósito',null,'1000');await u.shut();await u.see('deposito a lo no desglosado','$308,000.00');
 await u.start('Plan de retiro','GBM PPR');await u.asset('ETF','VOO','2','20000','18000');await u.next();await u.asset('Fondo','Fondo deuda','1500','10000');await u.save();await u.see('ppr mixto','$30,000.00','VOO');ok('Retiro: sin ganancia total si falta un costo',!(await u.p.locator('.gain').count()))}
{ // 5. Correcciones, seguros y otros
 const u=await person('Correcciones');await u.start('Seguros','MetLife');const m=u.S.locator('.money input');await m.nth(0).fill('2000000');await m.nth(1).fill('30000');await u.save();await u.see('seguro','$2,000,000.00','$30,000.00');
 await u.start('Bolsa','Otra institución');await u.F('Nombre').fill('Mi broker');await u.asset('Acción','APPL','3','9000','6000');await u.save();await u.row('APPL');await u.shot('e1',false);await u.S.getByText('Corregir nombre o tipo').click();await u.F('Nombre').fill('aapl');await u.save();await u.shut();await u.see('corrige clave mal escrita','AAPL','$9,000.00');
 await u.p.getByText('Cambiar nombre').click();await u.F('Nombre').fill('Broker principal');await u.save();await u.shut();await u.see('cambia nombre','Broker principal');
 await u.row('AAPL');await u.S.locator('.actions button',{hasText:'Dividendo'}).click();await u.S.locator('.money input').fill('50');await u.save();await u.shut();await u.see('dividendo desde el activo','$9,000.00','Ganas $3,050.00');
 await u.p.locator('summary').click();await u.see('historial con nombre','Dividendo: AAPL');await u.p.locator('.row',{hasText:'Dividendo'}).getByText('Borrar').click();await u.see('borrar registro recalcula','Ganas $3,000.00');
 await u.row('AAPL');await u.S.getByText('Borrar activo').click();await u.shut();await u.see('borrar activo','$0.00');
 await u.start('Otro');await u.F('Nombre').fill('Préstamo a un amigo');await u.asset('Otro','Préstamo',null,'5000');await u.save();await u.see('otro','$5,000.00');
 await u.start('Ahorro','Klar');await u.mode('Solo el total');await u.F('¿Cuánto vale hoy?').fill('7000');await u.save();await u.move(null,'Retiro',null,'2000');await u.shut();await u.see('cuenta simple sin activos','$5,000.00');await u.act('Actualizar valores');await u.S.locator('.money input').fill('5100');await u.save();await u.shut();await u.see('valor simple','$5,100.00');
 await u.home();await u.see('patrimonio 30000+0+5000+5100','$40,100')}
console.log('errores navegador:',errs.length?errs:'ninguno');console.log(bad?bad+' FALLAS':'TODO BIEN');await br.close()})().catch(e=>{console.log('ABORTA',e.stack.slice(0,1200));process.exit(1)});
