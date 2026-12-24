// Con las restricciones encendidas (NEXT_PUBLIC_BETA=0): un documento al mes por producto.
const {chromium}=require('playwright');const B='http://localhost:3222',F=process.argv[2]+'/files/';let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log((c?'OK    ':'FALLA ')+n+(c?'':' >>> '+String(x).slice(0,600)))};
(async()=>{const br=await chromium.launch(),p=await(await br.newContext({viewport:{width:390,height:844},locale:'es-MX',timezoneId:'America/Mexico_City'})).newPage();p.setDefaultTimeout(8000);await p.route('**/api/fx',r=>r.fulfill({json:{usdmxn:20}}));await p.route('**/api/quotes?*',r=>r.fulfill({json:{us:{},cripto:{},at:Date.now()}}));
const S=p.locator('.sheet'),see=async(n,s)=>{let y=true;await p.waitForFunction(s=>document.body.innerText.includes(s),s,{timeout:6000}).catch(()=>{y=false});ok(n,y,await p.innerText('body'))};
await p.goto(B);await p.click('text=Crear cuenta');await p.fill('[type=email]','limite@x.test');await p.fill('[type=password]','clave-larga-1');await p.click('button.primary');await p.fill('[autocomplete=given-name]','Lia');for(const c of await p.locator('[type=checkbox]').all())await c.check();await p.click('text=Continuar');
for(let i=0;i<12;i++){await p.getByText(`${i+1} de 12`).waitFor();await p.locator('.opt').first().click()}
await p.click('text=Guardar mi perfil');await see('entra','Agrega tu primera');
const start=async(k,i)=>{await p.goto(B);await p.waitForSelector('text=Hola');await p.locator('.plus').click();await S.locator('.pick',{hasText:k}).first().click();await S.locator('.pick',{hasText:i}).first().click();if(k=='Bolsa')await S.getByText('Subir estado de cuenta').click()};
const up=async f=>{await S.locator('[data-doc=file]').setInputFiles(F+f);await S.getByText('Leer documento').click()};
await start('Afore','Afore SURA');await S.locator('[type=checkbox]').check();await up('ilegible.pdf');await see('un intento fallido no gasta el del mes','No pudimos leer');await S.getByText('Quitar').click();await up('afore.pdf');await see('lee el primero','Esto encontramos');await S.getByText('Está bien, guardar').click();await p.waitForSelector('.toast');
await start('Afore','Afore SURA');await see('avisa antes de subir otro','Ya subiste el documento de este mes');ok('sin boton para elegir foto',await S.getByText('Elegir foto').count()==0);ok('puede escribirlo a mano',await S.getByText('Escribirlo a mano').count()==1);await p.screenshot({path:process.argv[2]+'/lim.png'});
// aunque se salte la pantalla, el servidor lo detiene
await up('afore2.pdf');await see('el servidor tambien lo detiene','Podrás subir otro el');
await start('Bolsa','GBM');await up('foto.png');await see('otro producto si puede','Esto encontramos');
console.log(bad?bad+' FALLAS':'LIMITE BIEN');await br.close()})().catch(e=>{console.log('ABORTA',e.stack.slice(0,900));process.exit(1)});
