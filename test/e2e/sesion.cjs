// Contrasena, perfil, salir y cierre por inactividad.
(async()=>{const T=await require('./persona.cjs')(),{person,ok,br,B,D,errs}=T;
const u=await person('Sesi'),{p,S}=u;const body=()=>p.innerText('body'),has=async(n,t)=>{let y=true;await p.waitForFunction(t=>document.body.innerText.includes(t),t,{timeout:6000}).catch(()=>{y=false});ok(n,y,await body())};
await u.enter();await p.goto(B+'/ajustes');await has('ajustes muestra el correo','sesi@x.test');await p.screenshot({path:D+'/s2.png',fullPage:true});
await p.click('text=Cambiar contraseña');await S.locator('[name=actual]').fill('equivocada');await S.locator('[name=nueva]').fill('Nueva-clave-2');await p.screenshot({path:D+'/s3.png'});await S.getByText('Guardar contraseña').click();await has('pide la actual correcta','Tu contraseña actual no es correcta');
await S.locator('[name=actual]').fill('Clave-larga-1');await S.getByText('Guardar contraseña').click();await has('cambia','Contraseña actualizada');
await p.goto(B+'/perfil');await has('perfil con montaña','Tu nivel de riesgo');ok('perfil ya no tiene Salir',await p.getByRole('button',{name:'Salir'}).count()===0);await p.goto(B);await has('inicio','Hola');await p.getByRole('button',{name:'Salir'}).click();await has('salir cierra','Entra a tu cuenta');ok('sin datos en pantalla',!(await body()).includes('sesi@x.test'));
const login=async c=>{await p.fill('[type=email]','sesi@x.test');await p.fill('[type=password]',c);await p.click('button.primary')};
await login('Clave-larga-1');await has('la anterior ya no sirve','Correo o contraseña incorrectos');await login('Nueva-clave-2');await has('la nueva si','Hola');
await p.clock.install();await p.goto(B);await has('entra','Hola');await p.clock.runFor(10*60000);await p.mouse.move(50,50);await p.mouse.move(90,90);await p.clock.runFor(15*60000);ok('con actividad sigue abierta',(await body()).includes('Hola'));
await p.clock.runFor(4.5*60000);await has('avisa antes','¿Sigues ahí?');await p.screenshot({path:D+'/s4.png'});await S.getByText('Seguir aquí').click();await p.clock.runFor(5*60000);ok('seguir aqui la mantiene',(await body()).includes('Hola'));
await p.clock.runFor(16*60000);await has('cierra sola','pasaron 20 minutos sin actividad');await p.screenshot({path:D+'/s5.png'});
await login('Nueva-clave-2');await has('vuelve a entrar','Hola');
await p.evaluate(()=>localStorage.setItem('portafolio-activo',String(Date.now()-21*60000)));
await p.evaluate(()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('sb-')),v=JSON.parse(localStorage.getItem(k));v.user.last_sign_in_at=new Date(Date.now()-3600000).toISOString();localStorage.setItem(k,JSON.stringify(v))});
let leaked=false;p.on('request',r=>{if(r.url().includes('/rest/v1/accounts'))leaked=true});await p.goto(B);await has('al volver tarde pide entrar','Entra a tu cuenta');ok('y no carga tus cuentas',!leaked);
{const w=await(await br.newContext({viewport:{width:390,height:844}})).newPage();await w.goto(B);await w.click('text=Crear cuenta');await w.fill('[type=email]','debil@x.test');await w.fill('[name=nueva]','debil');await w.click('button.primary');ok('no acepta contrasena debil',await w.locator('.rules .ok').count()===1&&await w.locator('[name=nueva]').count()===1);await w.screenshot({path:D+'/s1.png'});}
console.log('errores navegador:',errs.length?errs:'ninguno');console.log(T.bad()?T.bad()+' FALLAS':'TODO BIEN');await br.close()})().catch(e=>{console.log('ABORTA',e.stack.slice(0,1500));process.exit(1)});
