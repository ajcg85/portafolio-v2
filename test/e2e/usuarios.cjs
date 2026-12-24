// 20 usuarios ficticios. Despues de cada movimiento se revisa: la cuenta, su ganancia, el activo, el Resumen y el largo plazo.
(async()=>{const T=await require('./persona.cjs')(),{person,ok,br,B,D,errs}=T;
const n=t=>t==null?null:Number(t.replace(/[^0-9.\-]/g,'')),r=x=>Math.round(x*100)/100,day=d=>{const x=new Date(Date.now()+d*864e5);return x.toLocaleDateString('sv-SE',{timeZone:'America/Mexico_City'})};
let total=0;
const user=async(name,kind,inst,steps)=>{total++;const u=await person(name);await u.enter();const {p,S,F}=u;let last=null,cur=inst;
 const acct=async()=>({v:n(await p.locator('.top3 .big').first().innerText()),g:await p.locator('.top3 .pill').count()?n((await p.locator('.top3 .pill').first().innerText()).split('(')[0]):null});
 const home=async()=>{await p.goto(B);await p.waitForSelector('main h2');await p.waitForTimeout(150);const q=async s=>await p.locator(s).count()?n(await p.locator(s).first().innerText()):0;return{now:await q('.donut .mid strong'),far:await q('.later .top strong')}};
 const enter=async()=>{await p.goto(B);await p.locator('main .row',{hasText:cur}).first().click();await p.waitForURL(/cuenta/);await p.waitForSelector('.top3 .big');await p.waitForTimeout(100)};
 // e: total y ganancia de la cuenta; far: parte a largo plazo (en pesos); k: tipo de cambio
 const check=async(what,e)=>{await enter();const a=await acct();ok(`${name}: ${what}: total ${e.v}`,Math.abs(a.v-e.v)<.02,JSON.stringify(a));if('g'in e)ok(`${name}: ${what}: ganancia ${e.g}`,e.g===null?a.g===null:a.g!==null&&Math.abs(Math.abs(a.g)-Math.abs(e.g))<.02,JSON.stringify(a));
  const body=await p.innerText('body');for(const s of e.t||[])ok(`${name}: ${what}: muestra ${s}`,body.includes(s),body);ok(`${name}: ${what}: sin datos rotos`,!/NaN|undefined|Infinity/.test(body),body);
  const h=await home(),k=e.k||1,far=(e.far||0)*k,now=e.v*k+(e.more||0)-far;ok(`${name}: ${what}: Resumen ${Math.round(now)} y ${Math.round(far)}`,Math.abs(h.now-now)<=1&&Math.abs(h.far-far)<=1,JSON.stringify(h));await enter()};
 const mv=async({who,k,q,m,cash,date,inc,error,usd,rate,note})=>{await enter();await u.act('Registrar movimiento');if(who)await F('¿De qué activo?').selectOption({label:who});await S.locator('.seg label',{hasText:k}).first().click();if(date)await S.locator('[type=date]').fill(day(date));if(q!=null)await F('¿Cuántos?').fill(String(q));if(usd!=null){await S.locator('.seg label',{hasText:usd?'Dólares':'Pesos'}).click();if(rate)await S.locator('.money input').first().fill(String(rate))}await S.locator('.money input').last().fill(String(m));if(cash)await S.getByText(cash,{exact:false}).first().click();if(inc)await S.getByText('ya incluye este movimiento').click();
  await S.locator('form > button.primary').click();if(error){await p.waitForSelector('.sheet .note.bad');const t=await S.innerText();ok(`${name}: rechaza ${k} (${error})`,t.includes(error),t);await S.locator('.x').last().click();return}
  try{await p.waitForSelector('.sheet',{state:'detached'})}catch{ok(`${name}: guarda ${k}`,false,await S.innerText())}};
 const del=async(text,error)=>{await enter();await p.click('summary');const row=p.locator('details li',{hasText:text}).first();await row.getByText('Borrar').click();if(error){const t=await S.innerText();ok(`${name}: no deja borrar (${error})`,t.includes(error),t);await S.getByText('Entendido').click()}else await u.yes()};
 const fix=async(row,f)=>{await enter();await u.row(row);await S.getByText('Corregir datos').click();await f(F,S);await S.locator('form > button.primary').click();await p.waitForSelector('.sheet',{state:'detached'})};
 const values=async(f)=>{await enter();await u.act('Actualizar valores');await f(F,S);await S.locator('form > button.primary').click();await p.waitForSelector('.sheet',{state:'detached'})};
 const drop=async row=>{await enter();await p.locator('.holding',{hasText:row}).last().click();await S.getByText('Borrar activo').click();await u.yes()};
 try{await u.start(kind,inst);await steps({...u,cur:x=>cur=x,check,mv,del,fix,values,drop,enter,home})}catch(e){ok(`${name}: termina su recorrido`,false,e.message.slice(0,500)+await p.innerText('body').catch(()=>''))}await p.close()};
const only=process.argv[3];const U=(name,...a)=>!only||only.split(',').includes(name)?user(name,...a):null;

await U('Uno','Ahorro','Nu',async u=>{ // cajita con interes: el caso reportado
 await u.asset('Apartado o cajita','Aguinaldo',null,'30000');await u.save();await u.check('alta',{v:30000,g:0});
 await u.mv({k:'Interés',m:428.7});await u.check('interes',{v:30428.7,g:428.7,t:['+$428.70','+1.4%']});await u.row('Aguinaldo');await u.shot('u1',false);
 await u.mv({k:'Depósito',m:5000});await u.check('deposito',{v:35428.7,g:428.7});await u.mv({k:'Retiro',m:10000});await u.check('retiro',{v:25428.7,g:428.7});
 await u.del('Retiro');await u.check('borra retiro',{v:35428.7,g:428.7});await u.del('Interés');await u.check('borra interes',{v:35000,g:0});
 await u.fix('Aguinaldo',F=>F('¿Cuánto pusiste al inicio?').fill('20000'));await u.check('corrige el inicio',{v:25000,g:0});
 await u.mv({k:'Retiro',m:25001,error:'Solo hay $25,000.00'});await u.mv({k:'Retiro',m:25000});await u.check('retira todo',{v:0,g:0})});
await U('Dos','Bolsa','GBM',async u=>{ // accion con precio: venta y dividendo que se quedan, compra con efectivo
 await u.asset('Acción','AAPL','10',null,'30000');await u.save();await u.check('alta',{v:40000,g:10000});
 await u.mv({k:'Venta',q:4,m:4500,cash:'Sigue en GBM'});await u.check('venta se queda',{v:24000+18000,g:12000,t:['Efectivo','$18,000.00']});
 await u.mv({who:'AAPL (Acción)',k:'Dividendo',m:300,cash:'Sigue en GBM'});await u.check('dividendo se queda',{v:42300,g:12300});
 await u.mv({who:'AAPL (Acción)',k:'Compra',q:1,m:4000,error:'de dónde salió el dinero'});await u.mv({who:'AAPL (Acción)',k:'Compra',q:5,m:4000,cash:'De mi efectivo',error:'Solo tienes $18,300.00'});
 await u.mv({who:'AAPL (Acción)',k:'Compra',q:2,m:4100,cash:'De mi efectivo'});await u.check('compra con efectivo',{v:8*4000+10100,g:12100});
 await u.del('Venta: AAPL','Después ya vendiste o usaste');await u.del('Compra: AAPL');await u.check('borra compra y regresa el efectivo',{v:42300,g:12300});
 await u.del('Dividendo');await u.del('Venta: AAPL');await u.check('todo borrado, como al inicio',{v:40000,g:10000})});
await U('Tres','Bolsa','GBM',async u=>{ // el dinero sale
 await u.asset('Acción','AAPL','10',null,'30000');await u.save();await u.mv({k:'Venta',q:5,m:4400,cash:'Lo saqué'});await u.check('venta sale',{v:20000,g:12000});
 await u.mv({k:'Dividendo',m:500,cash:'Lo saqué'});await u.check('dividendo sale',{v:20000,g:12500,t:['con ventas y dividendos']});await u.mv({k:'Compra',q:1,m:3900});await u.check('compra nueva',{v:24000,g:12600});
 await u.mv({k:'Venta',q:7,m:1,error:'Solo tienes 6'});await u.mv({k:'Venta',q:6,m:4000,cash:'Sigue en GBM'});await u.check('vende todo y queda efectivo',{v:24000,g:12600})});
await U('Cuatro','Bolsa','GBM',async u=>{ // sin precio automatico
 await u.asset('Acción','WALMEX','100',null,'6000',true);await u.save();await u.check('alta a costo',{v:6000,g:null});
 await u.values(F=>F('WALMEX').fill('66'));await u.check('escribe precio',{v:6600,g:600});await u.mv({k:'Venta',q:40,m:70,cash:'Sigue en GBM'});await u.check('venta parcial',{v:3960+2800,g:760});
 await u.fix('WALMEX',F=>F('¿Cuántas compraste?').fill('110'));await u.check('corrige cantidad',{v:70*66+2800,g:820});
 await u.mv({who:'WALMEX (Acción)',k:'Compra',q:10,m:68,cash:'Dinero nuevo'});await u.check('compra',{v:4620+680+2800,g:820})});
await U('Cinco','Fondos','Actinver',async u=>{ // fechas anteriores al valor escrito
 await u.asset('Fondo','Acti 500',null,'52000','50000');await u.save();await u.check('alta',{v:52000,g:2000});
 await u.mv({k:'Depósito',m:3000,date:-10});await u.check('deposito atrasado suma',{v:55000,g:2000});await u.mv({k:'Depósito',m:1000,date:-5,inc:true});await u.check('ya incluido no suma',{v:55000,g:1000});
 await u.mv({k:'Interés',m:250});await u.check('rendimiento',{v:55250,g:1250});await u.values(F=>F('Acti 500').fill('56000'));await u.check('valor nuevo manda',{v:56000,g:2000});await u.mv({k:'Retiro',m:6000});await u.check('retiro',{v:50000,g:2000})});
await U('Seis','Cripto','Bitso',async u=>{
 await u.asset('Cripto','BTC','0.01',null,'15000');await u.save();await u.check('alta',{v:20000,g:5000});await u.mv({k:'Venta',q:0.005,m:2100000,cash:'Sigue en Bitso'});await u.check('venta',{v:20500,g:5500});
 await u.mv({who:'BTC (Cripto)',k:'Compra',q:0.002,m:2000000,cash:'De mi efectivo'});await u.check('compra',{v:0.007*2e6+6500,g:5500});await u.mv({who:'Efectivo (Efectivo)',k:'Retiro',m:6500});await u.check('retira efectivo',{v:14000,g:5500})});
await U('Siete','Bolsa','E*Trade',async u=>{ // cuenta en dolares
 await u.asset('Acción','AAPL','10',null,'1500');await u.save();await u.check('alta',{v:2000,g:500,k:20});await u.mv({k:'Venta',q:5,m:210,cash:'Sigue en E*Trade'});await u.check('venta en dolares',{v:2050,g:550,k:20});await u.mv({who:'AAPL (Acción)',k:'Dividendo',m:10,cash:'Sigue en E*Trade'});await u.check('dividendo',{v:2060,g:560,k:20})});
await U('Ocho','Bolsa','GBM',async u=>{ // activo en dolares, venta cobrada en pesos
 await u.asset('ETF','VOO','2',null,'800',false,true);await u.save();await u.check('alta',{v:20000,g:4000});await u.mv({k:'Venta',q:1,m:10000,usd:false,rate:20,cash:'Sigue en GBM'});await u.check('cobra pesos',{v:20000,g:4000,t:['Efectivo','$10,000.00']})});
await U('Nueve','Afore','Afore SURA',async u=>{
 await u.F('¿Cuánto vale hoy?').fill('200000').catch(()=>{});await u.save();await u.check('alta',{v:200000,far:200000});await u.act('Agregar activos');await u.asset('Ahorro voluntario','Voluntario',null,'10000','10000');if(await u.S.getByText('Son parte de').count())await u.S.getByText('Son parte de').click();await u.save();await u.check('agrega voluntario',{v:210000,far:210000});
 await u.mv({who:'Voluntario (Ahorro voluntario)',k:'Depósito',m:2000});await u.check('aporta',{v:212000,far:212000});await u.mv({who:'Voluntario (Ahorro voluntario)',k:'Interés',m:100});await u.check('rendimiento',{v:212100,far:212100});await u.drop('Voluntario');await u.check('borra activo',{v:200000,far:200000})});
await U('Diez','Plan de retiro','Fintual PPR',async u=>{
 await u.asset('Fondo','Risky',null,'110000','100000');await u.save();await u.check('alta',{v:110000,g:10000,far:110000});await u.mv({k:'Depósito',m:5000});await u.check('aporta',{v:115000,g:10000,far:115000});await u.mv({k:'Interés',m:1000});await u.check('rendimiento',{v:116000,g:11000,far:116000});await u.mv({k:'Retiro',m:6000});await u.check('retira',{v:110000,g:11000,far:110000})});
await U('Once','Seguros','MetLife',async u=>{
 await u.F('Suma asegurada').fill('1000000');await u.F('Valor de rescate').fill('45000');await u.save();const see=async(v)=>{const h=await u.home();ok('Once: rescate '+v,h.far===v&&h.now===0,JSON.stringify(h));await u.enter()};await u.enter().catch(()=>{});await see(45000).catch(()=>{});
 await u.p.goto(B);await u.p.locator('main .row',{hasText:'MetLife'}).first().click();await u.p.waitForURL(/cuenta/);await u.p.click('text=Editar seguro');await u.F('Valor de rescate').fill('50000');await u.S.locator('form > button.primary').click();await u.S.waitFor({state:'detached'});const h=await u.home();ok('Once: cambia a 50000',h.far===50000,JSON.stringify(h))});
await U('Doce','Ahorro','Nu',async u=>{ // plazos: corto y largo
 await u.asset('CETES o bono','CETES',null,null,'10000');await u.S.locator('[name=term]').selectOption('d28');await u.next();await u.asset('CETES o bono','Bono M',null,null,'50000');await u.S.locator('[name=term]').selectOption('y5');await u.save();await u.check('alta',{v:60000,far:50000});
 await u.mv({who:'Bono M (CETES o bono)',k:'Interés',m:800});await u.check('interes del bono',{v:60800,g:800,far:50800});await u.mv({who:'CETES (CETES o bono)',k:'Interés',m:70});await u.check('interes del cete',{v:60870,g:870,far:50800});
 await u.fix('Bono M',F=>F('¿Cuándo vence?').fill(day(90)));await u.check('acorta el plazo',{v:60870,g:870,far:0});await u.drop('CETES');await u.check('borra cetes',{v:50800,g:800})});
await U('Trece','Ahorro','Klar',async u=>{ // solo el total
 await u.mode('Solo el total');await u.F('¿Cuánto vale hoy?').fill('7000');await u.save();await u.check('alta',{v:7000,g:null});await u.mv({k:'Interés',m:50});await u.check('interes',{v:7050});await u.mv({k:'Depósito',m:950});await u.check('deposito',{v:8000});await u.mv({k:'Retiro',m:8000});await u.check('retira todo',{v:0})});
await U('Catorce','Bolsa','GBM',async u=>{ // total que luego se desglosa
 await u.mode('Solo el total');await u.F('¿Cuánto vale hoy?').fill('100000');await u.F('aportado').fill('80000');await u.save();await u.check('total',{v:100000,g:20000});await u.act('Agregar activos');await u.asset('Acción','AAPL','10',null,'30000');await u.save();await u.check('desglosa sin cambiar',{v:100000,g:20000});
 await u.mv({who:'AAPL (Acción)',k:'Venta',q:5,m:4000,cash:'Sigue en GBM'});await u.check('venta al mismo precio',{v:100000,g:20000});await u.mv({who:'Sin desglosar',k:'Retiro',m:10000});await u.check('retira de sin desglosar',{v:90000,g:20000})});
await U('Quince','Bolsa','GBM',async u=>{ // mover y borrar
 await u.asset('Acción','AAPL','10',null,'30000');await u.next();await u.asset('ETF','VOO','1',null,'9000');await u.save();await u.check('alta',{v:50000,g:11000});await u.mv({who:'AAPL (Acción)',k:'Venta',q:5,m:4000,cash:'Sigue en GBM'});
 await u.enter();await u.row('AAPL');await u.S.getByText('Mover a otra').click();await u.S.getByText('Una que todavía no agrego').click();await u.S.locator('.pick',{hasText:'Actinver'}).first().click();await u.p.waitForSelector('.sheet',{state:'detached'});await u.check('al mover el patrimonio no cambia',{v:30000,more:20000,g:1000});
 await u.drop('VOO');await u.check('borra VOO',{v:20000,more:20000});await u.enter();await u.p.click('text=Borrar toda la cuenta');await u.yes();const h=await u.home();ok('Quince: queda la otra cuenta',h.now===20000,JSON.stringify(h))});
await U('Dieciseis','Bolsa','GBM',async u=>{ // FIBRA y seleccion multiple
 await u.asset('FIBRA','FUNO11','200',null,'5000');await u.next();await u.asset('Efectivo','Efectivo',null,'1000');await u.save();await u.check('alta',{v:6000,g:0});await u.mv({who:'FUNO11 (FIBRA)',k:'Dividendo',m:120,cash:'Sigue en GBM'});await u.check('distribucion',{v:6120,g:120});await u.values(F=>F('FUNO11').fill('27'));await u.check('precio nuevo',{v:5400+1120,g:520});
 await u.enter();await u.p.getByText('Seleccionar').click();await u.p.locator('.holding',{hasText:'Efectivo'}).click();await u.p.getByText('Borrar (1)').click();await u.yes();await u.check('borra efectivo',{v:5400,g:520})});
await U('Diecisiete','Ahorro','Nu',async u=>{ // efectivo en dolares dentro de cuenta en pesos
 await u.asset('Efectivo','Dólares',null,'100',null,false,true);await u.next();await u.asset('Plazo fijo o pagaré','Pagaré',null,'10000');await u.S.locator('[name=term]').selectOption('d91');await u.save();await u.check('alta',{v:12000,g:0});await u.mv({who:'Dólares (Efectivo)',k:'Interés',m:5});await u.check('interes en dolares',{v:12100,g:100});await u.mv({who:'Pagaré (Plazo fijo o pagaré)',k:'Interés',m:260});await u.check('interes pagare',{v:12360,g:360});await u.mv({who:'Dólares (Efectivo)',k:'Depósito',m:1000,usd:false,rate:20});await u.check('deposita pesos',{v:13360,g:360})});
await U('Dieciocho','Fondos','GBM',async u=>{ // fondo sin costo
 await u.asset('Fondo','GBMCRE',null,'20000');await u.save();await u.check('sin costo',{v:20000,g:null,t:['Falta el costo']});await u.mv({k:'Interés',m:200});await u.check('rendimiento',{v:20200,g:null});await u.fix('GBMCRE',F=>F('¿Cuánto pusiste al inicio?').fill('18000'));await u.check('agrega costo',{v:20200,g:2200})});
await U('Diecinueve','Otro',null,async u=>{
 await u.F('Nombre').fill('Terreno');u.cur('Terreno');await u.asset('Otro','Lote',null,'300000');await u.save();await u.check('alta',{v:300000});await u.mv({k:'Depósito',m:20000});await u.check('mejora',{v:320000});await u.values((F,S)=>S.locator('.money input').first().fill('350000'));await u.check('nuevo valor',{v:350000})});
await U('Veinte','Bolsa','GBM',async u=>{ // fechas imposibles y cambio de moneda
 await u.asset('Acción','AAPL','2',null,'6000');await u.save();await u.mv({k:'Compra',q:3,m:3500});await u.check('compra',{v:20000,g:3500});await u.mv({k:'Venta',q:5,m:4000,date:-3,cash:'Lo saqué',error:'todavía no tenías'});await u.del('Compra');await u.check('borra compra',{v:8000,g:2000});
 await u.fix('AAPL',async(F,S)=>{await S.locator('.seg label',{hasText:'Dólares'}).click();await F('Precio de compra').fill('150')});await u.check('cambia a dolares',{v:8000,g:2000});await u.drop('AAPL');await u.enter();const t=await u.p.innerText('body');ok('Veinte: cuenta vacia en cero',t.includes('$0.00'),t)});
console.log('usuarios:',total);console.log('errores navegador:',errs.length?errs:'ninguno');console.log(T.bad()?T.bad()+' FALLAS':'TODO BIEN');await br.close()})().catch(e=>{console.log('ABORTA',e.stack.slice(0,1500));process.exit(1)});
