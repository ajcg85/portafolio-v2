-- Cada activo tiene su moneda (una accion en USD dentro de una cuenta en MXN)
alter table public.assets add column currency char(3);
update public.assets s set currency = a.currency from public.accounts a where a.id = s.account_id;
alter table public.assets alter column currency set not null;
alter table public.assets add constraint assets_currency_check check (currency in ('MXN','USD'));

-- Al mover un activo, su historial se va con el
alter table public.transactions drop constraint transactions_asset_id_account_id_user_id_fkey,
  add constraint transactions_asset_fkey foreign key (asset_id, account_id, user_id)
  references public.assets(id, account_id, user_id) on delete cascade on update cascade;
alter table public.balance_snapshots drop constraint balance_snapshots_asset_id_account_id_user_id_fkey,
  add constraint balance_snapshots_asset_fkey foreign key (asset_id, account_id, user_id)
  references public.assets(id, account_id, user_id) on delete cascade on update cascade;
-- Mover no cuenta como volver a registrar el valor
drop trigger touch_snapshot on public.balance_snapshots;
create trigger touch_snapshot before insert or update of value, as_of on public.balance_snapshots
  for each row execute function public.touch_snapshot();

create or replace function public.add_assets(p_account_id uuid, p_assets jsonb, p_as_of date default current_date,
  p_remaining numeric default null, p_transfer numeric default null
) returns void language plpgsql security invoker set search_path = '' as $$
declare r record; v_id uuid; v_cur char(3);
begin
  select currency into strict v_cur from public.accounts where id = p_account_id;
  for r in select * from jsonb_to_recordset(p_assets) as x(name text, asset_type text, market text, currency text, quantity numeric, value numeric, cost numeric) loop
    insert into public.assets (account_id, name, asset_type, market, currency)
      values (p_account_id, r.name, r.asset_type, r.market, coalesce(r.currency, v_cur)) returning id into v_id;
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

-- Mueve activos a otra cuenta, que puede crearse en el mismo paso
create function public.move_assets(p_ids uuid[], p_account_id uuid default null,
  p_institution_id text default null, p_name text default null, p_kind text default null, p_currency text default 'MXN'
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := p_account_id; n int;
begin
  if v_id is null then
    insert into public.accounts (institution_id, name, kind, currency) values (p_institution_id, p_name, p_kind, p_currency) returning id into v_id;
  end if;
  update public.assets set account_id = v_id where id = any(p_ids);
  get diagnostics n = row_count;
  if n <> cardinality(p_ids) then raise exception 'Activo no encontrado'; end if;
  return v_id;
end $$;

-- Corrige un activo. p_rate convierte los valores guardados si cambia la moneda.
create function public.fix_asset(p_id uuid, p_name text, p_asset_type text, p_market text, p_currency text, p_rate numeric,
  p_first_id uuid default null, p_quantity numeric default null, p_cost numeric default null
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_rate <> 1 then
    if exists (select 1 from public.transactions where asset_id = p_id and kind <> 'saldo_inicial') then
      raise exception 'Este activo ya tiene movimientos';
    end if;
    update public.balance_snapshots set value = round(value * p_rate, 4) where asset_id = p_id;
  end if;
  update public.assets set name = p_name, asset_type = p_asset_type, market = p_market, currency = p_currency where id = p_id;
  update public.transactions set amount = p_cost, quantity = p_quantity where id = p_first_id and asset_id = p_id and kind = 'saldo_inicial';
end $$;
revoke execute on function public.move_assets, public.fix_asset from public, anon, authenticated;
grant execute on function public.move_assets, public.fix_asset to authenticated;
