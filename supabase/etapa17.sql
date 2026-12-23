-- ============================================================
--  FORMIGUEIRO · etapa 17: FASES ANTERIORES, "PASSARAM VOCÊ" E PARTIDAS DO X1
--  Rodar depois da etapa16 (e de novo, se o banco.sql for rodado outra vez). Pode rodar mais de uma vez.
-- ============================================================
-- quem tinha o 1º lugar de uma fase e perdeu
create table if not exists public.passed (
  player uuid not null references public.players(id) on delete cascade, level int not null, at timestamptz not null default now(), seen boolean not null default false, primary key (player, level));
alter table public.passed enable row level security; revoke all on public.passed from public, anon, authenticated;

create or replace function public.rec_passed() returns trigger language plpgsql security definer set search_path = '' as $$
declare o public.records;
begin
  select * into o from public.records where level = new.level and player <> new.player order by ms, at limit 1;
  if o.player is not null and (new.ms, new.at) >= (o.ms, o.at) then return null; end if;      -- não ficou em 1º
  delete from public.passed where player = new.player and level = new.level;
  if o.player is null or (tg_op = 'UPDATE' and (old.ms, old.at) < (o.ms, o.at)) then return null; end if;      -- já era o 1º
  insert into public.passed (player, level) values (o.player, new.level) on conflict (player, level) do update set at = now(), seen = false;
  return null;
end $$;
drop trigger if exists rec_passed on public.records; create trigger rec_passed after insert or update of ms on public.records for each row execute function public.rec_passed();

-- cartas "passaram você" dos últimos 7 dias. Some sozinha se a pessoa recuperar o lugar
create or replace function public.lost_tops() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me();
begin
  delete from public.passed where player = u and at < now() - interval '7 days';
  return (select coalesce(jsonb_agg(to_jsonb(z) order by z.s), '[]') from (
    select p.level l, extract(epoch from now() - p.at)::int s, p.seen read, q.tag t, coalesce(nullif(q.name, ''), 'Formiga') n, q.color c, f.ms, m.ms my,
      1 + (select count(*) from public.records o where o.level = p.level and (o.ms, o.at) < (m.ms, m.at)) pos
    from public.passed p join public.records m on m.level = p.level and m.player = u
      cross join lateral (select * from public.records r where r.level = p.level order by r.ms, r.at limit 1) f join public.players q on q.id = f.player
    where p.player = u and f.player <> u order by p.at desc limit 10) z);
end $$;
create or replace function public.lost_seen(p_level int) returns void language plpgsql security definer set search_path = '' as $$
begin update public.passed set seen = true where player = public.social_me() and level = p_level; end $$;

-- tempos e posições. A própria pessoa vê todas; dos outros, só os pódios. Posição conta até 100 (100 = 100º ou mais)
create or replace function public.my_levels(p_tag text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); a uuid := case when p_tag is null then u else (select id from public.players where tag = p_tag) end;
begin
  return (select coalesce(jsonb_agg(jsonb_build_array(z.level, z.ms, z.pos) order by z.level), '[]') from (
    select r.level, r.ms, 1 + k.n pos from public.records r
      cross join lateral (select count(*) n from (select 1 from public.records o where o.level = r.level and (o.ms, o.at) < (r.ms, r.at) limit 99) x) k
    where r.player = a and (a = u or k.n < 3)) z);
end $$;

-- igual ao de antes, mais o código da pessoa (para mostrar o visual e abrir o perfil)
create or replace function public.top_records(p_level int) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object('t', x.tag, 'n', coalesce(nullif(x.name, ''), 'Formiga'), 'c', x.color, 'ms', x.ms, 'me', x.player = auth.uid()) order by x.ms, x.at)
      from (select r.ms, r.at, r.player, q.name, q.color, q.tag from public.records r join public.players q on q.id = r.player where r.level = p_level order by r.ms, r.at limit 3) x), '[]'::jsonb),
    'me', (select jsonb_build_object('ms', m.ms, 'pos', 1 + (select count(*) from public.records o where o.level = p_level and (o.ms, o.at) < (m.ms, m.at)))
      from public.records m where m.level = p_level and m.player = auth.uid()))
$$;

-- últimas partidas do x1
create or replace function public.x1_log() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me();
begin
  return (select coalesce(jsonb_agg(to_jsonb(z) order by z.m desc), '[]') from (
    select g.id m, g.kind k, extract(epoch from now() - g.at)::int s, case when g.win = 0 then 0 when g.win = a.side then 1 else -1 end res, a.ms, a.pct, a.delta d,
      b.ms oms, b.pct opct, q.tag t, q.color c, case when b.match is not null then coalesce(nullif(q.name, ''), 'Formiga') end n
    from public.x1_sides a join public.x1_matches g on g.id = a.match left join public.x1_sides b on b.match = a.match and b.side = 3 - a.side left join public.players q on q.id = b.player
    where a.player = u and (a.side = 1 or not g.ghost) and g.over and g.win is not null and g.start_at is not null order by a.match desc limit 30) z);
end $$;

do $$ declare f text; begin
  execute 'revoke all on function public.rec_passed() from public, anon, authenticated';
  foreach f in array array['lost_tops()','lost_seen(int)','my_levels(text)','top_records(int)','x1_log()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
