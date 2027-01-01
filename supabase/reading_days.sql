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
notify pgrst, 'reload schema';
