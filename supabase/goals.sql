-- Metas por ano. Executar uma vez antes de publicar a versão com Metas.
alter table public.profiles add column if not exists annual_goals jsonb;
update public.profiles
set annual_goals = jsonb_build_object(greatest('2026', to_char(created_at at time zone 'America/Sao_Paulo', 'YYYY')), annual_goal)
where annual_goals is null;
alter table public.profiles alter column annual_goals set default '{}'::jsonb;
alter table public.profiles alter column annual_goals set not null;
