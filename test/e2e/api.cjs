const http=require('http'),{Pool,types}=require('pg');[1082].forEach(t=>types.setTypeParser(t,v=>v));
const pool=new Pool({host:'/var/tmp/pg',port:5544,user:'postgres',database:'postgres'});const id=s=>'"'+s.replace(/[^a-z_]/g,'')+'"';
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');const tok=u=>[b64({alg:'HS256',typ:'JWT'}),b64({sub:u.id,role:'authenticated',exp:4e9}),'x'].join('.');
const uid=q=>{try{return JSON.parse(Buffer.from((q.headers.authorization||'').split('.')[1],'base64url')).sub}catch{return null}};
const sess=u=>({access_token:tok(u),token_type:'bearer',expires_in:3600,expires_at:4e9,refresh_token:'r',user:{id:u.id,email:u.email,aud:'authenticated',last_sign_in_at:new Date().toISOString()}});
http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d).on('end',async()=>{
 const h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*','content-type':'application/json'};const send=(c,o)=>{r.writeHead(c,h);r.end(o===undefined?'':JSON.stringify(o))};
 if(q.method=='OPTIONS')return send(200,{});const u=new URL(q.url,'http://x'),j=b?JSON.parse(b):null,P=u.searchParams;
 if(u.pathname.startsWith('/auth/v1')){const p=u.pathname.slice(9);
  if(p=='signup'){try{if(!j.email.startsWith('sininvitacion'))await pool.query('insert into private.beta_invites(email) values(lower($1)) on conflict do nothing',[j.email]);const x=(await pool.query('insert into auth.users(email,pw) values($1,$2) returning *',[j.email,j.password])).rows[0];return send(200,sess(x))}catch(e){if(/sin_invitacion/.test(e.message))return send(500,{code:500,error_code:'unexpected_failure',msg:'Database error saving new user'});return send(422,{error_code:'user_already_exists',message:'x'})}}
  if(p=='token'){const x=(await pool.query('select * from auth.users where email=$1 and pw=$2',[j.email,j.password])).rows[0];return x?send(200,sess(x)):send(400,{error_code:'invalid_credentials',message:'x'})}
  if(p=='user'&&q.method=='PUT'&&uid(q)){await pool.query('update auth.users set pw=$1 where id=$2',[j.password,uid(q)]);return send(200,{id:uid(q)})}
  return p=='logout'?send(204):uid(q)?send(200,{id:uid(q)}):send(401,{})}
 if(u.pathname=='/v1/messages'){const m=j.messages[0].content,ask=m.at(-1).text,docs=m.slice(0,-1),h={legible:true,correcto:true};global.ai=(global.ai||[]).concat({model:j.model,n:docs.length,types:docs.map(d=>d.source.media_type),size:docs.map(d=>d.source.data.length)});
  const raw=Buffer.from(docs[0].source.data,'base64').toString('latin1');let o;
  if(raw.includes('ILEGIBLE'))o={...h,legible:false};
  else if(/Afore mexicana/.test(ask)){const v2=raw.includes('SEGUNDO');o={...h,institucion:'AFORE SURA, S.A. DE C.V.',fecha_corte:v2?'2026-12-20':'2026-08-31',retiro:j.model.includes('haiku')&&!v2?20000:v2?210000:200000,voluntario:10000,vivienda:v2?95000:90000,vivienda_fondo:'infonavit',total:v2?315000:300000}}
  else if(/un documento de seguro/.test(ask))o={...h,institucion:'MetLife México, S.A.',moneda:'MXN',tipo:'vida',suma_asegurada:2000000,valor_rescate:45000,prima:18000,frecuencia:'anual',renovacion:'2027-01-15',vencimiento:null};
  else o={...h,institucion:'GBM Grupo Bursátil Mexicano',fecha_corte:'2026-11-30',moneda:'MXN',total:62000,activos:[{tipo:'accion',nombre:'AAPL *',en_eeuu:true,cantidad:10,costo_promedio:3000,costo_total:null,valor:41000},{tipo:'fondo',nombre:'GBMCRE',en_eeuu:false,cantidad:null,costo_promedio:null,costo_total:20000,valor:21000}]};
  return send(200,{stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(o)}]})}
 if(u.pathname=='/ai')return send(200,global.ai||[]);
 const c=await pool.connect();try{await c.query('begin');const me=uid(q);await c.query('set local role '+(me?'authenticated':'anon'));await c.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:me})]);
  const t=u.pathname.slice(9);let out;
  if(t.startsWith('rpc/')){const k=Object.keys(j||{});out=(await c.query(`select public.${id(t.slice(4))}(${k.map((x,i)=>`${id(x)}=>$${i+1}`)}) v`,k.map(x=>!['p_ids','p_from'].includes(x)&&j[x]&&typeof j[x]=='object'?JSON.stringify(j[x]):j[x]))).rows[0].v}
  else{const F=[...P].filter(([k])=>!['select','order','offset','limit','on_conflict','columns'].includes(k));const v=[];const w=F.length?' where '+F.map(([k,x])=>x=='is.null'?`${id(k)} is null`:x.startsWith('in.(')?`${id(k)}::text=any($${v.push(x.slice(4,-1).split(',').map(y=>y.replace(/"/g,'')))})`:`${id(k)}=$${v.push(x.replace('eq.',''))}`).join(' and '):'';
   if(q.method=='GET')out=(await c.query(`select row_to_json(x) j from (select * from public.${id(t)}${w} order by ${P.get('order').split(',').map(o=>id(o.split('.')[0]))} offset ${+P.get('offset')} limit ${+P.get('limit')}) x`,v)).rows.map(x=>x.j);
   else if(q.method=='DELETE')await c.query(`delete from public.${id(t)}${w}`,v);
   else if(q.method=='PATCH'){const k=Object.keys(j);const s=k.map(x=>`${id(x)}=$${v.push(j[x])}`);await c.query(`update public.${id(t)} set ${s}${w}`,v)}
   else for(const row of [].concat(j)){const k=Object.keys(row);const oc=P.get('on_conflict')||(t=='profiles'?'user_id':null);const pf=q.headers.prefer||'';await c.query(`insert into public.${id(t)}(${k.map(id)}) values(${k.map((_,i)=>'$'+(i+1))})`+(pf.includes('resolution')?` on conflict (${oc.split(',').map(id)}) do ${pf.includes('ignore')?'nothing':'update set '+k.map(x=>`${id(x)}=excluded.${id(x)}`)}`:''),k.map(x=>row[x]&&typeof row[x]=='object'?JSON.stringify(row[x]):row[x]))}}
  await c.query('commit');send(200,out??null)}catch(e){await c.query('rollback');console.log(q.method,q.url,e.message);send(400,{code:e.code,message:e.message})}finally{c.release()}})}).listen(9922);
