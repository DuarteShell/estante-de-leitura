-- =============================================================
-- Estante de Leitura — schema do Supabase (multiusuário)
-- Cole tudo no Supabase → SQL Editor → New query → Run.
-- Pode rodar de novo sem quebrar (é idempotente).
--
-- Modelo: cada pessoa tem a própria estante (login com @usuário + PIN).
-- Estante pública: qualquer um vê. Estante privada: só a dona/dono.
-- Escrever/editar: sempre só a dona/dono.
-- =============================================================

-- ---------- Perfil ----------
create table if not exists public.profiles (
  id           uuid primary key references auth.users on delete cascade,
  display_name text not null default 'Leitor',
  updated_at   timestamptz not null default now()
);
alter table public.profiles add column if not exists username    text;
alter table public.profiles add column if not exists site_title  text;
alter table public.profiles add column if not exists bio         text;
alter table public.profiles add column if not exists annual_goal int;
alter table public.profiles add column if not exists is_public   boolean not null default true;
alter table public.profiles add column if not exists created_at  timestamptz not null default now();
alter table public.profiles add column if not exists shelf_decor jsonb;

do $$ begin
  alter table public.profiles add constraint profiles_username_format
    check (username ~ '^[a-z0-9_]{3,20}$');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.profiles add constraint profiles_goal_positive
    check (annual_goal is null or annual_goal > 0);
exception when duplicate_object then null; end $$;
create unique index if not exists profiles_username_key on public.profiles (username);

-- Metas por ano. Executar uma vez antes de publicar a versão com Metas.
alter table public.profiles add column if not exists annual_goals jsonb;
update public.profiles
set annual_goals = jsonb_build_object(greatest('2026', to_char(created_at at time zone 'America/Sao_Paulo', 'YYYY')), annual_goal)
where annual_goals is null;
alter table public.profiles alter column annual_goals set default '{}'::jsonb;
alter table public.profiles alter column annual_goals set not null;

-- ---------- Livros (a estante / catálogo) ----------
create table if not exists public.books (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  title        text not null,
  author       text,
  isbn         text,
  cover_url    text,
  genres       text[] not null default '{}',
  pages        int check (pages is null or pages > 0),
  status       text not null default 'nao_lido'
               check (status in ('nao_lido', 'lendo', 'lido', 'abandonado', 'desejo')),
  owned        boolean not null default true,   -- está na estante física/digital
  exit_reason  text,
  current_page int check (current_page is null or current_page >= 0),
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists books_user_idx on public.books (user_id);
-- sagas e ordem manual na estante
alter table public.books add column if not exists series         text;
alter table public.books add column if not exists series_index   numeric(5, 1);
alter table public.books add column if not exists series_total   int;
alter table public.books add column if not exists shelf_position int;
alter table public.books add column if not exists queued_at timestamptz;
alter table public.books add column if not exists exit_reason text;
-- progresso em Kindle (%) e audiobook (minutos)
alter table public.books add column if not exists progress_pct   numeric(5, 2);
alter table public.books add column if not exists audio_minutes  int;
alter table public.books add column if not exists audio_position int;
do $$ begin
  alter table public.books add constraint books_progress_values
    check ((progress_pct is null or progress_pct between 0 and 100)
       and (audio_minutes is null or audio_minutes > 0)
       and (audio_position is null or audio_position >= 0));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.books add constraint books_exit_reason_values
    check (exit_reason is null or exit_reason in ('vendido', 'doado'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.books add constraint books_series_numbers
    check ((series_index is null or series_index >= 0) and (series_total is null or series_total > 0));
exception when duplicate_object then null; end $$;

-- ---------- Histórico de entradas e saídas da estante ----------
create table if not exists public.shelf_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users on delete cascade,
  book_id    uuid not null,
  book_title text not null,
  event_type text not null,
  occurred_at timestamptz
);
alter table public.shelf_events alter column occurred_at drop not null;
alter table public.shelf_events drop constraint if exists shelf_events_event_type_check;
alter table public.shelf_events add constraint shelf_events_event_type_check
  check (event_type in ('legacy', 'added', 'acquired', 'purchased', 'gift', 'sold', 'donated', 'removed'));
-- O ID distingue movimentações do mesmo tipo no mesmo mês.
drop index if exists public.shelf_events_book_event_time_key;
create unique index if not exists books_id_owner_key on public.books (id, user_id);
do $$ begin
  -- Preserva registros órfãos de versões anteriores sem permitir novos.
  alter table public.shelf_events add constraint shelf_events_book_owner_fk
    foreign key (book_id, user_id) references public.books (id, user_id) on delete cascade not valid;
exception when duplicate_object then null; end $$;
create index if not exists shelf_events_owner_id_idx on public.shelf_events (user_id, id);
create index if not exists shelf_events_book_idx on public.shelf_events (book_id);

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'shelf_events' and column_name = 'current_exit') then
    alter table public.shelf_events add column current_exit boolean not null default false;
    update public.shelf_events set current_exit = true where id in (
      select distinct on (b.id) e.id from public.books b
      join public.shelf_events e on b.id = e.book_id and b.user_id = e.user_id
      where not b.owned and e.event_type in ('removed', 'sold', 'donated')
      order by b.id, e.occurred_at desc nulls last, e.id
    );
  end if;
end $$;
create unique index if not exists shelf_events_current_exit_key
  on public.shelf_events (book_id) where current_exit;
create unique index if not exists shelf_events_legacy_book_key
  on public.shelf_events (book_id) where event_type = 'legacy';
create index if not exists shelf_events_user_time_idx
  on public.shelf_events (user_id, occurred_at);

create table if not exists public.shelf_event_baselines (
  user_id uuid primary key references auth.users on delete cascade
);
revoke all on public.shelf_event_baselines from anon, authenticated;

create or replace function public.initialize_shelf_baseline() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.shelf_event_baselines (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists profiles_initialize_shelf_baseline on public.profiles;
create trigger profiles_initialize_shelf_baseline after insert on public.profiles
  for each row execute function public.initialize_shelf_baseline();

-- A primeira execução guarda o acervo atual como legado, sem inventar datas.
do $$
declare
  owner_row record;
begin
  for owner_row in
    select p.id from public.profiles p
    where not exists (select 1 from public.shelf_event_baselines s where s.user_id = p.id)
  loop
    insert into public.shelf_event_baselines (user_id) values (owner_row.id) on conflict do nothing;
    insert into public.shelf_events (user_id, book_id, book_title, event_type, occurred_at)
    select b.user_id, b.id, b.title, 'legacy', null
    from public.books b
    where b.user_id = owner_row.id and b.owned and b.status <> 'desejo'
      and not exists (select 1 from public.shelf_events e where e.book_id = b.id and e.user_id = b.user_id)
    on conflict do nothing;
  end loop;
end $$;

create or replace function public.record_shelf_event() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  event_kind text;
  was_owned boolean := false;
  is_owned boolean := new.owned and new.status <> 'desejo';
begin
  if tg_op = 'INSERT' then
    if current_setting('estante.restoring', true) = 'on' or not is_owned then return new; end if;
    event_kind := 'added';
  else
    was_owned := old.owned and old.status <> 'desejo';
    if is_owned and not was_owned then
      update public.shelf_events set current_exit = false
        where book_id = new.id and user_id = new.user_id and current_exit;
      event_kind := 'acquired';
    elsif not is_owned and (was_owned or old.exit_reason is distinct from new.exit_reason) then
      event_kind := case new.exit_reason when 'vendido' then 'sold' when 'doado' then 'donated' else 'removed' end;
      if not was_owned then
        update public.shelf_events set event_type = event_kind
          where book_id = new.id and user_id = new.user_id and current_exit;
        if found or new.exit_reason is null then return new; end if;
      end if;
    end if;
  end if;
  if event_kind is not null then
    insert into public.shelf_events (user_id, book_id, book_title, event_type, occurred_at, current_exit)
    values (new.user_id, new.id, new.title, event_kind, now(), not is_owned);
  end if;
  return new;
end $$;

drop trigger if exists books_record_shelf_event on public.books;
create trigger books_record_shelf_event
  after insert or update of owned, exit_reason, status on public.books
  for each row execute function public.record_shelf_event();

-- Restauração atômica de livros e movimentações, sob as políticas do usuário.
create or replace function public.restore_shelf(items jsonb, history jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  perform set_config('estante.restoring', 'on', true);
  insert into public.books
    (id, user_id, title, author, isbn, cover_url, genres, pages, status, owned, exit_reason,
     current_page, notes, created_at, updated_at, series, series_index, series_total,
     shelf_position, queued_at, progress_pct, audio_minutes, audio_position)
  select id, auth.uid(), title, author, isbn, cover_url, coalesce(genres, '{}'), pages, status, owned, exit_reason,
         current_page, notes, coalesce(created_at, now()), coalesce(updated_at, now()), series, series_index,
         series_total, shelf_position, queued_at, progress_pct, audio_minutes, audio_position
  from jsonb_populate_recordset(null::public.books, items);
  perform set_config('estante.restoring', 'off', true);
  insert into public.shelf_events (id, user_id, book_id, book_title, event_type, occurred_at, current_exit)
  select id, auth.uid(), book_id, book_title, event_type, occurred_at, coalesce(current_exit, false)
  from jsonb_populate_recordset(null::public.shelf_events, history)
  on conflict (id) do nothing;
end $$;
revoke all on function public.restore_shelf(jsonb, jsonb) from public;
grant execute on function public.restore_shelf(jsonb, jsonb) to authenticated;

-- ---------- Leituras (cada vez que um livro foi lido) ----------
-- Um livro "lido" sem nenhuma leitura registrada = leitura legado.
create table if not exists public.readings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  book_id     uuid not null references public.books on delete cascade,
  status      text not null default 'lido' check (status in ('lendo', 'lido', 'abandonado')),
  started_at  date,
  finished_at date,
  year        int,              -- ano da leitura quando não há datas exatas
  rating      numeric(2, 1)
              check (rating is null or (rating between 0 and 5 and rating * 2 = floor(rating * 2))),
  format      text check (format is null or format in ('fisico', 'kindle', 'audiobook', 'outro')),
  pages_read  int,
  review      text,
  favorite    boolean not null default false,
  created_at  timestamptz not null default now()
);
alter table public.readings add column if not exists favorite boolean not null default false;
create index if not exists readings_book_idx on public.readings (book_id);
create index if not exists readings_user_idx on public.readings (user_id);

-- ---------- Citações ----------
create table if not exists public.quotes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  book_id    uuid not null references public.books on delete cascade,
  text       text not null,
  page       int,
  created_at timestamptz not null default now()
);
create index if not exists quotes_book_idx on public.quotes (book_id);

-- ---------- updated_at automático ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

drop trigger if exists books_touch on public.books;
create trigger books_touch before update on public.books
  for each row execute function public.touch_updated_at();
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- O @ é a chave do login: não pode ser trocado depois de criado.
create or replace function public.lock_username() returns trigger
language plpgsql as $$
begin
  if old.username is not null and new.username is distinct from old.username then
    raise exception 'O @usuário não pode ser alterado';
  end if;
  return new;
end $$;
drop trigger if exists profiles_lock_username on public.profiles;
create trigger profiles_lock_username before update on public.profiles
  for each row execute function public.lock_username();

-- ---------- Perfil criado junto com o usuário ----------
-- O app cadastra com e-mail técnico "<usuario>@estante-de-leitura.app" e manda
-- username/display_name nos metadados.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  uname text := lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)));
begin
  uname := regexp_replace(uname, '[^a-z0-9_]', '', 'g');
  if length(uname) < 3 then uname := uname || substr(replace(new.id::text, '-', ''), 1, 6); end if;
  uname := substr(uname, 1, 20);
  insert into public.profiles (id, username, display_name)
  values (new.id, uname, coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), uname))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Usuários/perfis que já existiam antes deste script
insert into public.profiles (id, username, display_name)
select u.id,
       substr(regexp_replace(lower(split_part(u.email, '@', 1)), '[^a-z0-9_]', '', 'g') || '_' || substr(u.id::text, 1, 4), 1, 20),
       split_part(u.email, '@', 1)
from auth.users u
on conflict (id) do nothing;
update public.profiles p
set username = substr(regexp_replace(lower(coalesce(p.display_name, 'leitor')), '[^a-z0-9_]', '', 'g') || '_' || substr(p.id::text, 1, 4), 1, 20)
where p.username is null;
alter table public.profiles alter column username set not null;

-- Disponibilidade do @ no cadastro (sem expor perfis privados)
create or replace function public.username_available(u text) returns boolean
language sql security definer set search_path = public stable as $$
  select not exists (select 1 from public.profiles where username = lower(u));
$$;
grant execute on function public.username_available(text) to anon, authenticated;

-- Ordem manual da estante: grava a posição de vários livros numa chamada só.
-- Roda com as permissões de quem chama (RLS vale): só mexe nos próprios livros.
create or replace function public.reorder_books(ids uuid[]) returns void
language sql security invoker set search_path = public as $$
  update public.books b
  set shelf_position = o.pos
  from unnest(ids) with ordinality as o(id, pos)
  where b.id = o.id and b.user_id = auth.uid();
$$;
grant execute on function public.reorder_books(uuid[]) to authenticated;

-- ---------- Segurança (RLS) ----------
alter table public.profiles enable row level security;
alter table public.books    enable row level security;
alter table public.shelf_events enable row level security;
alter table public.readings enable row level security;
alter table public.quotes   enable row level security;

-- dono é público?
create or replace function public.is_public_owner(uid uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select coalesce((select is_public from public.profiles where id = uid), false);
$$;

do $$
declare t text;
begin
  foreach t in array array['books', 'readings', 'quotes'] loop
    execute format('drop policy if exists "leitura publica" on public.%I', t);
    execute format('drop policy if exists "dono escreve" on public.%I', t);
    execute format('create policy "leitura publica" on public.%I for select
                    using (auth.uid() = user_id or public.is_public_owner(user_id))', t);
    execute format('create policy "dono escreve" on public.%I for all to authenticated
                    using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

drop policy if exists "leitura publica" on public.shelf_events;
create policy "leitura publica" on public.shelf_events for select
  using (auth.uid() = user_id or public.is_public_owner(user_id));
drop policy if exists "dono altera eventos" on public.shelf_events;
create policy "dono altera eventos" on public.shelf_events for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "dono registra eventos" on public.shelf_events;
create policy "dono registra eventos" on public.shelf_events for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "dono apaga eventos" on public.shelf_events;
create policy "dono apaga eventos" on public.shelf_events for delete to authenticated using (auth.uid() = user_id);
revoke all on public.shelf_events from anon, authenticated;
grant delete on public.shelf_events to authenticated;
grant select on public.shelf_events to anon, authenticated;
grant insert (id, user_id, book_id, book_title, event_type, occurred_at, current_exit) on public.shelf_events to authenticated;
grant update (event_type, occurred_at, current_exit) on public.shelf_events to authenticated;

drop policy if exists "leitura publica" on public.profiles;
drop policy if exists "dono escreve" on public.profiles;
create policy "leitura publica" on public.profiles for select
  using (is_public or auth.uid() = id);
create policy "dono escreve" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- ---------- Storage: fotos de capa ----------
insert into storage.buckets (id, name, public)
values ('covers', 'covers', true)
on conflict (id) do nothing;

drop policy if exists "capas: dono envia" on storage.objects;
drop policy if exists "capas: dono altera" on storage.objects;
drop policy if exists "capas: dono apaga" on storage.objects;
create policy "capas: dono envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "capas: dono altera" on storage.objects for update to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "capas: dono apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);

-- =============================================================
-- Esqueceram o PIN? Rode (troque o @ e o PIN novo):
--   update auth.users
--   set encrypted_password = crypt('123456', gen_salt('bf'))
--   where email = 'fulana@estante-de-leitura.app';
-- =============================================================

-- ---------- Passaporte literário ----------
alter table public.profiles add column if not exists passport_cover text not null default 'Verde-musgo'
  check (passport_cover in ('Verde-musgo','Vinho','Azul-petróleo','Marrom'));

create table if not exists public.passport_stamps (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id smallint not null,
  position bigint generated always as identity,
  recorded_at timestamptz not null default now(),
  date text check (date ~ '^[0-9]{4}(-[0-9]{2}-[0-9]{2})?$'),
  book_id uuid,
  primary key (user_id, id),
  foreign key (book_id,user_id) references public.books(id,user_id) on delete set null (book_id)
);
-- Amplia também a restrição das instalações com as dez primeiras coleções.
alter table public.passport_stamps drop constraint if exists passport_stamps_id_check;
alter table public.passport_stamps add constraint passport_stamps_id_check check (id between 1 and 96);
alter table public.passport_stamps enable row level security;
revoke all on public.passport_stamps from anon, authenticated;
grant select, insert (user_id,id,date,book_id) on public.passport_stamps to authenticated;
drop policy if exists "leitor consulta passaporte" on public.passport_stamps;
create policy "leitor consulta passaporte" on public.passport_stamps for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "leitor registra selo" on public.passport_stamps;
create policy "leitor registra selo" on public.passport_stamps for insert to authenticated
  with check (user_id = auth.uid());

-- Visitantes recebem somente três números de selo, sem livro ou data.
create or replace function public.read_passport(owner_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(item order by position desc), '[]'::jsonb)
  from (
    select position, case when owner_id = auth.uid()
      then jsonb_strip_nulls(jsonb_build_object('id',id,'date',date,'book_id',book_id))
      else jsonb_build_object('id',id) end as item
    from public.passport_stamps
    where user_id = owner_id and (owner_id = auth.uid() or public.is_public_owner(owner_id))
    order by position desc limit case when owner_id = auth.uid() then null else 3 end
  ) recent;
$$;
revoke all on function public.read_passport(uuid) from public;
grant execute on function public.read_passport(uuid) to anon, authenticated;

-- ---------- Hábitos de leitura (calendário privado) ----------
create table if not exists public.reading_days (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id date not null check (id >= date '2027-01-01' and isfinite(id)),
  primary key (user_id, id)
);
alter table public.reading_days enable row level security;
revoke all on public.reading_days from anon, authenticated;
grant select, insert, delete on public.reading_days to authenticated;
drop policy if exists "calendário pessoal" on public.reading_days;
create policy "calendário pessoal" on public.reading_days for all to authenticated
  using (user_id = auth.uid() and id >= date '2027-01-01')
  with check (user_id = auth.uid() and id >= date '2027-01-01');
