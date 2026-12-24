-- Fecha en que vence un CETES, bono, pagare o plazo. Nula = no se sabe o no aplica.
alter table public.assets add column matures_on date;

create or replace function public.add_assets(p_account_id uuid, p_assets jsonb, p_as_of date default current_date,
  p_remaining numeric default null, p_transfer numeric default null
) returns void language plpgsql security invoker set search_path = '' as $$
declare r record; v_id uuid; v_cur char(3);
begin
  select currency into strict v_cur from public.accounts where id = p_account_id;
  for r in select * from jsonb_to_recordset(p_assets) as x(name text, asset_type text, market text, currency text, quantity numeric, value numeric, cost numeric, matures_on date) loop
    insert into public.assets (account_id, name, asset_type, market, currency, matures_on)
      values (p_account_id, r.name, r.asset_type, r.market, coalesce(r.currency, v_cur), r.matures_on) returning id into v_id;
    insert into public.transactions (account_id, asset_id, kind, quantity, amount, occurred_on)
      values (p_account_id, v_id, 'saldo_inicial', r.quantity, r.cost, p_as_of);
    -- Sin valor de hoy se usa el costo hasta tener precio
    if r.value is not null then
      insert into public.balance_snapshots (account_id, asset_id, as_of, value) values (p_account_id, v_id, p_as_of, r.value);
    end if;
  end loop;
  if p_transfer > 0 then
    insert into public.transactions (account_id, kind, amount, occurred_on) values (p_account_id, 'traspaso', p_transfer, p_as_of);
  end if;
  if p_remaining is not null then
    insert into public.balance_snapshots (account_id, as_of, value) values (p_account_id, p_as_of, p_remaining)
      on conflict (account_id, asset_id, as_of) do update set value = excluded.value;
  end if;
end $$;
