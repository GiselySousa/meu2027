-- MEU 2027: rode uma vez no SQL Editor do Supabase (pode rodar de novo sem perder dados).
-- Uma única tabela guarda todos os módulos, inclusive os da próxima etapa.
create table if not exists public.meu2027_records (
  user_id    uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  collection text        not null,
  id         text        not null,
  data       jsonb       not null,
  updated_at bigint      not null,
  server_at  timestamptz not null default now(),
  primary key (user_id, collection, id)
);

create index if not exists meu2027_records_sync on public.meu2027_records (user_id, server_at);

-- Segurança: cada pessoa só enxerga e altera os próprios registros.
alter table public.meu2027_records enable row level security;

drop policy if exists "meu2027 somente dona" on public.meu2027_records;
create policy "meu2027 somente dona" on public.meu2027_records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.meu2027_records from anon;
grant select, insert, update, delete on public.meu2027_records to authenticated;

-- Uma alteração antiga (aparelho que ficou offline) não sobrescreve uma mais nova.
create or replace function public.meu2027_keep_newest() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.server_at := now();
  return new;
end $$;

drop trigger if exists meu2027_keep_newest on public.meu2027_records;
create trigger meu2027_keep_newest before insert or update on public.meu2027_records
  for each row execute function public.meu2027_keep_newest();
