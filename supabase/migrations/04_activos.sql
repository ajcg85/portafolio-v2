-- Cada cuenta contiene activos (acciones, ETF, fondos, apartados...).
-- Movimientos y valores sin asset_id corresponden a lo que aun no se desglosa.
create table public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  asset_type text not null check (asset_type in ('accion','etf','fibra','fondo','deuda','cripto','efectivo','apartado','plazo','siefore','voluntario','otro')),
  created_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.accounts(id, user_id) on delete cascade,
  unique (id, account_id, user_id)
);
create unique index assets_nombre_unico on public.assets (account_id, asset_type, lower(name));
create index on public.assets (user_id);
create index on public.assets (account_id, user_id);
alter table public.assets enable row level security;
revoke all on public.assets from anon, authenticated;
grant select, insert, update, delete on public.assets to authenticated;
create policy "solo lo propio" on public.assets for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table public.transactions add column asset_id uuid;
alter table public.balance_snapshots add column asset_id uuid;

-- Pasar compras y ventas ya capturadas a su activo
insert into public.assets (user_id, account_id, name, asset_type)
  select distinct t.user_id, t.account_id, upper(t.symbol), case when a.kind = 'cripto' then 'cripto' else 'accion' end
  from public.transactions t join public.accounts a on a.id = t.account_id where t.symbol is not null;
update public.transactions t set asset_id = s.id from public.assets s
  where t.symbol is not null and s.account_id = t.account_id and s.name = upper(t.symbol);

alter table public.transactions drop constraint transactions_check;
alter table public.transactions drop column symbol, drop column asset_name;
alter table public.transactions alter column amount drop not null;
alter table public.transactions drop constraint transactions_kind_check;
alter table public.transactions
  add constraint transactions_kind_check check (kind in ('saldo_inicial','compra','venta','deposito','retiro','dividendo','interes','comision','traspaso')),
  add constraint transactions_amount_check2 check (amount is not null or kind = 'saldo_inicial'),
  add constraint transactions_trade_check check (kind not in ('compra','venta') or (asset_id is not null and quantity is not null)),
  add foreign key (asset_id, account_id, user_id) references public.assets(id, account_id, user_id) on delete cascade;
comment on column public.transactions.amount is 'Nulo solo en saldo_inicial: no se sabe cuanto costo.';
create index on public.transactions (asset_id, account_id, user_id);

alter table public.balance_snapshots drop constraint balance_snapshots_account_id_as_of_key;
alter table public.balance_snapshots
  add constraint balance_snapshots_un_valor_por_dia unique nulls not distinct (account_id, asset_id, as_of),
  add foreign key (asset_id, account_id, user_id) references public.assets(id, account_id, user_id) on delete cascade;
create index on public.balance_snapshots (asset_id, account_id, user_id);

-- Agregar activos en una sola operacion. p_remaining: lo que queda sin desglosar;
-- p_transfer: aportacion que pasa de la cuenta a los activos.
create function public.add_assets(p_account_id uuid, p_assets jsonb, p_as_of date default current_date,
  p_remaining numeric default null, p_transfer numeric default null
) returns void language plpgsql security invoker set search_path = '' as $$
declare r record; v_id uuid;
begin
  for r in select * from jsonb_to_recordset(p_assets) as x(name text, asset_type text, quantity numeric, value numeric, cost numeric) loop
    insert into public.assets (account_id, name, asset_type) values (p_account_id, r.name, r.asset_type) returning id into v_id;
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

drop function public.create_account(text, text, text, text, numeric, numeric, date, jsonb);
create function public.create_account(
  p_institution_id text, p_name text, p_kind text, p_currency text,
  p_contributed numeric default null, p_value numeric default null, p_as_of date default current_date,
  p_policy jsonb default null, p_assets jsonb default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.accounts (institution_id, name, kind, currency)
    values (p_institution_id, p_name, p_kind, p_currency) returning id into v_id;
  if p_contributed > 0 then
    insert into public.transactions (account_id, kind, amount, occurred_on) values (v_id, 'saldo_inicial', p_contributed, p_as_of);
  end if;
  if p_value is not null then
    insert into public.balance_snapshots (account_id, as_of, value) values (v_id, p_as_of, p_value);
  end if;
  if p_assets is not null then perform public.add_assets(v_id, p_assets, p_as_of); end if;
  if p_policy is not null then
    insert into public.insurance_policies
      (account_id, currency, policy_type, insured_amount, surrender_value, premium, premium_frequency, renews_on, matures_on)
    values (v_id, p_currency, p_policy->>'policy_type', (p_policy->>'insured_amount')::numeric, (p_policy->>'surrender_value')::numeric,
      (p_policy->>'premium')::numeric, p_policy->>'premium_frequency', (p_policy->>'renews_on')::date, (p_policy->>'matures_on')::date);
  end if;
  return v_id;
end $$;
revoke execute on function public.create_account, public.add_assets from public, anon, authenticated;
grant execute on function public.create_account, public.add_assets to authenticated;
