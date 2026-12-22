-- Una moneda por cuenta: el movimiento hereda la de su cuenta
alter table public.transactions drop column currency;
alter table public.accounts add constraint accounts_currency_check check (currency in ('MXN','USD'));

-- Al corregir el valor de un dia, cuenta como registrado en ese momento
create function public.touch_snapshot() returns trigger language plpgsql set search_path = '' as $$
begin new.created_at := now(); return new; end $$;
create trigger touch_snapshot before insert or update on public.balance_snapshots
  for each row execute function public.touch_snapshot();

-- Alta de cuenta en una sola operacion (respeta RLS)
create function public.create_account(
  p_institution_id text, p_name text, p_kind text, p_currency text,
  p_contributed numeric default null, p_value numeric default null, p_as_of date default current_date,
  p_policy jsonb default null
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
  if p_policy is not null then
    insert into public.insurance_policies
      (account_id, currency, policy_type, insured_amount, surrender_value, premium, premium_frequency, renews_on, matures_on)
    values (v_id, p_currency, p_policy->>'policy_type', (p_policy->>'insured_amount')::numeric, (p_policy->>'surrender_value')::numeric,
      (p_policy->>'premium')::numeric, p_policy->>'premium_frequency', (p_policy->>'renews_on')::date, (p_policy->>'matures_on')::date);
  end if;
  return v_id;
end $$;

-- Cada persona puede borrar solo su propia cuenta; lo demas se borra en cascada
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sin sesion'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.create_account, public.delete_my_account, public.touch_snapshot from public, anon, authenticated;
grant execute on function public.create_account, public.delete_my_account to authenticated;

-- Catalogo. verified_at solo si hay fuente reciente de que ofrece el producto en Mexico
insert into public.institutions (id, name, category, country) values
 ('uala','Ualá','fintech','MX'),('plata','Banco Plata','fintech','MX'),('finsus','Finsus','fintech','MX'),
 ('ppr-fintual','Fintual PPR','ppr','MX'),('ppr-gbm','GBM PPR','ppr','MX'),('ppr-actinver','Actinver PPR','ppr','MX'),
 ('ppr-allianz','Allianz OptiMaxx Plus','ppr','MX'),('ppr-skandia','Skandia PPR','ppr','MX'),('ppr-principal','Principal PPR','ppr','MX'),
 ('seg-gnp','GNP Seguros','seguro','MX'),('seg-metlife','MetLife','seguro','MX'),('seg-bbva','BBVA Seguros','seguro','MX'),
 ('seg-axa','AXA Seguros','seguro','MX'),('seg-qualitas','Quálitas','seguro','MX'),('seg-mapfre','Mapfre','seguro','MX'),
 ('seg-inbursa','Seguros Inbursa','seguro','MX'),('seg-monterrey','Seguros Monterrey New York Life','seguro','MX'),
 ('seg-allianz','Allianz','seguro','MX'),('seg-zurich','Zurich','seguro','MX'),('seg-chubb','Chubb','seguro','MX'),
 ('seg-hdi','HDI Seguros','seguro','MX'),('seg-atlas','Seguros Atlas','seguro','MX'),('seg-banorte','Seguros Banorte','seguro','MX'),
 ('seg-sura','Seguros SURA','seguro','MX');
update public.institutions set published = true;
update public.institutions set verified_at = '2026-12-22' where id not in ('stori','etoro','interactive-brokers','etrade');
