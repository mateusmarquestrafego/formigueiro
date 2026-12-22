-- Formigueiro: etapa 8 (ranking, Liga da Rainha, amigos, vidas, convite, perfil).
-- Precisa da etapa9.sql junto. Rode DEPOIS do banco.sql (e de novo, se um dia rodar o banco.sql outra vez). Pode repetir sem problema.

alter table public.players add column if not exists code text unique, add column if not exists tag text unique,
  add column if not exists scored_level int not null default 0, add column if not exists scored_at timestamptz,
  add column if not exists day_wins int not null default 0, add column if not exists day_on date,
  add column if not exists asked_at timestamptz,
  add column if not exists invited_by uuid references public.players(id) on delete set null,
  add column if not exists inv_got boolean not null default false, add column if not exists inv_paid int not null default 0;
create index if not exists players_invited on public.players (invited_by) where invited_by is not null;

create table if not exists public.scores (
  month text not null, player uuid not null references public.players(id) on delete cascade,
  pts int not null default 0, queen boolean not null default false, at timestamptz not null default now(),
  pos int, lpos int, claimed boolean not null default false, primary key (month, player)
);
create index if not exists scores_top on public.scores (month, pts desc, at);
create index if not exists scores_player on public.scores (player);
create table if not exists public.closed_months (month text primary key, at timestamptz not null default now());
-- quem tem o Passe Rainha no mês. Só o servidor grava aqui (depois, a conferência da Play Store)
create table if not exists public.passes (month text not null, player uuid not null references public.players(id) on delete cascade, primary key (month, player));
create table if not exists public.friends (
  a uuid not null references public.players(id) on delete cascade, b uuid not null references public.players(id) on delete cascade,
  at timestamptz not null default now(), primary key (a, b)
);
create table if not exists public.friend_asks (
  a uuid not null references public.players(id) on delete cascade, b uuid not null references public.players(id) on delete cascade,
  at timestamptz not null default now(), primary key (a, b)
);
create index if not exists friend_asks_to on public.friend_asks (b);
create table if not exists public.gifts (
  a uuid not null references public.players(id) on delete cascade, b uuid not null references public.players(id) on delete cascade,
  day date not null, taken boolean not null default false, at timestamptz not null default now(), primary key (a, b, day)
);
create index if not exists gifts_to on public.gifts (b, day);

do $$ declare t text; begin
  foreach t in array array['scores','closed_months','passes','friends','friend_asks','gifts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

create or replace function public.month_br() returns text language sql stable set search_path = '' as $$ select to_char(public.day_br(), 'YYYY-MM') $$;

-- pontos base da fase: fácil 10, normal 15, difícil 25, muito difícil 40
create or replace function public.level_pts(n int) returns int language sql immutable set search_path = '' as $$
  select (array[10,15,25,40])[1 + case when n between 1 and 1000 then substr('0000101013002230210301103011230121302213001230201302213022030121301023010130000302123000130111301023011230122301203012130220302113020230121300113012130121302103000130220300123011130020300223010130211300003011130220301113022230101300003001230100300213000030201301213002130121300003022230110300113012230001301213002130122302013010230021301223011030011302013020030121300023011230210301003012130001300023001230122301023010030021300113020230121302123012230110300213012230012302023022130100300023002130122301223001030122301113000130110300213022130101302003001130122302203021030001301223012230001301123020130211302223012230020301103000230200301103021130121301203011130212301123012230112300213010130222302013011130100300203022230212300003021130011302123001130021301123010230121301123021030000300223021030101302113001230111301223010030211301103011230110300013022230011302013020030121300223001230001302203010130200301123022130202301223010130210301123012030210302123002130122302003002230002300013011130120301113', n, 1)::int else 1 end]
$$;

-- jogador da sessão, com código de amigo e apelido público (tag) garantidos
create or replace function public.social_me() returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text;
begin
  if u is null then raise exception 'sem sessao'; end if;
  insert into public.players (id) values (u) on conflict do nothing;
  while exists (select 1 from public.players where id = u and code is null) loop
    select string_agg(substr(abc, 1 + floor(random() * 31)::int, 1), '') into c from generate_series(1, 6);
    begin
      update public.players set code = c, tag = replace(gen_random_uuid()::text, '-', '') where id = u and code is null;
    exception when unique_violation then null; end;
  end loop;
  return u;
end $$;

-- fecha os meses que acabaram: grava a posição final de cada um, uma vez só
create or replace function public.close_months() returns void language plpgsql security definer set search_path = '' as $$
declare cur text := public.month_br(); prv text := to_char(public.day_br() - interval '1 month', 'YYYY-MM'); m text;
begin
  if exists (select 1 from public.closed_months where month = prv) then return; end if;
  perform pg_advisory_xact_lock(80808);
  if exists (select 1 from public.closed_months where month = prv) then return; end if;
  for m in select distinct s.month from public.scores s where s.month < cur and not exists (select 1 from public.closed_months c where c.month = s.month) loop
    update public.scores s set pos = x.p, lpos = case when s.queen then x.l end
      from (select player, row_number() over (order by pts desc, at, player) p, row_number() over (partition by queen order by pts desc, at, player) l from public.scores where month = m) x
      where s.month = m and s.player = x.player;
    insert into public.closed_months (month) values (m) on conflict do nothing;
  end loop;
  insert into public.closed_months (month) values (prv) on conflict do nothing;
end $$;

-- vitórias novas: [[fase, sequência], ...]. O servidor calcula os pontos. Cada fase vale uma vez,
-- só até a fase em que a pessoa está, no máximo 150 por dia e nunca mais rápido do que é possível jogar.
create or replace function public.add_points(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); r public.players; e record; credit numeric; need numeric; dw int; last int; ad int := 0; k int := 0; q boolean; m text := public.month_br(); tot int;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 300 then raise exception 'pedido invalido'; end if;
  perform public.close_months();
  select * into r from public.players where id = u for update;
  credit := least(86400, extract(epoch from now() - coalesce(r.scored_at, now() - interval '1 hour')));
  dw := case when r.day_on = public.day_br() then r.day_wins else 0 end; last := r.scored_level;
  q := exists (select 1 from public.passes where month = m and player = u);
  for e in select (x->>0)::int as n, greatest(0, least(8, (x->>1)::int)) as s from jsonb_array_elements(p) x
      where jsonb_typeof(x) = 'array' and x->>0 ~ '^\d{1,6}$' and x->>1 ~ '^\d{1,2}$' order by 1 loop
    continue when e.n <= last;
    exit when e.n >= r.level or dw >= 150;
    need := coalesce((select ms from public.level_min where level = e.n), 30000) / 3000.0;
    exit when need > credit;
    credit := credit - need; dw := dw + 1; k := k + 1; last := e.n;
    ad := ad + round(public.level_pts(e.n) * (1 + e.s * 0.25) * case when q then 2 else 1 end);
  end loop;
  if ad > 0 then
    update public.players set scored_level = last, scored_at = now() - credit * interval '1 second', day_wins = dw, day_on = public.day_br() where id = u;
    insert into public.scores as s (month, player, pts, queen) values (m, u, ad, q)
      on conflict (month, player) do update set pts = s.pts + excluded.pts, queen = s.queen or excluded.queen, at = now();
    perform public.after_wins(u, k);     -- corrida e meta da colônia (etapa9.sql)
  end if;
  select pts into tot from public.scores where month = m and player = u;
  return jsonb_build_object('done', last, 'add', ad, 'pts', coalesce(tot, 0));
end $$;

-- g = geral, a = amigos, q = Liga da Rainha. Traz os 50 primeiros e os vizinhos de quem pediu
create or replace function public.board(p_kind text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); m text := public.month_br(); o jsonb;
begin
  perform public.close_months();
  with b as (
    select s.player id, s.pts, s.at, s.queen from public.scores s where s.month = m and (p_kind = 'g' or (p_kind = 'q' and s.queen))
    union all
    select f.id, coalesce(s.pts, 0), coalesce(s.at, 'infinity'::timestamptz), coalesce(s.queen, false)
      from (select b as id from public.friends where a = u union select u) f left join public.scores s on s.player = f.id and s.month = m where p_kind = 'a'
  ), r as (select b.*, row_number() over (order by b.pts desc, b.at, b.id) pos from b), me as (select pos, pts from r where id = u)
  select jsonb_build_object('total', (select count(*) from r), 'me', (select jsonb_build_object('pos', pos, 'p', pts) from me),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('pos', r.pos, 't', q.tag, 'n', coalesce(nullif(q.name, ''), 'Formiga'), 'c', q.color, 'p', r.pts, 'q', r.queen, 'me', r.id = u) order by r.pos)
      from r join public.players q on q.id = r.id where r.pos <= 50 or r.pos between (select pos from me) - 2 and (select pos from me) + 2), '[]'::jsonb)) into o;
  return o;
end $$;

-- prêmios de meses fechados que a pessoa ainda não viu (marca como entregue)
create or replace function public.claim_rank() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); o jsonb;
begin
  perform public.close_months();
  with c as (update public.scores set claimed = true where player = u and pos is not null and not claimed returning month, pos, lpos, pts)
  select coalesce(jsonb_agg(jsonb_build_object('m', month, 'pos', pos, 'lpos', lpos, 'p', pts) order by month desc), '[]'::jsonb) into o from c;
  return o;
end $$;

create or replace function public.friend_link(x uuid, y uuid) returns text language plpgsql security definer set search_path = '' as $$
begin
  if x = y then return 'voce'; end if;
  perform 1 from public.players where id in (x, y) order by id for update;
  if exists (select 1 from public.friends where a = x and b = y) then return 'ja'; end if;
  if (select count(*) from public.friends where a = x) >= 50 or (select count(*) from public.friends where a = y) >= 50 then return 'cheio'; end if;
  insert into public.friends (a, b) values (x, y), (y, x) on conflict do nothing;
  delete from public.friend_asks where (a = x and b = y) or (a = y and b = x);
  return 'ok';
end $$;

create or replace function public.add_friend(p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); f public.players;
begin
  select * into f from public.players where code = upper(btrim(coalesce(p_code, '')));
  if f.id is null then return jsonb_build_object('r', 'nao'); end if;
  return jsonb_build_object('r', public.friend_link(u, f.id), 'n', coalesce(nullif(f.name, ''), 'Formiga'));
end $$;

-- pedido de amizade (pelo perfil no ranking): só vira amigo se o outro aceitar
create or replace function public.ask_friend(p_tag text) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); f uuid := (select id from public.players where tag = p_tag);
begin
  if f is null then return 'nao'; end if;
  if f = u then return 'voce'; end if;
  if exists (select 1 from public.friends where a = u and b = f) then return 'ja'; end if;
  if exists (select 1 from public.friend_asks where a = f and b = u) then return public.friend_link(u, f); end if;
  if (select count(*) from public.friend_asks where a = u) >= 20 or (select count(*) from public.friend_asks where b = f) >= 50 then return 'cheio'; end if;
  insert into public.friend_asks (a, b) values (u, f) on conflict do nothing;
  return 'pedido';
end $$;
create or replace function public.answer_friend(p_tag text, p_yes boolean) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); f uuid := (select id from public.players where tag = p_tag);
begin
  if f is null or not exists (select 1 from public.friend_asks where a = f and b = u) then return 'nao'; end if;
  if p_yes then return public.friend_link(u, f); end if;
  delete from public.friend_asks where a = f and b = u; return 'recusado';
end $$;
create or replace function public.drop_friend(p_tag text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); f uuid := (select id from public.players where tag = p_tag);
begin delete from public.friends where (a = u and b = f) or (a = f and b = u); end $$;

-- vidas: manda para até 5 amigos por dia, recebe de até 5 por dia e nunca guarda mais de 5 esperando
create or replace function public.ask_lives() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); begin update public.players set asked_at = now() where id = u; end $$;
create or replace function public.send_life(p_tag text) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); f uuid := (select id from public.players where tag = p_tag); d date := public.day_br();
begin
  if f is null or not exists (select 1 from public.friends where a = u and b = f) then return 'nao'; end if;
  perform 1 from public.players where id in (u, f) order by id for update;
  if exists (select 1 from public.gifts where a = u and b = f and day = d) then return 'ja'; end if;
  if (select count(*) from public.gifts where a = u and day = d) >= 5 then return 'limite'; end if;
  if (select count(*) from public.gifts where b = f and day = d) >= 5 or (select count(*) from public.gifts where b = f and not taken) >= 5 then return 'cheio'; end if;
  insert into public.gifts (a, b, day) values (u, f, d);
  return 'ok';
end $$;
create or replace function public.take_lives(p_n int) returns int language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); k int;
begin
  perform 1 from public.players where id = u for update;
  update public.gifts g set taken = true from (select a, day from public.gifts where b = u and not taken order by at limit greatest(0, least(5, p_n))) x
    where g.b = u and g.a = x.a and g.day = x.day;
  get diagnostics k = row_count;
  if k > 0 then update public.players set asked_at = null where id = u; end if;
  return k;
end $$;

-- convite: conta nova (menos de 7 dias e antes da fase 10) entra ligada a quem convidou
create or replace function public.use_invite(p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); f public.players; k text; novo boolean := false;
begin
  select * into f from public.players where code = upper(btrim(coalesce(p_code, '')));
  if f.id is null then return jsonb_build_object('r', 'nao'); end if;
  k := public.friend_link(u, f.id);
  if k in ('ok', 'ja', 'cheio') then
    update public.players set invited_by = f.id where id = u and invited_by is null and level < 10 and created_at > now() - interval '7 days'
      and f.created_at < created_at and f.invited_by is distinct from u;
    novo := found;
  end if;
  return jsonb_build_object('r', k, 'n', coalesce(nullif(f.name, ''), 'Formiga'), 'novo', novo);
end $$;
create or replace function public.claim_invites() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); r public.players; t int; mine boolean;
begin
  select * into r from public.players where id = u for update;
  t := greatest(r.inv_paid, least(10, (select count(*) from public.players where invited_by = u and level >= 10)));
  mine := r.invited_by is not null and r.level >= 10 and not r.inv_got;
  update public.players set inv_paid = t, inv_got = inv_got or mine where id = u;
  return jsonb_build_object('de', r.inv_paid, 'ate', t, 'meu', mine);
end $$;

-- tudo da tela de amigos em uma chamada (e os avisos da tela inicial)
create or replace function public.social() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); d date := public.day_br(); r public.players;
begin
  perform public.close_months();
  select * into r from public.players where id = u;
  return jsonb_build_object('code', r.code,
    'friends', coalesce((select jsonb_agg(jsonb_build_object('t', q.tag, 'n', coalesce(nullif(q.name, ''), 'Formiga'), 'c', q.color, 'l', q.level, 'd', d - (q.seen_at at time zone 'America/Sao_Paulo')::date,
        'ask', coalesce(q.asked_at > now() - interval '24 hours', false), 'sent', exists (select 1 from public.gifts g where g.a = u and g.b = q.id and g.day = d)) order by q.asked_at > now() - interval '24 hours' desc nulls last, q.seen_at desc)
      from public.friends f join public.players q on q.id = f.b where f.a = u), '[]'::jsonb),
    'reqs', coalesce((select jsonb_agg(jsonb_build_object('t', q.tag, 'n', coalesce(nullif(q.name, ''), 'Formiga'), 'c', q.color, 'l', q.level) order by k.at) from public.friend_asks k join public.players q on q.id = k.a where k.b = u), '[]'::jsonb),
    'gifts', coalesce((select jsonb_agg(coalesce(nullif(q.name, ''), 'Formiga') order by g.at) from public.gifts g join public.players q on q.id = g.a where g.b = u and not g.taken), '[]'::jsonb),
    'sent', (select count(*) from public.gifts where a = u and day = d), 'got', (select count(*) from public.gifts where b = u and day = d),
    'asked', coalesce(r.asked_at > now() - interval '24 hours', false),
    'inv', least(10, (select count(*) from public.players where invited_by = u and level >= 10)), 'wait', (select count(*) from public.players where invited_by = u and level < 10),
    'paid', r.inv_paid, 'mine', r.invited_by is not null and r.level >= 10 and not r.inv_got,
    'prize', exists (select 1 from public.scores where player = u and pos is not null and not claimed),
    'queen', exists (select 1 from public.passes where month = public.month_br() and player = u));
end $$;

-- perfil público (null = o meu): troféus, números e conquistas
create or replace function public.profile(p_tag text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); r public.players; a jsonb; o jsonb;
begin
  select * into r from public.players where case when p_tag is null then id = u else tag = p_tag end;
  if r.id is null then return null; end if;
  a := case when jsonb_typeof(r.save->'ach') = 'array' then r.save->'ach' else '[]'::jsonb end;
  select jsonb_build_object('t', r.tag, 'n', coalesce(nullif(r.name, ''), 'Formiga'), 'c', r.color, 'l', r.level, 'since', to_char(r.created_at at time zone 'America/Sao_Paulo', 'YYYY-MM'),
    'me', r.id = u, 'friend', exists (select 1 from public.friends f where f.a = u and f.b = r.id), 'asked', exists (select 1 from public.friend_asks f where f.a = u and f.b = r.id),
    'queen', exists (select 1 from public.passes where month = public.month_br() and player = r.id),
    'g', count(*) filter (where pos = 1) + count(*) filter (where lpos = 1), 's', count(*) filter (where pos = 2) + count(*) filter (where lpos = 2), 'b', count(*) filter (where pos = 3) + count(*) filter (where lpos = 3),
    'best', min(pos), 'rec', (select count(*) from public.records where player = r.id),
    'streak', case when r.save->>'maxStreak' ~ '^\d$' then least(8, (r.save->>'maxStreak')::int) else 0 end,
    'ch', case when r.save->'st'->>'ch' ~ '^\d{1,5}$' then (r.save->'st'->>'ch')::int else 0 end,
    'ach', least(jsonb_array_length(a), 60),
    'tm', coalesce((select jsonb_agg(v) from jsonb_array_elements_text(case when jsonb_typeof(r.save->'tm') = 'array' then r.save->'tm' else '[]'::jsonb end) x(v) where v ~ '^20\d\d-(1[0-2]|[1-9])$'), '[]'::jsonb),
    'medals', coalesce((select jsonb_agg(v) from (select v from jsonb_array_elements_text(a) with ordinality x(v, i) where v ~ '^[a-z]{1,4}\d{1,4}$' order by i desc limit 5) z), '[]'::jsonb)) into o
  from public.scores where player = r.id;
  return o;
end $$;

-- "Desafiar" no perfil: sorteia um recorde da pessoa numa fase que quem desafia já conhece
create or replace function public.rival(p_tag text, p_max int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.social_me();
  return (select jsonb_build_object('n', c.level, 'ms', c.ms) from public.records c join public.players q on q.id = c.player where q.tag = p_tag and c.level < p_max order by random() limit 1);
end $$;

-- compra de teste do Passe Rainha: só a conta do dono
create or replace function public.test_queen() returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me();
begin
  if not exists (select 1 from public.admins where id = u) then return false; end if;
  insert into public.passes (month, player) values (public.month_br(), u) on conflict do nothing;
  update public.scores set queen = true where month = public.month_br() and player = u;
  return true;
end $$;

-- visitante entrou com Google: leva também pontos, amigos, vidas e convites
create or replace function public.claim_guest(p_code text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); g uuid; o public.players;
begin
  if u is null or length(coalesce(p_code, '')) <> 64 then return; end if;
  select q.id into g from public.players q join auth.users a on a.id = q.id
    where q.claim = p_code and q.claim_at > now() - interval '1 hour' and a.is_anonymous and q.id <> u for update of q;
  if g is null then return; end if;
  perform public.social_me(); perform public.close_months();
  select * into o from public.players where id = g;
  insert into public.records as r (level, player, ms, at) select level, u, ms, at from public.records where player = g
    on conflict (level, player) do update set ms = excluded.ms, at = excluded.at where excluded.ms < r.ms;
  insert into public.plays as a (player, day, secs, videos, wins, losses) select u, day, secs, videos, wins, losses from public.plays where player = g
    on conflict (player, day) do update set secs = least(86400, a.secs + excluded.secs), videos = a.videos + excluded.videos, wins = a.wins + excluded.wins, losses = a.losses + excluded.losses;
  insert into public.passes (month, player) select month, u from public.passes where player = g on conflict do nothing;
  -- fica a maior pontuação do mês (as mesmas fases não contam duas vezes)
  insert into public.scores as s (month, player, pts, queen, at, pos, lpos, claimed) select month, u, pts, queen, at, pos, lpos, claimed from public.scores where player = g
    on conflict (month, player) do update set pts = greatest(s.pts, excluded.pts), queen = s.queen or excluded.queen, pos = least(s.pos, excluded.pos), lpos = least(s.lpos, excluded.lpos), claimed = s.claimed or excluded.claimed;
  insert into public.friends (a, b, at) select u, b, at from public.friends where a = g and b <> u union all select a, u, at from public.friends where b = g and a <> u on conflict do nothing;
  insert into public.gifts (a, b, day, taken, at) select u, b, day, taken, at from public.gifts where a = g and b <> u union all select a, u, day, taken, at from public.gifts where b = g and a <> u on conflict do nothing;
  update public.players set invited_by = u where invited_by = g and id <> u;
  update public.players n set created_at = least(n.created_at, o.created_at), scored_level = greatest(n.scored_level, o.scored_level), scored_at = greatest(n.scored_at, o.scored_at),
    invited_by = case when o.invited_by = u then n.invited_by else coalesce(n.invited_by, o.invited_by) end, inv_got = n.inv_got or o.inv_got, inv_paid = least(10, n.inv_paid + o.inv_paid) where n.id = u;
  perform public.claim_extra(g, u);     -- etapa9.sql
  delete from auth.users where id = g;
end $$;

do $$ declare f text; begin
  foreach f in array array['month_br()','level_pts(int)','social_me()','close_months()','add_points(jsonb)','board(text)','claim_rank()','friend_link(uuid,uuid)','add_friend(text)','ask_friend(text)','answer_friend(text,boolean)',
    'drop_friend(text)','ask_lives()','send_life(text)','take_lives(int)','use_invite(text)','claim_invites()','social()','profile(text)','rival(text,int)','test_queen()','claim_guest(text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['add_points(jsonb)','board(text)','claim_rank()','add_friend(text)','ask_friend(text)','answer_friend(text,boolean)','drop_friend(text)','ask_lives()','send_life(text)','take_lives(int)',
    'use_invite(text)','claim_invites()','social()','profile(text)','rival(text,int)','test_queen()','claim_guest(text)'] loop
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
