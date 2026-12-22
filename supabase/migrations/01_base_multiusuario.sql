-- Perfil y cuestionario inicial
create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  base_currency char(3) not null default 'MXN',
  questionnaire jsonb not null default '{}'::jsonb,
  risk_profile text check (risk_profile in ('conservador','moderado','agresivo')),
  onboarded_at timestamptz,
  created_at timestamptz not null default now()
);

-- Catálogo compartido (solo lectura para usuarios)
create table public.institutions (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null,
  category text not null check (category in ('bolsa','fintech','banco','cripto','afore','ppr','seguro')),
  country char(2) not null default 'MX',
  published boolean not null default false,
  verified_at date,
  created_at timestamptz not null default now()
);

-- Cuentas de cada usuario. institution_id nulo = "Otro"
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  institution_id text references public.institutions(id),
  name text not null check (char_length(name) between 1 and 80),
  kind text not null check (kind in ('bolsa','fondo','ahorro','cripto','afore','ppr','seguro','otro')),
  currency char(3) not null default 'MXN',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

-- Movimientos: fuente única de verdad de las posiciones
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid not null,
  kind text not null check (kind in ('saldo_inicial','compra','venta','deposito','retiro','dividendo','interes','comision')),
  symbol text check (char_length(symbol) <= 30),
  asset_name text check (char_length(asset_name) <= 120),
  quantity numeric(28,10) check (quantity > 0),
  unit_price numeric(20,8) check (unit_price >= 0),
  amount numeric(20,4) not null check (amount >= 0),
  currency char(3) not null default 'MXN',
  occurred_on date not null,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.accounts(id, user_id) on delete cascade,
  check (kind not in ('compra','venta') or (symbol is not null and quantity is not null))
);

-- Valor de la cuenta en una fecha (fondos, Afore, PPR, ahorro)
create table public.balance_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid not null,
  as_of date not null,
  value numeric(20,4) not null check (value >= 0),
  created_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.accounts(id, user_id) on delete cascade,
  unique (account_id, as_of)
);

-- Seguros: solo surrender_value cuenta como patrimonio
create table public.insurance_policies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid not null,
  policy_type text not null check (policy_type in ('vida','gastos_medicos','auto','hogar','educativo','retiro','otro')),
  insured_amount numeric(20,2) check (insured_amount >= 0),
  surrender_value numeric(20,2) check (surrender_value >= 0),
  premium numeric(20,2) check (premium >= 0),
  premium_frequency text check (premium_frequency in ('mensual','trimestral','semestral','anual','unica')),
  currency char(3) not null default 'MXN',
  renews_on date,
  matures_on date,
  created_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.accounts(id, user_id) on delete cascade
);
comment on column public.insurance_policies.insured_amount is 'Informativo. Nunca sumar al patrimonio.';

-- Evidencia de consentimiento: no editable ni borrable por el usuario
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  document text not null check (document in ('aviso_privacidad','terminos','datos_financieros')),
  version text not null,
  accepted_at timestamptz not null default now(),
  unique (user_id, document, version)
);

create index on public.accounts (user_id);
create index on public.accounts (institution_id);
create index on public.transactions (user_id, occurred_on desc);
create index on public.transactions (account_id, user_id);
create index on public.balance_snapshots (user_id);
create index on public.balance_snapshots (account_id, user_id);
create index on public.insurance_policies (user_id);
create index on public.insurance_policies (account_id, user_id);

-- Permisos: nada para visitantes sin sesión
revoke all on all tables in schema public from anon, authenticated;
grant select on public.institutions to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.accounts, public.transactions, public.balance_snapshots, public.insurance_policies to authenticated;
grant select on public.consents to authenticated;
grant insert (document, version) on public.consents to authenticated;

alter table public.profiles enable row level security;
alter table public.institutions enable row level security;
alter table public.accounts enable row level security;
alter table public.transactions enable row level security;
alter table public.balance_snapshots enable row level security;
alter table public.insurance_policies enable row level security;
alter table public.consents enable row level security;

create policy "catalogo publicado" on public.institutions for select to authenticated using (published);
create policy "solo lo propio" on public.profiles for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "solo lo propio" on public.accounts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "solo lo propio" on public.transactions for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "solo lo propio" on public.balance_snapshots for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "solo lo propio" on public.insurance_policies for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "ver lo propio" on public.consents for select to authenticated using ((select auth.uid()) = user_id);
create policy "aceptar lo propio" on public.consents for insert to authenticated with check ((select auth.uid()) = user_id);
