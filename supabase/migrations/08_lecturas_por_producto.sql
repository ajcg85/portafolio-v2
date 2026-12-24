-- Un documento al mes por producto (tipo de cuenta + institucion). Los intentos fallidos tienen su propio tope.
alter table public.document_reads add column institution_id text references public.institutions(id) on delete set null;
alter table public.document_reads add column ok_at timestamptz;

create function public.begin_document_read(p_kind text, p_institution_id text default null, p_enforce boolean default true, p_tries integer default 3)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_from timestamptz := date_trunc('month', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City';
  v_done integer; v_tries integer; v_id uuid;
begin
  if not exists (select 1 from public.consents where document = 'lectura_ia') then
    return jsonb_build_object('consent', false);
  end if;
  perform pg_advisory_xact_lock(hashtext((select auth.uid())::text));
  select count(*) filter (where ok_at is not null), count(*) into v_done, v_tries from public.document_reads
    where kind = p_kind and institution_id is not distinct from p_institution_id and created_at >= v_from;
  if p_enforce and (v_done > 0 or v_tries >= p_tries) then
    return jsonb_build_object('consent', true, 'blocked', case when v_done > 0 then 'done' else 'tries' end);
  end if;
  insert into public.document_reads (kind, institution_id) values (p_kind, p_institution_id) returning id into v_id;
  return (select jsonb_build_object('consent', true, 'id', v_id,
    'day', count(*) filter (where created_at > now() - interval '1 day'),
    'month', count(*)) from public.document_reads where created_at > now() - interval '30 days');
end $$;
grant insert (kind, institution_id) on public.document_reads to authenticated;

-- Marca una lectura propia como lograda. Nadie puede quitar la marca.
create function public.finish_document_read(p_id uuid) returns void language sql security definer set search_path = '' as $$
  update public.document_reads set ok_at = now() where id = p_id and user_id = (select auth.uid()) and ok_at is null;
$$;
revoke execute on function public.begin_document_read, public.finish_document_read from public, anon, authenticated;
grant execute on function public.begin_document_read, public.finish_document_read to authenticated;
