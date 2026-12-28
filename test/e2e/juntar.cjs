// Una sola cuenta por institucion.
(async()=>{const T=await require('./persona.cjs')(),{person,ok,br,B,D,errs}=T;const {Pool}=require('pg');const db=new Pool({host:'/var/tmp/pg',port:5544,user:'postgres',database:'postgres'});
const u=await person('Junta'),{p,S}=u;await u.enter();const num=t=>Number(t.replace(/[^0-9.\-]/g,'')),total=async()=>{await p.goto(B);await p.waitForSelector('.donut .mid strong');await p.waitForTimeout(400);return[num(await p.locator('.donut .mid strong').innerText()),await p.locator('.donut .mid em').count()?num((await p.locator('.donut .mid em').innerText()).split('(')[0]):0]};
await u.start('Bolsa','GBM');await u.asset('Acción','AAPL','10',null,'30000');await u.save();
await u.start('Fondos','GBM');await u.see('avisa que ya existe','Ya tienes GBM');await u.shot('j1',false);await u.asset('Fondo','GBMCRE',null,'12000','10000');await u.save();await u.home();
ok('queda una sola cuenta GBM',await p.locator('main .row',{hasText:'GBM'}).count()===1);await u.see('todo adentro','$52,000');
await u.start('Ahorro','Nu');await u.asset('Apartado o cajita','Caja',null,'5000');await u.save();await u.start('Fondos','Nu');await u.see('Nu: ahorro y fondos juntos','Ya tienes Nu');await u.asset('Fondo','Fondo Nu',null,'1000','1000');await u.save();
await u.start('Plan de retiro','GBM PPR');await u.asset('Fondo','Retiro',null,'8000','8000');await u.save();await u.see('el PPR sigue aparte','GBM PPR');
// el servidor tampoco permite otra GBM
const id=(await db.query("select id from auth.users where email='junta@x.test'")).rows[0].id,c=await db.connect();await c.query('begin');await c.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:id})]);await c.query('set local role authenticated');
const r=await c.query("select create_account(p_institution_id=>'gbm',p_name=>'GBM',p_kind=>'fondo',p_currency=>'MXN',p_value=>1,p_as_of=>current_date)").then(()=>'paso').catch(e=>e.code);await c.query('rollback');c.release();ok('el servidor rechaza repetirla',r==='23505',r);await db.end();
ok('sin avisos',!(await p.innerText('body')).includes('Juntarlas'));await u.home();await u.shot('j2');
console.log('errores navegador:',errs.length?errs:'ninguno');console.log(T.bad()?T.bad()+' FALLAS':'TODO BIEN');await br.close()})().catch(e=>{console.log('ABORTA',e.stack.slice(0,1500));process.exit(1)});
