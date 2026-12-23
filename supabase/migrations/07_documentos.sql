-- Documentos leidos con IA: vivienda, permisos y conteo de lecturas
alter table public.assets drop constraint assets_asset_type_check;
alter table public.assets add constraint assets_asset_type_check check (asset_type in ('accion','etf','fibra','fondo','deuda','cripto','efectivo','apartado','plazo','siefore','voluntario','vivienda','otro'));

alter table public.consents drop constraint consents_document_check;
alter table public.consents add constraint consents_document_check check (document in ('aviso_privacidad','terminos','datos_financieros','lectura_ia'));

-- Permiso opcional para estadisticas de grupo. Nulo = no.
alter table public.profiles add column stats_ok_at timestamptz;

-- Solo cuenta lecturas: nunca guarda el documento ni su contenido
create table public.document_reads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('bolsa','fondo','ahorro','cripto','afore','ppr','seguro','otro')),
  created_at timestamptz not null default now()
);
create index on public.document_reads (user_id, created_at desc);
alter table public.document_reads enable row level security;
revoke all on public.document_reads from anon, authenticated;
grant select on public.document_reads to authenticated;
grant insert (kind) on public.document_reads to authenticated;
create policy "ver lo propio" on public.document_reads for select to authenticated using ((select auth.uid()) = user_id);
create policy "contar lo propio" on public.document_reads for insert to authenticated with check ((select auth.uid()) = user_id);

create function public.start_document_read(p_kind text) returns jsonb language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from public.consents where document = 'lectura_ia') then
    return jsonb_build_object('consent', false);
  end if;
  insert into public.document_reads (kind) values (p_kind);
  return (select jsonb_build_object('consent', true,
    'day', count(*) filter (where created_at > now() - interval '1 day'),
    'month', count(*)) from public.document_reads where created_at > now() - interval '30 days');
end $$;
revoke execute on function public.start_document_read from public, anon, authenticated;
grant execute on function public.start_document_read to authenticated;
