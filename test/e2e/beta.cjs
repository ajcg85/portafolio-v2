// Invitados y comentarios.
const {chromium}=require('playwright'),{execSync}=require('child_process'),fs=require('fs');const B='http://localhost:3222',D=process.argv[2];const sql=q=>execSync('psql -qAt',{input:q}).toString().trim();
(async()=>{const b=await chromium.launch();let bad=0;const ok=(n,c)=>{console.log(c?'ok':'FALLA',n);if(!c)bad++};
const c=await b.newContext({viewport:{width:390,height:844},locale:'es-MX',timezoneId:'America/Mexico_City',acceptDownloads:true}),p=await c.newPage();p.setDefaultTimeout(8000);
for(const r of['fx','udi','quotes*'])await p.route('**/api/'+r,x=>x.fulfill({json:{}}));
const alta=async m=>{await p.goto(B);await p.click('text=Crear cuenta');await p.fill('[type=email]',m);await p.fill('[name=nueva]','Clave-larga-1');await p.click('button.primary')};
await alta('sininvitacion@x.test');await p.waitForSelector('.note.bad');ok('sin invitacion no entra',(await p.innerText('.note.bad')).includes('invitación'));await p.screenshot({path:D+'/b1.png'});ok('no se creo el usuario',sql("select count(*) from auth.users where email like 'sininv%'")==='0');
await alta('Beta@x.test');await p.waitForSelector('[autocomplete=given-name]');ok('invitado entra',true);
await p.click('button:text-is("Salir")');await p.waitForSelector('text=Entra a tu cuenta');
execSync(`psql -q -v ON_ERROR_STOP=1`,{input:"insert into private.beta_invites(email) values('demo@ajcg.com.mx') on conflict do nothing"});
await alta('demo@ajcg.com.mx');await p.waitForSelector('[autocomplete=given-name]');execSync('psql -q -f /home/claude/portafolio-v2/scripts/demo.sql');await p.goto(B+'/ajustes');await p.waitForSelector('fieldset input');for(const x of await p.locator('fieldset input').all())await x.check();await p.click('button.primary');
await p.click('text=Enviar comentario');await p.selectOption('dialog select','Perfil');await p.fill('dialog textarea','El menú tapa un botón <b>x</b>');await p.screenshot({path:D+'/b2.png'});await p.click('dialog button.primary');await p.waitForSelector('text=Gracias, recibimos tu comentario');
ok('se guarda',sql('select place,screen,message from public.feedback')==='Perfil|390x844|El menú tapa un botón <b>x</b>');
const [d]=await Promise.all([p.waitForEvent('download'),p.click('text=Descargar mis datos')]);const j=JSON.parse(fs.readFileSync(await d.path()));ok('la descarga incluye comentarios y cuentas',j.feedback.length===1&&j.accounts.length>0);
sql("insert into public.feedback(user_id,message,place) select id,'x','x' from auth.users,generate_series(1,19) where email='demo@ajcg.com.mx'");
await p.click('text=Enviar comentario');await p.selectOption('dialog select','Perfil');await p.fill('dialog textarea','otro');await p.click('dialog button.primary');await p.waitForSelector('dialog .note.bad');ok('tope diario',(await p.innerText('dialog .note.bad')).includes('20 comentarios'));
console.log(bad?bad+' FALLAS':'TODO BIEN');await b.close()})().catch(e=>{console.log('ERR',e.stack.slice(0,900));process.exit(1)});
