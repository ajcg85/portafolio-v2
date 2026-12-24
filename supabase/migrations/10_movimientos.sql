-- Movimientos con efecto completo: una venta o dividendo puede quedarse como efectivo
-- y una compra puede pagarse con ese efectivo. linked_id une las dos partes.
alter table public.transactions add constraint transactions_id_user_key unique (id, user_id);
alter table public.transactions add column linked_id uuid;
alter table public.transactions add constraint transactions_linked_fkey foreign key (linked_id, user_id)
  references public.transactions(id, user_id) on delete set null (linked_id);
create index on public.transactions (linked_id, user_id);
-- El valor que la persona escribio despues de esa fecha ya incluye este movimiento.
alter table public.transactions add column included boolean not null default false;

create function public.add_movement(p_account_id uuid, p_asset_id uuid, p_kind text, p_amount numeric, p_on date,
  p_quantity numeric default null, p_note text default null, p_included boolean default false,
  p_cash_amount numeric default null, p_cash_currency text default null, p_cash_id uuid default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_id uuid; v_cash uuid; v_name text;
begin
  if p_kind not in ('compra','venta','deposito','retiro','dividendo','interes') then raise exception 'Movimiento no valido'; end if;
  insert into public.transactions (account_id, asset_id, kind, quantity, unit_price, amount, occurred_on, note, included)
    values (p_account_id, p_asset_id, p_kind, p_quantity, case when p_quantity > 0 then p_amount / p_quantity end, p_amount, p_on, p_note, p_included)
    returning id into v_id;
  if p_cash_amount is null then return v_id; end if;
  if p_kind not in ('compra','venta','dividendo') then raise exception 'Este movimiento no usa efectivo'; end if;
  select id into v_cash from public.assets where account_id = p_account_id and asset_type = 'efectivo' and currency = p_cash_currency
    and (p_cash_id is null or id = p_cash_id) order by created_at, id limit 1;
  if v_cash is null then
    if p_kind = 'compra' then raise exception 'No hay efectivo en esta cuenta'; end if;
    v_name := case when exists (select 1 from public.assets where account_id = p_account_id and asset_type = 'efectivo' and lower(name) = 'efectivo')
      then case p_cash_currency when 'USD' then 'Efectivo en dólares' else 'Efectivo en pesos' end else 'Efectivo' end;
    insert into public.assets (account_id, name, asset_type, currency) values (p_account_id, v_name, 'efectivo', p_cash_currency) returning id into v_cash;
  end if;
  insert into public.transactions (account_id, asset_id, kind, amount, occurred_on, linked_id)
    values (p_account_id, v_cash, case p_kind when 'compra' then 'retiro' else 'deposito' end, p_cash_amount, p_on, v_id);
  return v_id;
end $$;
revoke execute on function public.add_movement from public, anon, authenticated;
grant execute on function public.add_movement to authenticated;

-- Corregir un activo no cuenta como volver a escribir su valor
create or replace function public.touch_snapshot() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and current_setting('app.keep_snapshot', true) = '1' then new.created_at := old.created_at; else new.created_at := now(); end if;
  return new;
end $$;

create or replace function public.fix_asset(p_id uuid, p_name text, p_asset_type text, p_market text, p_currency text, p_rate numeric,
  p_first_id uuid default null, p_quantity numeric default null, p_cost numeric default null
) returns void language plpgsql security invoker set search_path = '' as $$
declare v_old record; v_type text;
begin
  perform set_config('app.keep_snapshot', '1', true);
  if p_rate <> 1 then
    if exists (select 1 from public.transactions where asset_id = p_id and kind <> 'saldo_inicial') then
      raise exception 'Este activo ya tiene movimientos';
    end if;
    update public.balance_snapshots set value = round(value * p_rate, 4) where asset_id = p_id;
  end if;
  select asset_type into v_type from public.assets where id = p_id;
  select quantity, amount into v_old from public.transactions where id = p_first_id and asset_id = p_id and kind = 'saldo_inicial';
  if found and p_quantity is distinct from v_old.quantity and p_quantity > 0 and v_old.quantity > 0 then
    -- Mismo precio de cada una, otra cantidad
    update public.balance_snapshots s set value = round(s.value * greatest(0, q.n + p_quantity - v_old.quantity) / q.n, 4)
      from (select b.id, v_old.quantity + coalesce((select sum(case t.kind when 'compra' then t.quantity when 'venta' then -t.quantity end)
          from public.transactions t where t.asset_id = p_id and t.kind in ('compra','venta')
          and (t.included or (t.occurred_on <= b.as_of and t.created_at <= b.created_at))), 0) as n
        from public.balance_snapshots b where b.asset_id = p_id) q
      where s.id = q.id and q.n > 0;
  elsif found and v_type in ('efectivo','apartado','plazo') and p_cost is not null and v_old.amount is not null then
    -- Lo que se puso y lo que hay se capturan juntos: se corrigen juntos
    update public.balance_snapshots set value = greatest(0, value + p_cost - round(v_old.amount * p_rate, 4)) where asset_id = p_id;
  end if;
  update public.assets set name = p_name, asset_type = p_asset_type, market = p_market, currency = p_currency where id = p_id;
  update public.transactions set amount = p_cost, quantity = p_quantity where id = p_first_id and asset_id = p_id and kind = 'saldo_inicial';
  perform set_config('app.keep_snapshot', '', true);
end $$;
