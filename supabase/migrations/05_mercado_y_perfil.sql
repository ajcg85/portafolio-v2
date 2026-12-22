-- En que mercado cotiza el activo, para saber si hay precio automatico
alter table public.assets add column market text check (market in ('us','mx','cripto'));
update public.assets set market = 'cripto' where asset_type = 'cripto';

-- Cuestionario de 12 preguntas y cuatro perfiles
alter table public.profiles add column profiled_at timestamptz;
alter table public.profiles drop constraint profiles_risk_profile_check;
alter table public.profiles add constraint profiles_risk_profile_check check (risk_profile in ('conservador','moderado','crecimiento','agresivo'));

create or replace function public.add_assets(p_account_id uuid, p_assets jsonb, p_as_of date default current_date,
  p_remaining numeric default null, p_transfer numeric default null
) returns void language plpgsql security invoker set search_path = '' as $$
declare r record; v_id uuid;
begin
  for r in select * from jsonb_to_recordset(p_assets) as x(name text, asset_type text, market text, quantity numeric, value numeric, cost numeric) loop
    insert into public.assets (account_id, name, asset_type, market) values (p_account_id, r.name, r.asset_type, r.market) returning id into v_id;
    insert into public.transactions (account_id, asset_id, kind, quantity, amount, occurred_on)
      values (p_account_id, v_id, 'saldo_inicial', r.quantity, r.cost, p_as_of);
    insert into public.balance_snapshots (account_id, asset_id, as_of, value) values (p_account_id, v_id, p_as_of, r.value);
  end loop;
  if p_transfer > 0 then
    insert into public.transactions (account_id, kind, amount, occurred_on) values (p_account_id, 'traspaso', p_transfer, p_as_of);
  end if;
  if p_remaining is not null then
    insert into public.balance_snapshots (account_id, as_of, value) values (p_account_id, p_as_of, p_remaining)
      on conflict (account_id, asset_id, as_of) do update set value = excluded.value;
  end if;
end $$;
