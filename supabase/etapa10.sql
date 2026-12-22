-- Formigueiro: etapa 10 (x1 ranqueado). Ordem: banco.sql, etapa8.sql, etapa9.sql, etapa10.sql. Pode repetir sem problema.
-- Cada celular manda o progresso a cada ~2 s (x1_beat) e recebe o do outro. Quem decide a partida é o servidor.

create table if not exists public.x1_maps (lvl int primary key, ms int not null);        -- ms = menor tempo aceito
-- uma linha por mês. pts null = ainda nas 10 partidas de classificação. A linha do mês passado fica congelada (vira prêmio)
create table if not exists public.x1_month (
  month text not null, player uuid not null references public.players(id) on delete cascade,
  pts int, games int not null default 0, wins int not null default 0, hist text not null default '',
  at timestamptz not null default now(), claimed boolean not null default false, primary key (month, player)
);
create index if not exists x1_month_top on public.x1_month (month, pts desc, wins desc) where pts is not null;
create table if not exists public.x1_queue (
  player uuid primary key references public.players(id) on delete cascade, since timestamptz not null default now(), ping timestamptz not null default now()
);
create table if not exists public.x1_matches (
  id bigint generated always as identity primary key, lvl int not null, kind text not null default 'r', code text unique,      -- r = vale rank, f = amigo, s = sozinho contra o relógio
  ghost boolean not null default false, start_at timestamptz, over boolean not null default false, win int,                   -- win: 1, 2 ou 0 (empate)
  day date not null, at timestamptz not null default now()
);
create index if not exists x1_matches_day on public.x1_matches (day);
create table if not exists public.x1_sides (
  match bigint not null references public.x1_matches(id) on delete cascade, side int not null, player uuid references public.players(id) on delete set null,
  pct int not null default 0, pct_at int not null default 0, ms int, track jsonb not null default '[]', ping timestamptz not null default now(), gone boolean not null default false,
  emo int not null default 0, emo_n int not null default 0, delta int not null default 0, p0 int, p1 int, est int not null default 0,
  primary key (match, side)
);
create index if not exists x1_sides_player on public.x1_sides (player, match desc);
create index if not exists x1_sides_est on public.x1_sides (est) where ms is not null;
do $$ declare t text; begin
  foreach t in array array['x1_maps','x1_month','x1_queue','x1_matches','x1_sides'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ===== NÚMEROS =====
create or replace function public.x1_cfg(k text) returns int language sql immutable set search_path = '' as $$
  select case k when 'secs' then 180 when 'drop' then 20 when 'intro' then 6 when 'level' then 20 when 'max' then 700 when 'place' then 10 when 'min' then 5 end
$$;      -- duração, segundos para voltar, contagem antes de começar, fase que libera, partidas ao vivo por dia, classificação, mínimo de partidas para prêmio

-- primeiro rank pelas vitórias em 10 (100 pontos por divisão, 500 por rank: Bronze 0, Prata 500, Ouro 1000, Diamante 1500, Lenda 2000)
create or replace function public.x1_first(w int) returns int language sql immutable set search_path = '' as $$
  select case when w >= 10 then 1200 when w >= 8 then 1000 when w >= 6 then 700 when w >= 4 then 500 when w >= 2 then 200 else 0 end
$$;
-- linha deste mês, criada na hora. Virou o mês: desce 1 rank (500 pontos). Quem não terminou a classificação continua de onde parou
create or replace function public.x1_row(u uuid) returns public.x1_month language plpgsql security definer set search_path = '' as $$
declare r public.x1_month; o public.x1_month; m text := public.month_br();
begin
  select * into r from public.x1_month where month = m and player = u;
  if r.player is null then
    select * into o from public.x1_month where player = u and month < m order by month desc limit 1;
    insert into public.x1_month (month, player, pts, hist) values (m, u, case when o.pts is not null then greatest(0, o.pts - 500) end, case when o.player is not null and o.pts is null then o.hist else '' end) on conflict do nothing;
    select * into r from public.x1_month where month = m and player = u;
  end if;
  return r;
end $$;
-- força usada na busca: pontos, ou o palpite de quem ainda está na classificação
create or replace function public.x1_est(r public.x1_month) returns int language sql immutable set search_path = '' as $$
  select coalesce(r.pts, case when length(r.hist) = 0 then 300 else public.x1_first(round(10.0 * (length(r.hist) - length(replace(r.hist, 'v', ''))) / length(r.hist))::int) end)
$$;

create or replace function public.x1_award(m bigint, s int, res int, half boolean) returns void language plpgsql security definer set search_path = '' as $$      -- res: 1 venceu, 0 empate, -1 perdeu
declare u uuid; r public.x1_month; d int := 0; n int; h text;
begin
  select player into u from public.x1_sides where match = m and side = s; if u is null then return; end if;
  perform public.x1_row(u);
  select * into r from public.x1_month where month = public.month_br() and player = u for update;
  if r.pts is null then
    if res = 0 then return; end if;
    h := r.hist || case when res = 1 then 'v' else 'd' end;
    n := case when length(h) >= public.x1_cfg('place') then public.x1_first(length(h) - length(replace(h, 'v', ''))) end;
  else
    h := r.hist; d := case res when 1 then 30 when -1 then case when r.pts < 500 then -10 else -20 end else 0 end;
    if half then d := d / 2; end if;
    n := greatest(0, r.pts + d);
  end if;
  update public.x1_month set pts = n, hist = h, games = games + 1, wins = wins + (res = 1)::int, at = clock_timestamp() where month = r.month and player = u;
  update public.players set ranked_games = ranked_games + 1, ranked_wins = ranked_wins + (res = 1)::int, rank_points = coalesce(n, 0) where id = u;
  update public.x1_sides set delta = coalesce(n - r.pts, 0), p0 = r.pts, p1 = n where match = m and side = s;
end $$;

-- progresso da gravação no instante t (ms)
create or replace function public.x1_at(tr jsonb, t int) returns int language sql immutable set search_path = '' as $$
  select coalesce(max((e->>1)::int), 0) from jsonb_array_elements(tr) e where (e->>0)::int <= t
$$;

-- acabou? decide uma vez só
create or replace function public.x1_judge(m bigint) returns void language plpgsql security definer set search_path = '' as $$
declare g public.x1_matches; a public.x1_sides; b public.x1_sides; t int; w int; lim int := public.x1_cfg('secs') * 1000; ap int; bp int; off interval := public.x1_cfg('drop') * interval '1 second';
begin
  select * into g from public.x1_matches where id = m for update;
  if g.id is null or g.over or g.start_at is null then return; end if;
  select * into a from public.x1_sides where match = m and side = 1; select * into b from public.x1_sides where match = m and side = 2;
  t := extract(epoch from clock_timestamp() - g.start_at) * 1000;
  if g.ghost and b.ms is not null and b.ms > t then b.ms := null; end if;      -- a gravação ainda não chegou lá
  if a.gone then w := 2; elsif b.gone then w := 1;
  elsif a.ms is not null and (b.ms is null or a.ms <= b.ms) then w := 1;
  elsif b.ms is not null then w := 2;
  elsif t >= lim + 2500 then                                                  -- 2,5 s para o último aviso chegar
    if g.kind = 's' then w := 2; else
    ap := a.pct; bp := case when g.ghost then public.x1_at(b.track, lim) else b.pct end;
    w := case when ap > bp then 1 when bp > ap then 2 when ap = 0 then 0 when g.ghost or a.pct_at <= b.pct_at then 1 else 2 end;
    end if;
  elsif t > 0 and not g.ghost and b.ping < clock_timestamp() - off and a.ping >= clock_timestamp() - off then w := 1;
  elsif t > 0 and not g.ghost and a.ping < clock_timestamp() - off and b.ping >= clock_timestamp() - off then w := 2;
  end if;
  if w is null then return; end if;
  update public.x1_matches set over = true, win = w where id = m;
  if g.kind = 'r' then
    perform public.x1_award(m, 1, case w when 1 then 1 when 0 then 0 else -1 end, g.ghost);
    if not g.ghost then perform public.x1_award(m, 2, case w when 2 then 1 when 0 then 0 else -1 end, false); end if;
  end if;
end $$;

create or replace function public.x1_view(m bigint, u uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare g public.x1_matches; me public.x1_sides; op public.x1_sides; q public.players; r public.x1_month; t int;
begin
  select * into g from public.x1_matches where id = m; select * into me from public.x1_sides where match = m and player = u and (side = 1 or not g.ghost);
  if me.match is null then return null; end if;
  select * into op from public.x1_sides where match = m and side = 3 - me.side; select * into q from public.players where id = op.player;
  select * into r from public.x1_month where player = op.player order by month desc limit 1;
  t := extract(epoch from clock_timestamp() - g.start_at) * 1000;
  return jsonb_build_object('m', g.id, 'l', g.lvl, 'k', g.kind, 'code', g.code, 'gh', g.ghost, 't', t, 'lim', public.x1_cfg('secs') * 1000, 'over', g.over,
    'res', case when g.over then case when g.win = 0 then 0 when g.win = me.side then 1 else -1 end end, 'ms', me.ms, 'pct', me.pct, 'd', me.delta, 'p0', me.p0, 'p1', me.p1,
    'op', case when op.match is not null then jsonb_build_object('n', coalesce(nullif(q.name, ''), 'Formiga'), 'c', coalesce(q.color, 0), 'pts', r.pts, 'pg', length(coalesce(r.hist, '')), 'g', coalesce(q.ranked_games, 0), 'w', coalesce(q.ranked_wins, 0),
      'pct', case when g.ghost then public.x1_at(op.track, coalesce(t, 0)) else op.pct end, 'ms', case when not g.ghost or op.ms <= t then op.ms end, 'gone', op.gone, 'e', op.emo, 'en', op.emo_n,
      'on', g.ghost or op.ping > clock_timestamp() - interval '7 seconds') end,
    'tr', case when g.ghost and t < 3000 then op.track end, 'gms', case when g.ghost and t < 3000 then op.ms end);
end $$;

-- partida em aberto desta pessoa (para voltar depois de cair)
create or replace function public.x1_live(u uuid) returns bigint language plpgsql security definer set search_path = '' as $$
declare i bigint;
begin
  for i in select g.id from public.x1_sides s join public.x1_matches g on g.id = s.match where s.player = u and (s.side = 1 or not g.ghost) and not g.over and g.start_at is not null loop perform public.x1_judge(i); end loop;
  select g.id into i from public.x1_sides s join public.x1_matches g on g.id = s.match where s.player = u and (s.side = 1 or not g.ghost) and not g.over and g.start_at is not null and not s.gone order by g.id desc limit 1;
  return i;
end $$;

create or replace function public.x1_home() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); r public.x1_month; q public.players; l bigint := public.x1_live(u);
begin
  r := public.x1_row(u); select * into q from public.players where id = u;
  if random() < 0.01 then perform public.x1_clean(); end if;
  return jsonb_build_object('pts', r.pts, 'hist', r.hist, 'g', r.games, 'w', r.wins, 'tg', q.ranked_games, 'live', case when l is not null then public.x1_view(l, u) end,
    'prize', exists (select 1 from public.x1_month where player = u and month < public.month_br() and not claimed and pts is not null and games >= public.x1_cfg('min')));
end $$;

-- mapa que nenhum dos dois jogou há pouco
-- mapas por rank: 201xx Bronze, 202xx Prata, 203xx Ouro, 204xx Diamante, 205xx Lenda. Nas primeiras partidas (sem rank), Prata.
create or replace function public.x1_tier(p uuid) returns int language plpgsql volatile security definer set search_path = '' as $$
declare r public.x1_month;
begin
  r := public.x1_row(p);
  return case when r.pts is null then 1 else least(4, greatest(0, r.pts / 500)) end;
end $$;
-- os dois jogam o mesmo mapa: vale o rank mais baixo da dupla
create or replace function public.x1_map(a uuid, b uuid) returns int language sql volatile security definer set search_path = '' as $$
  select m.lvl from public.x1_maps m left join (select g.lvl, max(g.id) k from public.x1_sides s join public.x1_matches g on g.id = s.match where s.player in (a, b) group by g.lvl) x on x.lvl = m.lvl
  where m.lvl / 100 - 201 = (select least(public.x1_tier(a), public.x1_tier(b)))
  order by (x.k is not null), case when x.k is null then random() end, x.k limit 1
$$;

-- procurar: chamada a cada 2 s. Devolve {w: segundos esperando}, a partida achada ou {none: true}
create or replace function public.x1_find() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); r public.x1_month; q public.x1_queue; o record; l bigint; e int; me int; lv int; s int; cheio boolean; k int;
begin
  select level into lv from public.players where id = u;
  if lv < public.x1_cfg('level') then raise exception 'bloqueado'; end if;
  perform pg_advisory_xact_lock(101010);
  l := public.x1_live(u); if l is not null then delete from public.x1_queue where player = u; return public.x1_view(l, u); end if;
  delete from public.x1_queue where ping < clock_timestamp() - interval '6 seconds';
  r := public.x1_row(u); me := public.x1_est(r);
  insert into public.x1_queue as z (player) values (u) on conflict (player) do update set ping = clock_timestamp() returning * into q;
  s := extract(epoch from clock_timestamp() - q.since);
  cheio := (select count(*) from public.x1_matches where day = public.day_br() and kind = 'r' and not ghost) >= public.x1_cfg('max');
  if not cheio then
    -- 0 a 10 s: até 1 divisão (ou 1 partida de diferença na classificação); 10 a 20 s: até 1 rank; depois: até 2 ranks
    select z.player, public.x1_est(x) est into o from public.x1_queue z join public.x1_month x on x.player = z.player and x.month = public.month_br()
      cross join lateral (select greatest(s, extract(epoch from clock_timestamp() - z.since)::int) w) t
      where z.player <> u
        and case when t.w < 10 then case when r.pts is null and x.pts is null then abs(length(r.hist) - length(x.hist)) <= 1 when r.pts is not null and x.pts is not null then abs(r.pts / 100 - x.pts / 100) <= 1 else false end
                 when t.w < 20 then case when r.pts is null and x.pts is null then abs(length(r.hist) - length(x.hist)) <= 4 else abs(me - public.x1_est(x)) <= 400 end
                 else abs(me - public.x1_est(x)) <= 1000 end
        and not exists (select 1 from public.x1_sides a join public.x1_sides b on b.match = a.match and b.side <> a.side join public.x1_matches g on g.id = a.match
                        where a.player = u and b.player = z.player and g.day = public.day_br() and g.kind = 'r' and not g.ghost)      -- a mesma dupla só vale rank 1 vez por dia
      order by abs(me - public.x1_est(x)), z.since limit 1;
    if o.player is not null then
      insert into public.x1_matches (lvl, day, start_at) values (public.x1_map(u, o.player), public.day_br(), clock_timestamp() + public.x1_cfg('intro') * interval '1 second') returning id into l;
      insert into public.x1_sides (match, side, player, est) values (l, 1, o.player, o.est), (l, 2, u, me);
      delete from public.x1_queue where player in (u, o.player);
      return public.x1_view(l, u);
    end if;
  end if;
  if s >= 30 or (cheio and s >= 5) then      -- ninguém: gravação de um jogador real, a mais parecida que ainda não foi usada hoje contra esta pessoa
    delete from public.x1_queue where player = u; k := public.x1_tier(u);
    select g.lvl, x.player, x.track, x.ms, x.est into o from (select w.* from public.x1_sides w join public.x1_matches y on y.id = w.match and y.lvl / 100 - 201 = k where w.ms is not null and w.player is not null and w.player <> u order by abs(w.est - me), w.match desc limit 300) x
      join public.x1_matches g on g.id = x.match and not (g.ghost and x.side = 2)
      where not exists (select 1 from public.x1_sides a join public.x1_sides b on b.match = a.match and b.side = 2 join public.x1_matches h on h.id = a.match
                        where a.player = u and a.side = 1 and h.ghost and b.player = x.player and h.day = public.day_br())
        and not exists (select 1 from public.x1_sides a join public.x1_matches h on h.id = a.match where a.player = u and h.lvl = g.lvl and h.at > now() - interval '2 days')
      order by (abs(x.est - me) / 200), random() limit 1;
    if o.lvl is null then      -- nem gravação: joga sozinho contra o relógio, sem valer rank; se terminar, vira gravação para os próximos
      insert into public.x1_matches (lvl, kind, day, start_at) values (public.x1_map(u, u), 's', public.day_br(), clock_timestamp() + public.x1_cfg('intro') * interval '1 second') returning id into l;
      insert into public.x1_sides (match, side, player, est) values (l, 1, u, me);
      return public.x1_view(l, u);
    end if;
    insert into public.x1_matches (lvl, day, start_at, ghost) values (o.lvl, public.day_br(), clock_timestamp() + public.x1_cfg('intro') * interval '1 second', true) returning id into l;
    insert into public.x1_sides (match, side, player, est) values (l, 1, u, me);
    insert into public.x1_sides (match, side, player, est, track, ms) values (l, 2, o.player, o.est, o.track, o.ms);
    return public.x1_view(l, u);
  end if;
  return jsonb_build_object('w', s);
end $$;
create or replace function public.x1_cancel() returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(101010);
  delete from public.x1_queue where player = auth.uid();
  delete from public.x1_matches g using public.x1_sides s where s.match = g.id and s.player = auth.uid() and s.side = 1 and g.kind = 'f' and g.start_at is null;
end $$;

-- a cada ~2 s: meu progresso; volta o do outro. p_done = limpei tudo
create or replace function public.x1_beat(p_m bigint, p_pct int, p_done boolean, p_emo int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); g public.x1_matches; s public.x1_sides; t int; p int; mn int;
begin
  if u is null then raise exception 'sem sessao'; end if;
  select * into g from public.x1_matches where id = p_m for update; select * into s from public.x1_sides where match = p_m and player = u and (side = 1 or not g.ghost);
  if s.match is null then return null; end if;
  if g.start_at is not null and not g.over then
    t := extract(epoch from clock_timestamp() - g.start_at) * 1000; p := greatest(s.pct, least(99, greatest(0, coalesce(p_pct, 0))));
    select ms into mn from public.x1_maps where lvl = g.lvl;
    if t < 0 or t > public.x1_cfg('secs') * 1000 + 2500 then p := s.pct; end if;
    if p > s.pct and p > 100.0 * t / (mn * 0.6) then p := s.pct; end if;      -- mais rápido do que é possível
    update public.x1_sides set ping = clock_timestamp(), pct = p, pct_at = case when p > s.pct then t else s.pct_at end,
      track = case when p > s.pct then s.track || jsonb_build_array(jsonb_build_array(t, p)) else s.track end,
      ms = case when s.ms is null and p_done and t >= mn and t <= public.x1_cfg('secs') * 1000 + 1500 then t else s.ms end,
      emo = case when p_emo between 1 and 4 then p_emo else s.emo end, emo_n = s.emo_n + (p_emo between 1 and 4)::int
      where match = p_m and side = s.side;
    update public.x1_sides set pct = 100, track = track || jsonb_build_array(jsonb_build_array(ms, 100)) where match = p_m and side = s.side and ms is not null and pct < 100;
    perform public.x1_judge(p_m);
  end if;
  return public.x1_view(p_m, u);
end $$;
create or replace function public.x1_leave(p_m bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  update public.x1_sides s set gone = true from public.x1_matches g where g.id = p_m and s.match = p_m and s.player = auth.uid() and (s.side = 1 or not g.ghost) and not g.over and s.ms is null;
  perform public.x1_judge(p_m);
  return public.x1_view(p_m, auth.uid());
end $$;

-- partida com amigo, por link (não vale rank)
create or replace function public.x1_room() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); l bigint; c text;
begin
  perform public.x1_cancel();
  l := public.x1_live(u); if l is not null then return public.x1_view(l, u); end if;
  if (select count(*) from public.x1_sides s join public.x1_matches g on g.id = s.match where s.player = u and g.kind = 'f' and g.day = public.day_br()) >= 50 then raise exception 'limite'; end if;
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') into c from generate_series(1, 7);
  insert into public.x1_matches (lvl, kind, code, day) values (public.x1_map(u, u), 'f', c, public.day_br()) returning id into l;
  insert into public.x1_sides (match, side, player) values (l, 1, u);
  return public.x1_view(l, u);
end $$;
create or replace function public.x1_enter(p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); g public.x1_matches; h uuid;
begin
  if (select level from public.players where id = u) < public.x1_cfg('level') then raise exception 'bloqueado'; end if;
  select * into g from public.x1_matches where code = p_code for update;
  if g.id is null then return jsonb_build_object('r', 'nao'); end if;
  select player into h from public.x1_sides where match = g.id and side = 1;
  if h = u then return jsonb_build_object('r', 'voce'); end if;
  if exists (select 1 from public.x1_sides where match = g.id and side = 2 and player = u) then return public.x1_view(g.id, u); end if;
  if g.start_at is not null or (select ping < clock_timestamp() - interval '15 seconds' from public.x1_sides where match = g.id and side = 1) then return jsonb_build_object('r', 'nao'); end if;
  insert into public.x1_sides (match, side, player) values (g.id, 2, u);
  update public.x1_matches set start_at = clock_timestamp() + public.x1_cfg('intro') * interval '1 second', lvl = public.x1_map(h, u) where id = g.id;
  return public.x1_view(g.id, u);
end $$;
create or replace function public.x1_wait(p_m bigint) returns jsonb language plpgsql security definer set search_path = '' as $$      -- quem chamou, esperando o amigo
begin
  update public.x1_sides set ping = clock_timestamp() where match = p_m and side = 1 and player = auth.uid();
  return public.x1_view(p_m, auth.uid());
end $$;

create or replace function public.x1_board(p_kind text) returns jsonb language plpgsql security definer set search_path = '' as $$      -- g = todos, a = amigos, r = meu rank
declare u uuid := public.social_me(); m text := public.month_br(); r public.x1_month; o jsonb;
begin
  r := public.x1_row(u);
  with b as (
    select x.player id, x.pts, x.wins, x.at from public.x1_month x where x.month = m and x.pts is not null and x.games > 0
      and (p_kind = 'g' or (p_kind = 'r' and least(4, x.pts / 500) = least(4, r.pts / 500)) or (p_kind = 'a' and (x.player = u or x.player in (select f.b from public.friends f where f.a = u))))
  ), k as (select b.*, row_number() over (order by b.pts desc, b.wins desc, b.at, b.id) pos from b), me as (select pos from k where id = u)
  select jsonb_build_object('me', (select pos from me), 'rows', coalesce((select jsonb_agg(jsonb_build_object('pos', k.pos, 't', q.tag, 'n', coalesce(nullif(q.name, ''), 'Formiga'), 'c', q.color, 'p', k.pts, 'w', k.wins, 'me', k.id = u) order by k.pos)
    from k join public.players q on q.id = k.id where k.pos <= 50 or k.pos between (select pos from me) - 1 and (select pos from me) + 1), '[]'::jsonb)) into o;
  return o;
end $$;

-- prêmios dos meses que acabaram (marca como entregue). pos conta entre todos daquele mês
create or replace function public.x1_claim() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); o jsonb;
begin
  with c as (update public.x1_month set claimed = true where player = u and month < public.month_br() and not claimed and pts is not null and games >= public.x1_cfg('min') returning month, pts, wins, at)
  select coalesce(jsonb_agg(jsonb_build_object('m', c.month, 'p', c.pts, 'w', c.wins, 'pos', 1 + (select count(*) from public.x1_month x where x.month = c.month and x.games >= public.x1_cfg('min') and x.player <> u
    and (x.pts, x.wins) >= (c.pts, c.wins) and ((x.pts, x.wins) > (c.pts, c.wins) or (x.at, x.player) < (c.at, u)))) order by c.month desc), '[]'::jsonb) into o from c;
  return o;
end $$;

-- visitante virou conta Google: fica a melhor linha de cada mês (chamada pelo claim_guest)
create or replace function public.claim_extra(g uuid, u uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.race_members m set player = u where player = g and not exists (select 1 from public.race_members o where o.player = u and (o.day = m.day or o.race = m.race));
  insert into public.daily as d (day, player, pct, won, ms, at) select day, u, pct, won, ms, at from public.daily where player = g
    on conflict (day, player) do update set pct = greatest(d.pct, excluded.pct), won = d.won or excluded.won, ms = least(d.ms, excluded.ms);
  insert into public.colony_wins as c (week, player, wins, got) select week, u, wins, got from public.colony_wins where player = g
    on conflict (week, player) do update set wins = greatest(c.wins, excluded.wins), got = greatest(c.got, excluded.got);
  insert into public.x1_month as x (month, player, pts, games, wins, hist, at, claimed) select month, u, pts, games, wins, hist, at, claimed from public.x1_month where player = g
    on conflict (month, player) do update set pts = excluded.pts, games = excluded.games, wins = excluded.wins, hist = excluded.hist, at = excluded.at, claimed = x.claimed or excluded.claimed
      where coalesce(excluded.pts, -1) > coalesce(x.pts, -1) or (x.pts is null and length(excluded.hist) > length(x.hist));
  update public.players n set ranked_games = n.ranked_games + o.ranked_games, ranked_wins = n.ranked_wins + o.ranked_wins, rank_points = greatest(n.rank_points, o.rank_points) from public.players o where n.id = u and o.id = g;
  update public.x1_sides s set player = u where player = g and not exists (select 1 from public.x1_sides o where o.match = s.match and o.player = u);
end $$;

-- limpeza: partidas de mais de 60 dias somem (as gravações novas ficam)
create or replace function public.x1_clean() returns void language sql security definer set search_path = '' as $$ delete from public.x1_matches where at < now() - interval '60 days' or (start_at is null and at < now() - interval '1 day') $$;

do $$ declare f text; begin
  foreach f in array array['x1_cfg(text)','x1_first(int)','x1_row(uuid)','x1_est(public.x1_month)','x1_tier(uuid)','x1_award(bigint,int,int,boolean)','x1_at(jsonb,int)','x1_judge(bigint)','x1_view(bigint,uuid)','x1_live(uuid)','x1_home()','x1_map(uuid,uuid)','x1_find()','x1_cancel()',
    'x1_beat(bigint,int,boolean,int)','x1_leave(bigint)','x1_room()','x1_enter(text)','x1_wait(bigint)','x1_board(text)','x1_claim()','claim_extra(uuid,uuid)','x1_clean()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['x1_home()','x1_find()','x1_cancel()','x1_beat(bigint,int,boolean,int)','x1_leave(bigint)','x1_room()','x1_enter(text)','x1_wait(bigint)','x1_board(text)','x1_claim()'] loop
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- mapas e o menor tempo aceito em cada um (ms)
delete from public.x1_maps where lvl < 20100;
insert into public.x1_maps (lvl, ms) values (20101,33600), (20102,28800), (20103,46000), (20104,45600), (20105,48000), (20106,49600), (20107,40000), (20108,44000), (20109,32400), (20110,52800), (20111,38800), (20112,39600), (20113,44400), (20114,31200), (20115,31600), (20116,45200), (20117,36400), (20118,35600), (20119,32400), (20120,45200), (20121,36000), (20122,29600), (20123,38800), (20124,41600), (20125,36800), (20126,47200), (20127,38400), (20128,54000), (20129,39600), (20130,27200), (20131,36800), (20132,54000), (20133,36800), (20134,30000), (20135,31600), (20201,51600), (20202,35600), (20203,43600), (20204,45200), (20205,56400), (20206,34400), (20207,45200), (20208,44400), (20209,38000), (20210,47200), (20211,28000), (20212,43600), (20213,40400), (20214,33200), (20215,55200), (20216,50400), (20217,53200), (20218,58400), (20219,34000), (20220,39600), (20221,42000), (20222,30400), (20223,44400), (20224,51200), (20225,40000), (20226,40800), (20227,40800), (20228,48400), (20229,49200), (20230,41200), (20231,51200), (20232,40950), (20233,52400), (20234,56000), (20235,46800), (20301,54000), (20302,36400), (20303,44800), (20304,48000), (20305,52800), (20306,43600), (20307,51600), (20308,39600), (20309,34000), (20310,41200), (20311,54000), (20312,56800), (20313,50400), (20314,35600), (20315,40400), (20316,47200), (20317,40000), (20318,39600), (20319,60000), (20320,57600), (20321,47600), (20322,40000), (20323,53600), (20324,56400), (20325,60000), (20326,52800), (20327,49200), (20328,49200), (20329,55200), (20330,45200), (20331,35600), (20332,55200), (20333,46400), (20334,58800), (20335,40000), (20401,56800), (20402,55600), (20403,52800), (20404,34400), (20405,51600), (20406,53200), (20407,59200), (20408,43200), (20409,60000), (20410,44000), (20411,46800), (20412,47200), (20413,55200), (20414,49200), (20415,59200), (20416,56800), (20417,42800), (20418,39600), (20419,57600), (20420,40000), (20421,44000), (20422,49200), (20423,39600), (20424,46800), (20425,46800), (20426,58000), (20427,58800), (20428,56800), (20429,44400), (20430,57600), (20431,42400), (20432,60000), (20433,44400), (20434,44000), (20435,54000), (20501,57600), (20502,45600), (20503,54800), (20504,57200), (20505,59600), (20506,46000), (20507,59600), (20508,42400), (20509,54000), (20510,57200), (20511,56000), (20512,53600), (20513,39200), (20514,41600), (20515,57600), (20516,51200), (20517,45600), (20518,53200), (20519,50400), (20520,50800), (20521,52400), (20522,49600), (20523,49200), (20524,41600), (20525,40000), (20526,54400), (20527,55600), (20528,59600), (20529,58400), (20530,43600), (20531,57200), (20532,42400), (20533,52000), (20534,47600), (20535,55200) on conflict (lvl) do update set ms = excluded.ms;
