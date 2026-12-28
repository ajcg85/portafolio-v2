-- Llena la cuenta demo@ajcg.com.mx con datos ficticios. Correrlo otra vez la deja como nueva.
-- Solo toca esa cuenta. El usuario se crea desde la app; aqui no hay contrasenas.
do $$
declare
  u uuid; acc uuid; ast uuid; c jsonb; a jsonb; m jsonb; d0 date;
  spec jsonb := '[
  {"i":"gbm","n":"GBM","k":"bolsa","assets":[
    {"n":"AAPL","t":"accion","m":"us","c":"USD","q":12,"cost":2820,"v":5185.05,"mv":[["compra",120,894,3],["dividendo",45,11.7,null,"USD"]]},
    {"n":"VOO","t":"etf","m":"us","c":"USD","q":8,"cost":4560,"v":6799.1,"mv":[["compra",60,1280,2]]},
    {"n":"NVDA","t":"accion","m":"us","c":"USD","q":30,"cost":3300,"v":2836.6,"mv":[["venta",150,1680,10,"USD"]]},
    {"n":"MSFT","t":"accion","m":"us","c":"USD","q":4,"cost":1980,"v":1866.52},
    {"n":"FUNO11","t":"fibra","m":"mx","q":800,"cost":19200,"v":21600,"mv":[["dividendo",75,640,null,"MXN"]]}]},
  {"i":"etrade","n":"E*Trade","k":"bolsa","c":"USD","assets":[
    {"n":"QQQ","t":"etf","m":"us","q":5,"cost":2650,"v":3404.2},
    {"n":"GOOG","t":"accion","m":"us","q":10,"cost":1900,"v":2892}]},
  {"i":"nu","n":"Nu","k":"ahorro","assets":[
    {"n":"Fondo de emergencia","t":"apartado","cost":60000,"mv":[["deposito",300,5000],["deposito",200,5000],["deposito",100,5000],["interes",30,5480]]},
    {"n":"Viaje a Japón","t":"apartado","cost":25000,"mv":[["deposito",90,8000],["retiro",40,3500],["interes",30,2140]]}]},
  {"i":"cetesdirecto","n":"Cetesdirecto","k":"ahorro","assets":[
    {"n":"CETES 28 días","t":"deuda","cost":40000,"v":40180,"due":16,"d":12},
    {"n":"CETES 1 año","t":"deuda","cost":50000,"v":51900,"due":210,"d":154},
    {"n":"Bono M 5 años","t":"deuda","cost":80000,"v":83400,"due":1500}]},
  {"i":"actinver","n":"Actinver","k":"fondo","assets":[
    {"n":"Fondo de acciones EE. UU.","t":"fondo","cost":80000,"v":101700,"mv":[["deposito",180,10000]]},
    {"n":"Fondo de deuda","t":"fondo","cost":35000,"v":36900}]},
  {"i":"bitso","n":"Bitso","k":"cripto","assets":[
    {"n":"BTC","t":"cripto","m":"cripto","q":0.03,"cost":38000,"v":39540,"mv":[["compra",25,9900,0.01]]},
    {"n":"ETH","t":"cripto","m":"cripto","q":0.5,"cost":17900,"v":15760}]},
  {"i":"afore-sura","n":"Afore SURA","k":"afore","assets":[
    {"n":"Ahorro para el retiro","t":"siefore","v":386000},
    {"n":"Ahorro voluntario","t":"voluntario","cost":24000,"v":26150},
    {"n":"Infonavit","t":"vivienda","v":142500}]},
  {"i":"ppr-fintual","n":"Fintual PPR","k":"ppr","assets":[
    {"n":"Plan de retiro","t":"fondo","cost":84000,"v":108300,"mv":[["deposito",150,12000]]}]},
  {"i":"seg-metlife","n":"MetLife","k":"seguro","p":["vida",2000000,48500,18400,95]},
  {"i":"seg-gnp","n":"GNP Seguros","k":"seguro","p":["gastos_medicos",50000000,null,26900,40]}]';
begin
  perform set_config('timezone', 'America/Mexico_City', true); -- la base usa UTC
  d0 := current_date - 400;
  select id into strict u from auth.users where email = 'demo@ajcg.com.mx';
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  delete from public.accounts where user_id = u;
  insert into public.profiles (user_id, display_name, questionnaire, risk_profile, profiled_at, onboarded_at) values (u, 'Sofía (demo)',
    '{"v":2,"answers":{"objetivo":2,"plazo":3,"liquidez":2,"reserva":2,"ingresos":2,"deudas":2,"proporcion":2,"experiencia":3,"conocimiento":3,"caida":2,"rango":2,"moneda":0}}',
    'crecimiento', now(), now())
  on conflict (user_id) do update set display_name = excluded.display_name, questionnaire = excluded.questionnaire,
    risk_profile = excluded.risk_profile, profiled_at = now(), onboarded_at = now();
  for c in select * from jsonb_array_elements(spec) loop
    -- Las cuentas se crean con un segundo de diferencia para conservar el orden
    insert into public.accounts (user_id, institution_id, name, kind, currency, created_at)
      values (u, c->>'i', c->>'n', c->>'k', coalesce(c->>'c', 'MXN'), now() + (select count(*) from public.accounts where user_id = u) * interval '1 second') returning id into acc;
    if c ? 'p' then
      insert into public.insurance_policies (user_id, account_id, policy_type, insured_amount, surrender_value, premium, premium_frequency, renews_on)
        values (u, acc, c->'p'->>0, (c->'p'->>1)::numeric, (c->'p'->>2)::numeric, (c->'p'->>3)::numeric, 'anual', current_date + (c->'p'->>4)::int);
    end if;
    for a in select * from jsonb_array_elements(coalesce(c->'assets', '[]')) loop
      insert into public.assets (user_id, account_id, name, asset_type, market, currency, matures_on)
        values (u, acc, a->>'n', a->>'t', a->>'m', coalesce(a->>'c', c->>'c', 'MXN'), current_date + (a->>'due')::int) returning id into ast;
      insert into public.transactions (user_id, account_id, asset_id, kind, quantity, amount, occurred_on)
        values (u, acc, ast, 'saldo_inicial', (a->>'q')::numeric, (a->>'cost')::numeric, coalesce(current_date - (a->>'d')::int, d0));
      for m in select * from jsonb_array_elements(coalesce(a->'mv', '[]')) loop
        perform public.add_movement(p_account_id => acc, p_asset_id => ast, p_kind => m->>0, p_amount => (m->>2)::numeric,
          p_on => current_date - (m->>1)::int, p_quantity => (m->>3)::numeric,
          p_cash_amount => case when m->>4 is not null then (m->>2)::numeric end, p_cash_currency => m->>4);
      end loop;
      if a ? 'v' then
        insert into public.balance_snapshots (user_id, account_id, asset_id, as_of, value) values (u, acc, ast, current_date, (a->>'v')::numeric);
      end if;
    end loop;
  end loop;
end $$;
