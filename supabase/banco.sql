-- Formigueiro: banco da etapa 6. Cole tudo no SQL Editor do Supabase e toque em Run.
-- Ninguém lê nem escreve nas tabelas direto: o jogo só usa as funções abaixo.

create table if not exists public.players (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '', color smallint not null default 0,
  level int not null default 1, save jsonb, rev int not null default 0, dev text,
  claim text unique, claim_at timestamptz,
  created_at timestamptz not null default now(), seen_at timestamptz not null default now(),
  ranked_games int not null default 0, ranked_wins int not null default 0, rank_points int not null default 0  -- x1 (etapa 10)
);
create table if not exists public.records (
  level int not null, player uuid not null references public.players(id) on delete cascade,
  ms int not null, at timestamptz not null default now(), primary key (level, player)
);
create index if not exists records_top on public.records (level, ms, at);
create table if not exists public.plays (
  player uuid not null references public.players(id) on delete cascade, day date not null,
  secs int not null default 0, videos int not null default 0, wins int not null default 0, losses int not null default 0,
  primary key (player, day)
);
create index if not exists plays_day on public.plays (day);
create table if not exists public.level_min (level int primary key, ms int not null);
create table if not exists public.admins (id uuid primary key references auth.users(id) on delete cascade);

alter table public.players enable row level security;
alter table public.records enable row level security;
alter table public.plays enable row level security;
alter table public.level_min enable row level security;
alter table public.admins enable row level security;
revoke all on public.players, public.records, public.plays, public.level_min, public.admins from anon, authenticated;

-- menor tempo possível de cada fase (em décimos de segundo): abaixo disso o recorde é recusado
insert into public.level_min (level, ms)
select o, v * 100 from unnest(array[127,164,134,256,200,185,194,287,230,363,241,386,335,322,489,246,308,368,377,281,352,491,497,560,354,337,415,317,285,386,493,647,599,331,451,493,286,422,414,577,340,344,352,417,542,301,404,340,522,387,288,307,555,391,551,362,332,316,403,395,358,468,310,518,383,417,415,374,328,394,423,417,253,407,439,401,292,503,337,436,380,460,661,397,343,687,537,299,354,455,418,525,678,498,420,333,397,315,265,462,413,410,382,670,499,442,553,252,454,423,331,352,302,301,337,704,317,577,439,628,348,356,361,302,333,431,528,446,556,291,441,527,410,296,482,425,317,340,584,308,370,327,310,512,413,316,481,328,408,254,375,479,325,437,527,331,431,489,364,545,328,385,474,300,327,281,430,415,474,591,302,767,478,331,317,437,677,304,356,429,353,581,589,372,328,379,677,301,213,619,665,446,437,346,551,365,436,456,446,561,303,480,315,713,315,353,519,368,695,383,378,508,487,347,315,443,409,380,570,591,287,372,596,333,829,327,503,459,476,812,389,543,428,457,792,306,331,773,469,412,401,430,426,393,596,744,423,342,438,499,584,353,502,338,498,407,474,426,695,273,568,351,291,243,586,315,373,372,356,462,489,704,670,428,615,744,441,611,266,316,402,521,284,804,320,414,393,394,298,358,419,480,502,485,285,338,447,333,477,472,300,320,301,481,344,781,497,371,385,669,494,378,1013,322,437,544,317,317,596,467,359,460,545,531,408,412,462,512,307,333,238,511,352,398,416,301,408,446,342,807,661,479,371,336,436,479,364,303,399,343,617,315,336,567,337,299,379,415,424,561,774,473,435,546,857,512,446,346,448,1075,393,288,596,631,432,545,406,315,608,404,443,410,333,328,463,305,374,347,643,414,430,661,570,421,436,559,376,568,663,338,713,234,532,596,333,332,441,877,410,524,544,314,327,830,538,447,448,509,328,836,320,333,425,424,335,377,439,737,371,339,436,251,315,423,974,372,369,781,441,262,252,418,331,574,458,421,366,567,459,375,315,353,425,327,499,643,592,353,614,331,300,441,987,975,411,559,395,427,550,949,320,272,545,381,380,596,337,411,452,518,316,699,333,391,477,423,560,472,350,316,302,437,343,481,579,669,369,781,781,663,374,545,327,386,351,592,569,545,590,394,427,377,243,400,518,927,394,441,389,1076,481,724,396,386,351,328,853,398,315,993,683,559,425,1061,614,297,378,395,643,701,579,488,342,833,312,405,472,632,686,464,701,360,331,328,406,364,607,383,427,632,579,699,296,589,737,328,381,447,524,367,730,475,770,393,564,327,531,688,417,376,354,563,343,465,584,589,487,333,545,662,781,637,426,625,466,316,327,500,570,503,759,521,681,632,545,647,357,939,369,375,474,306,327,570,1127,784,316,598,577,404,625,604,920,370,629,748,625,351,462,462,433,415,447,417,863,327,736,393,327,398,498,718,339,357,646,829,332,744,376,1023,315,505,438,352,760,347,348,331,766,302,559,361,614,287,440,484,327,557,713,313,361,746,265,351,870,443,316,545,439,331,415,601,417,375,406,387,390,455,352,355,356,499,393,557,467,401,492,372,461,643,829,425,512,333,1013,293,288,625,315,520,637,379,333,376,338,464,615,282,436,993,442,629,417,316,365,445,713,439,912,688,418,300,815,618,425,499,394,573,341,552,414,833,625,559,331,678,920,404,646,327,381,392,299,482,242,724,582,421,315,693,464,311,749,403,341,339,569,314,448,405,411,543,796,326,425,314,424,640,417,315,462,405,389,596,335,414,376,447,303,454,328,497,469,405,629,524,496,736,497,333,335,688,318,491,353,393,833,333,662,372,359,528,426,441,618,557,301,362,556,327,629,328,614,409,625,660,322,545,345,436,450,315,299,567,367,238,437,545,310,466,404,781,559,317,570,451,385,545,473,389,245,724,376,742,580,396,378,317,425,364,467,595,315,645,626,338,335,376,559,327,380,366,475,701,315,315,643,625,475,367,625,353,325,352,957,378,484,497,424,317,935,590,244,705,724,573,353,614,436,559,568,375,596,315,463,452,596,498,281,338,308,368,692,403,503,242,500,356,479,487,458,538,293,441,579,460,408,254,713,864,614,283,468,633,688,323,378,518,425,243,479,643,781,393,359,337,586,790,407,302,511,410,388,339,315,781,403,851,341,451,439,579,356,315,596,569,596,489,881,436,336,394,445,409,529,301,647,600,338,410,357,331,481,584,302,471,317,574,427,562,724,304,357,426,602,625,561,574,411,726]) with ordinality t(v, o)
on conflict (level) do update set ms = excluded.ms;

create or replace function public.clean_name(t text) returns text language sql immutable set search_path = '' as $$
  select case when s ~* '(puta|caralh|porra|viad|buceta|cuz[aã]o|merda|nazi|hitler|estupr|fuck|nigg|rape)' then 'Formiga' else s end
  from (select left(btrim(regexp_replace(regexp_replace(coalesce(t, ''), '[^[:alnum:] ._-]', '', 'g'), '\s+', ' ', 'g')), 14) as s) x
$$;

create or replace function public.day_br() returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

-- envia o progresso. Se outro aparelho gravou depois, devolve conflito com o progresso guardado
create or replace function public.sync(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); r public.players; d jsonb := coalesce(p->'day', '{}'::jsonb); lv int;
begin
  if u is null then raise exception 'sem sessao'; end if;
  if length(p::text) > 200000 then raise exception 'grande demais'; end if;
  lv := greatest(1, least(100000, coalesce((p->>'level')::int, 1)));
  insert into public.players (id) values (u) on conflict do nothing;
  select * into r from public.players where id = u for update;
  if r.rev > 0 and r.dev is distinct from (p->>'dev') and r.rev <> coalesce((p->>'rev')::int, 0) and not coalesce((p->>'force')::boolean, false) then
    return jsonb_build_object('conflict', true, 'save', r.save, 'level', r.level, 'rev', r.rev);
  end if;
  update public.players set name = public.clean_name(p->>'name'), color = greatest(0, least(9, coalesce((p->>'color')::int, 0))),
    level = lv, save = p->'save', dev = left(p->>'dev', 12), rev = r.rev + 1, seen_at = now() where id = u;
  insert into public.plays as a (player, day, secs, videos, wins, losses)
  values (u, public.day_br(), greatest(0, least(86400, coalesce((d->>'s')::int, 0))), greatest(0, least(500, coalesce((d->>'v')::int, 0))),
    greatest(0, least(1000, coalesce((d->>'w')::int, 0))), greatest(0, least(1000, coalesce((d->>'l')::int, 0))))
  on conflict (player, day) do update set secs = least(86400, a.secs + excluded.secs), videos = a.videos + excluded.videos,
    wins = a.wins + excluded.wins, losses = a.losses + excluded.losses;
  return jsonb_build_object('rev', r.rev + 1);
end $$;

create or replace function public.my_save() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('save', save, 'level', level, 'rev', rev) from public.players where id = auth.uid() and rev > 0
$$;

-- recordes em lote: {"10": 128000, ...}. Tempo impossível é ignorado
create or replace function public.submit_records(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'sem sessao'; end if;
  if length(p::text) > 4000 then raise exception 'grande demais'; end if;
  insert into public.players (id) values (u) on conflict do nothing;
  insert into public.records as r (level, player, ms)
  select m.level, u, e.value::int from jsonb_each_text(p) e join public.level_min m on m.level::text = e.key
  where e.value ~ '^\d{4,7}$' and e.value::int >= m.ms and e.value::int <= 3600000
  on conflict (level, player) do update set ms = excluded.ms, at = now() where excluded.ms < r.ms;
end $$;

create or replace function public.top_records(p_level int) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object('n', coalesce(nullif(x.name, ''), 'Formiga'), 'c', x.color, 'ms', x.ms, 'me', x.player = auth.uid()) order by x.ms, x.at)
      from (select r.ms, r.at, r.player, q.name, q.color from public.records r join public.players q on q.id = r.player where r.level = p_level order by r.ms, r.at limit 3) x), '[]'::jsonb),
    'me', (select jsonb_build_object('ms', m.ms, 'pos', 1 + (select count(*) from public.records o where o.level = p_level and (o.ms, o.at) < (m.ms, m.at)))
      from public.records m where m.level = p_level and m.player = auth.uid()))
$$;

-- visitante entrou com Google: um código de uso único prova que os recordes são dele
create or replace function public.make_claim() returns text language plpgsql security definer set search_path = '' as $$
declare c text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  update public.players set claim = c, claim_at = now() where id = auth.uid();
  if not found then return null; end if;
  return c;
end $$;
create or replace function public.claim_guest(p_code text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); g uuid;
begin
  if u is null or length(coalesce(p_code, '')) <> 64 then return; end if;
  select q.id into g from public.players q join auth.users a on a.id = q.id
    where q.claim = p_code and q.claim_at > now() - interval '1 hour' and a.is_anonymous and q.id <> u for update of q;
  if g is null then return; end if;
  insert into public.players (id) values (u) on conflict do nothing;
  insert into public.records as r (level, player, ms, at) select level, u, ms, at from public.records where player = g
    on conflict (level, player) do update set ms = excluded.ms, at = excluded.at where excluded.ms < r.ms;
  insert into public.plays as a (player, day, secs, videos, wins, losses) select u, day, secs, videos, wins, losses from public.plays where player = g
    on conflict (player, day) do update set secs = least(86400, a.secs + excluded.secs), videos = a.videos + excluded.videos, wins = a.wins + excluded.wins, losses = a.losses + excluded.losses;
  update public.players n set created_at = least(n.created_at, o.created_at) from public.players o where n.id = u and o.id = g;
  delete from auth.users where id = g;
end $$;

-- apagar a conta e tudo o que é dela (exigência da Play Store)
create or replace function public.delete_me() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sem sessao'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- painel do dono: só para quem está em admins
create or replace function public.admin_panel() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t date := public.day_br();
begin
  if not exists (select 1 from public.admins where id = auth.uid()) then raise exception 'sem acesso'; end if;
  return jsonb_build_object(
    'total', (select count(*) from public.players),
    'hoje', (select count(*) from public.plays where day = t),
    'dias', (select jsonb_agg(jsonb_build_object('d', g.d, 'n', (select count(*) from public.plays where day = g.d)) order by g.d) from (select t - i as d from generate_series(0, 13) i) g),
    'volta', (select jsonb_build_object('n', count(*), 'd1', count(*) filter (where v1), 'n7', count(*) filter (where c <= t - 7), 'd7', count(*) filter (where v7 and c <= t - 7)) from (
      select q.c, exists (select 1 from public.plays y where y.player = q.id and y.day = q.c + 1) v1, exists (select 1 from public.plays y where y.player = q.id and y.day = q.c + 7) v7
      from (select id, (created_at at time zone 'America/Sao_Paulo')::date c from public.players) q where q.c between t - 30 and t - 1) z),
    'media', (select jsonb_build_object('min', round(avg(secs) / 60.0, 1), 'vid', round(avg(videos), 1), 'vit', round(avg(wins), 1), 'der', round(avg(losses), 1)) from public.plays where day > t - 7),
    'fases', (select jsonb_agg(jsonb_build_object('f', g.f, 'n', (select count(*) from public.players where level >= g.f)) order by g.f) from unnest(array[1,2,3,5,8,10,11,15,16,20,25,30,40,50,75,100,150,200,300,500]) g(f)),
    'param', (select coalesce(jsonb_agg(jsonb_build_object('f', level, 'n', n) order by n desc, level), '[]'::jsonb) from (select level, count(*) n from public.players where seen_at < now() - interval '3 days' group by level order by n desc, level limit 8) s));
end $$;

revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function public.sync(jsonb), public.my_save(), public.submit_records(jsonb), public.top_records(int),
  public.make_claim(), public.claim_guest(text), public.delete_me(), public.admin_panel() to authenticated;
