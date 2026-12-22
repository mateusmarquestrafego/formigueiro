-- Formigueiro: etapa 9 (corrida de formigas, desafio do dia, meta da colônia).
-- Ordem: banco.sql, etapa8.sql, etapa9.sql. Pode repetir sem problema.

create table if not exists public.races (
  id bigint generated always as identity primary key, lvl int not null,
  created_at timestamptz not null default now(), ends_at timestamptz not null default now() + interval '24 hours'
);
create table if not exists public.race_members (
  race bigint not null references public.races(id) on delete cascade, player uuid not null references public.players(id) on delete cascade,
  day date not null, wins int not null default 0, at timestamptz not null default now(), claimed boolean not null default false,
  primary key (race, player), unique (player, day)
);
create table if not exists public.daily (
  day date not null, player uuid not null references public.players(id) on delete cascade,
  pct int not null default 0, won boolean not null default false, ms int, at timestamptz not null default now(), primary key (day, player)
);
create index if not exists daily_top on public.daily (day, ms) where ms is not null;
create table if not exists public.colony (week date primary key, target int not null);
create table if not exists public.colony_wins (
  week date not null references public.colony(week) on delete cascade, player uuid not null references public.players(id) on delete cascade,
  wins int not null default 0, got int not null default 0, primary key (week, player)
);
do $$ declare t text; begin
  foreach t in array array['races','race_members','daily','colony','colony_wins'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- sexta-feira do fim de semana em curso (null de segunda a quinta)
create or replace function public.weekend(d date) returns date language sql immutable set search_path = '' as $$
  select case when extract(isodow from d) >= 5 then d - (extract(isodow from d)::int - 5) end
$$;
-- 0 = Caça às migalhas, 1 = Meta da colônia (revezam a cada semana)
create or replace function public.week_kind(w date) returns int language sql immutable set search_path = '' as $$ select abs(((w - date '2027-01-01') / 7) % 2) $$;

-- a meta nasce do número de pessoas que jogaram nas últimas 2 semanas
create or replace function public.colony_open(w date) returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.colony where week = w) then return; end if;
  insert into public.colony (week, target) select w, greatest(30, 12 * count(distinct player))::int from public.plays where day > w - 14 and wins > 0 on conflict do nothing;
end $$;

create or replace function public.race_over(r bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select x.ends_at <= now() or (select count(*) filter (where wins >= 15) >= least(3, count(*)) from public.race_members where race = r) from public.races x where x.id = r
$$;

-- chamada pelo add_points (etapa8.sql) com as vitórias que o servidor aceitou
create or replace function public.after_wins(u uuid, k int) returns void language plpgsql security definer set search_path = '' as $$
declare r bigint; w date := public.weekend(public.day_br());
begin
  if k < 1 then return; end if;
  select m.race into r from public.race_members m join public.races x on x.id = m.race where m.player = u and not m.claimed and m.wins < 15 and x.ends_at > now() order by m.race desc limit 1;
  if r is not null then
    perform 1 from public.races where id = r for update;
    if not public.race_over(r) then update public.race_members set wins = least(15, wins + k), at = clock_timestamp() where race = r and player = u; end if;
  end if;
  if w is not null and public.week_kind(w) = 1 then
    perform public.colony_open(w);
    insert into public.colony_wins as c (week, player, wins) values (w, u, k) on conflict (week, player) do update set wins = c.wins + excluded.wins;
  end if;
end $$;

create or replace function public.race_view(u uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r bigint; o jsonb;
begin
  select m.race into r from public.race_members m where m.player = u and not m.claimed order by m.race desc limit 1;
  if r is null then return null; end if;
  select jsonb_build_object('left', greatest(0, extract(epoch from x.ends_at - now())::int), 'over', public.race_over(r), 'open', x.created_at > now() - interval '1 hour',
    'rows', (select jsonb_agg(jsonb_build_object('n', coalesce(nullif(q.name, ''), 'Formiga'), 'c', q.color, 't', q.tag, 'w', m.wins, 'me', m.player = u) order by m.wins desc, m.at, m.player)
      from public.race_members m join public.players q on q.id = m.player where m.race = r)) into o from public.races x where x.id = r;
  return o;
end $$;

-- entra numa corrida aberta (criada há menos de 1 hora, com vaga, nível parecido e sem ninguém adiantado) ou abre uma
create or replace function public.race_join() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); lv int; r bigint;
begin
  perform pg_advisory_xact_lock(90909);
  select level into lv from public.players where id = u;
  if exists (select 1 from public.race_members where player = u and (day = public.day_br() or not claimed)) then return public.race_view(u); end if;
  select x.id into r from public.races x where x.created_at > now() - interval '1 hour' and lv between x.lvl / 2 - 10 and x.lvl * 2 + 10
    and (select count(*) < 10 and coalesce(max(wins), 0) <= 3 from public.race_members where race = x.id) order by abs(x.lvl - lv), x.id limit 1;
  if r is null then insert into public.races (lvl) values (lv) returning id into r; end if;
  insert into public.race_members (race, player, day) values (r, u, public.day_br());
  return public.race_view(u);
end $$;

-- prêmio: quem já chegou recebe na hora; os outros, quando a corrida acaba
create or replace function public.race_claim() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); m public.race_members; p int; n int;
begin
  select * into m from public.race_members where player = u and not claimed order by race desc limit 1 for update;
  if m.race is null or (m.wins < 15 and not public.race_over(m.race)) then return null; end if;
  select x.p, x.n into p, n from (select player, row_number() over (order by wins desc, at, player) p, count(*) over () n from public.race_members where race = m.race) x where x.player = u;
  update public.race_members set claimed = true where race = m.race and player = u;
  return jsonb_build_object('pos', p, 'n', n, 'w', m.wins);
end $$;

-- resultado do desafio de hoje (vale também logo depois da meia-noite). ms só quando venceu sem ajuda
create or replace function public.daily_put(p_day date, p_pct int, p_won boolean, p_ms int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); t int := case when p_won and p_ms between 30000 and 3600000 then p_ms end;
begin
  if p_day = public.day_br() or (p_day = public.day_br() - 1 and extract(hour from now() at time zone 'America/Sao_Paulo') < 1) then
    insert into public.daily as d (day, player, pct, won, ms) values (p_day, u, case when p_won then 100 else greatest(0, least(99, coalesce(p_pct, 0))) end, coalesce(p_won, false), t)
      on conflict (day, player) do update set pct = greatest(d.pct, excluded.pct), won = d.won or excluded.won, ms = least(d.ms, excluded.ms);
  end if;
  return public.daily_view(u, p_day);
end $$;
create or replace function public.daily_view(u uuid, d date) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('n', count(*), 'won', count(*) filter (where won), 'pct', max(pct) filter (where player = u), 'ms', max(ms) filter (where player = u),
    'pos', case when max(ms) filter (where player = u) is not null then 1 + (select count(*) from public.daily o where o.day = d and o.ms < (select ms from public.daily where day = d and player = u)) end)
  from public.daily where day = d
$$;

create or replace function public.events() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); d date := public.day_br(); w date := public.weekend(d); c jsonb;
begin
  if w is not null and public.week_kind(w) = 1 then
    perform public.colony_open(w);
    select jsonb_build_object('target', x.target, 'total', coalesce((select sum(wins) from public.colony_wins where week = w), 0), 'n', (select count(*) from public.colony_wins where week = w),
      'mine', coalesce((select wins from public.colony_wins where week = w and player = u), 0), 'got', coalesce((select got from public.colony_wins where week = w and player = u), 0)) into c from public.colony x where x.week = w;
  end if;
  return jsonb_build_object('day', d, 'race', public.race_view(u), 'can', not exists (select 1 from public.race_members where player = u and (day = d or not claimed)), 'daily', public.daily_view(u, d), 'col', c,
    'colp', exists (select 1 from public.colony_wins k join public.colony x on x.week = k.week where k.player = u and k.got < (k.wins >= 1)::int + (k.wins >= 10)::int + (k.wins >= 30)::int
      and (select sum(wins) from public.colony_wins where week = k.week) >= x.target));
end $$;

-- baús da meta (1, 10 e 30 vitórias), de qualquer fim de semana em que a meta foi batida. Devolve quantos de cada
create or replace function public.colony_claim() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); k record; a int; o int[] := array[0, 0, 0];
begin
  for k in select c.* from public.colony_wins c join public.colony x on x.week = c.week where c.player = u and (select sum(wins) from public.colony_wins where week = c.week) >= x.target for update of c loop
    a := (k.wins >= 1)::int + (k.wins >= 10)::int + (k.wins >= 30)::int;
    for i in k.got + 1 .. a loop o[i] := o[i] + 1; end loop;
    if a > k.got then update public.colony_wins set got = a where week = k.week and player = u; end if;
  end loop;
  return to_jsonb(o);
end $$;

-- visitante virou conta Google (chamada pelo claim_guest)
create or replace function public.claim_extra(g uuid, u uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.race_members m set player = u where player = g and not exists (select 1 from public.race_members o where o.player = u and (o.day = m.day or o.race = m.race));
  insert into public.daily as d (day, player, pct, won, ms, at) select day, u, pct, won, ms, at from public.daily where player = g
    on conflict (day, player) do update set pct = greatest(d.pct, excluded.pct), won = d.won or excluded.won, ms = least(d.ms, excluded.ms);
  insert into public.colony_wins as c (week, player, wins, got) select week, u, wins, got from public.colony_wins where player = g
    on conflict (week, player) do update set wins = greatest(c.wins, excluded.wins), got = greatest(c.got, excluded.got);
end $$;

do $$ declare f text; begin
  foreach f in array array['weekend(date)','week_kind(date)','colony_open(date)','race_over(bigint)','after_wins(uuid,int)','race_view(uuid)','race_join()','race_claim()','daily_put(date,int,boolean,int)','daily_view(uuid,date)','events()','colony_claim()','claim_extra(uuid,uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['race_join()','race_claim()','daily_put(date,int,boolean,int)','events()','colony_claim()'] loop
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
