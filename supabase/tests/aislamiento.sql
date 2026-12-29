-- Correr en cada cambio de base. Termina en error a proposito para revertir todo:
-- debe decir "RESULTADO ... 0 fallas".
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); acc uuid; ids uuid[]; n int; t text; bad int := 0; r text := '';
begin
  begin insert into auth.users(id, email) values (gen_random_uuid(), a||'@sininvitacion.test'); bad:=bad+1; r:=r||' entra sin invitacion'; exception when others then null; end;
  insert into private.beta_invites(email) values (a||'@prueba.test'), (b||'@prueba.test');
  insert into auth.users(id, email) values (a, a||'@prueba.test'), (b, b||'@prueba.test');
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true);
  acc := public.create_account('seg-gnp','A','seguro','MXN',10,20,current_date,'{"policy_type":"vida","insured_amount":100}','[{"name":"X","asset_type":"accion","quantity":1,"value":5,"cost":4}]');
  select array_agg(id) into ids from public.assets;
  insert into public.profiles(display_name) values ('A');
  insert into public.consents(document,version) values ('terminos','1'),('lectura_ia','1');
  perform public.start_document_read('afore');
  for n in 1..20 loop insert into public.feedback(message,place,screen) values ('hola','Resumen','390x844'); end loop;
  begin insert into public.feedback(message,place) values ('de mas','Resumen'); bad:=bad+1; r:=r||' pasa el tope de comentarios'; exception when others then null; end;
  begin perform 1 from private.beta_invites; bad:=bad+1; r:=r||' lee invitados'; exception when others then null; end;
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  foreach t in array array['profiles','accounts','assets','transactions','balance_snapshots','insurance_policies','document_reads','consents','feedback'] loop
    execute format('select count(*) from public.%I', t) into n; if n <> 0 then bad := bad+1; r := r||' B lee '||t; end if;
  end loop;
  update public.accounts set name='x' where id=acc; get diagnostics n = row_count; if n<>0 then bad:=bad+1; r:=r||' B edita'; end if;
  delete from public.accounts where id=acc; get diagnostics n = row_count; if n<>0 then bad:=bad+1; r:=r||' B borra'; end if;
  begin insert into public.balance_snapshots(account_id,as_of,value) values (acc,current_date,1); bad:=bad+1; r:=r||' B escribe en A'; exception when others then null; end;
  begin perform public.add_assets(acc,'[{"name":"Y","asset_type":"etf","quantity":1,"value":5,"cost":4}]'); bad:=bad+1; r:=r||' B agrega activo en A'; exception when others then null; end;
  begin perform public.move_assets((select array_agg(x) from unnest(ids) x), null, null, 'robo', 'bolsa'); bad:=bad+1; r:=r||' B mueve activos de A'; exception when others then null; end;
  perform public.fix_asset(ids[1],'x','accion','us','USD',20);
  begin insert into public.accounts(user_id,name,kind) values (a,'x','bolsa'); bad:=bad+1; r:=r||' B suplanta'; exception when others then null; end;
  perform public.delete_my_account();
  execute 'reset role';
  select count(*) into n from public.assets where id=ids[1] and name='X' and currency='MXN' and account_id=acc; if n<>1 then bad:=bad+1; r:=r||' B altero activo de A'; end if;
  select count(*) into n from auth.users where id=a; if n<>1 then bad:=bad+1; r:=r||' B borro a A'; end if;
  select count(*) into n from auth.users where id=b; if n<>0 then bad:=bad+1; r:=r||' B no se borro'; end if;
  execute 'set local role anon'; perform set_config('request.jwt.claims','{"role":"anon"}', true);
  foreach t in array array['profiles','accounts','assets','transactions','balance_snapshots','insurance_policies','document_reads','consents','institutions'] loop
    begin execute format('select 1 from public.%I', t); bad:=bad+1; r:=r||' anon lee '||t; exception when insufficient_privilege then null; end;
  end loop;
  begin perform public.delete_my_account(); bad:=bad+1; r:=r||' anon borra'; exception when insufficient_privilege then null; end;
  raise exception 'RESULTADO (revertido): % fallas %', bad, r;
end $$;
