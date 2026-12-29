-- Beta cerrada: solo se registra quien esta en la lista. Se revisa en la base, no en la pagina.
-- Los correos se agregan a mano y no van en el repositorio. Para abrir el registro: drop trigger solo_invitados on auth.users;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.beta_invites (
  email text primary key check (email = lower(trim(email)) and email like '%_@_%'),
  created_at timestamptz not null default now()
);
alter table private.beta_invites enable row level security;
revoke all on private.beta_invites from public, anon, authenticated;

create function private.solo_invitados() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.beta_invites i where i.email = lower(trim(new.email))) then
    raise exception 'sin_invitacion';
  end if;
  return new;
end $$;
revoke execute on function private.solo_invitados() from public, anon, authenticated;
create trigger solo_invitados before insert on auth.users for each row execute function private.solo_invitados();

-- Comentarios de quienes prueban. Cada quien ve solo los suyos; no se editan.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  message text not null check (length(trim(message)) between 1 and 1000),
  place text not null check (length(place) between 1 and 40),
  screen text check (screen ~ '^\d{2,5}x\d{2,5}$'),
  created_at timestamptz not null default now()
);
create index feedback_user on public.feedback (user_id, created_at);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant select on public.feedback to authenticated;
grant insert (message, place, screen) on public.feedback to authenticated;
create policy "ver lo propio" on public.feedback for select to authenticated using ((select auth.uid()) = user_id);
create policy "enviar lo propio" on public.feedback for insert to authenticated with check ((select auth.uid()) = user_id);

create function private.tope_comentarios() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('feedback' || new.user_id::text));
  if (select count(*) from public.feedback f where f.user_id = new.user_id and f.created_at > now() - interval '1 day') >= 20 then
    raise exception 'tope_comentarios' using errcode = 'P0020';
  end if;
  return new;
end $$;
revoke execute on function private.tope_comentarios() from public, anon, authenticated;
create trigger tope_comentarios before insert on public.feedback for each row execute function private.tope_comentarios();

-- Quienes ya tienen cuenta conservan su lugar.
insert into private.beta_invites (email) select lower(trim(email)) from auth.users where email is not null on conflict do nothing;
