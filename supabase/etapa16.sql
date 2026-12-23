-- ============================================================
--  FORMIGUEIRO · etapa 16: CHAT, REGISTROS E PUNIÇÕES
--  Rodar depois da etapa15 (e de novo, se a etapa 8, 9, 14 ou 15 for rodada outra vez). Pode rodar mais de uma vez.
-- ============================================================
create table if not exists public.chat_msgs (      -- team nulo = global
  id bigint generated always as identity primary key, team bigint references public.teams(id) on delete cascade, player uuid not null references public.players(id) on delete cascade,
  txt text not null, at timestamptz not null default now(), hidden timestamptz);
create index if not exists chat_msgs_room on public.chat_msgs (team, id desc);
create index if not exists chat_msgs_player on public.chat_msgs (player, id desc);
create index if not exists chat_msgs_hidden on public.chat_msgs (hidden) where hidden is not null;
-- denúncia de mensagem: 0 xingamento, 1 ameaça ou assédio, 2 conteúdo sexual, 3 golpe ou propaganda. ctx = a conversa em volta, guardada na hora
create table if not exists public.chat_reports (
  id bigint generated always as identity primary key, msg bigint not null, player uuid not null references public.players(id) on delete cascade, target uuid not null references public.players(id) on delete cascade,
  reason int not null, ctx jsonb not null, at timestamptz not null default now(), done boolean not null default false, unique (msg, player));
create table if not exists public.chat_blocks (player uuid not null references public.players(id) on delete cascade, target uuid not null references public.players(id) on delete cascade, primary key (player, target));
create table if not exists public.bans (      -- chat = não escreve; conta = fica fora de tudo que é online
  id bigint generated always as identity primary key, player uuid not null references public.players(id) on delete cascade, kind text not null check (kind in ('chat', 'conta')),
  until timestamptz, reason text not null default '', at timestamptz not null default now(), off boolean not null default false);
create index if not exists bans_player on public.bans (player) where not off;
create table if not exists public.name_log (player uuid not null references public.players(id) on delete cascade, name text not null, at timestamptz not null default now());
create index if not exists name_log_player on public.name_log (player, at desc);
create table if not exists public.day_log (      -- começo e fim de cada dia: fase, ouro e mel
  player uuid not null references public.players(id) on delete cascade, day date not null, lv0 int, lv1 int, c0 bigint, c1 bigint, m0 bigint, m1 bigint, bad int not null default 0, primary key (player, day));      -- bad = mensagens barradas pelo filtro
do $$ declare t text; begin
  foreach t in array array['chat_msgs','chat_reports','chat_blocks','bans','name_log','day_log'] loop
    execute 'alter table public.' || t || ' enable row level security'; execute 'revoke all on public.' || t || ' from public, anon, authenticated';
  end loop;
end $$;

-- ---------- registros automáticos ----------
create or replace function public.jnum(j jsonb, k text) returns bigint language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(j->k) = 'number' then least(9e15, greatest(-9e15, (j->>k)::numeric))::bigint else 0 end
$$;
create or replace function public.player_log() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.name is distinct from old.name and new.name <> '' then insert into public.name_log (player, name) values (new.id, new.name); end if;
  if new.save is distinct from old.save then
    insert into public.day_log as d (player, day, lv0, lv1, c0, c1, m0, m1) values (new.id, public.day_br(), case when old.save is null then new.level else old.level end, new.level,
      public.jnum(coalesce(old.save, new.save), 'coins'), public.jnum(new.save, 'coins'), public.jnum(coalesce(old.save, new.save), 'mel'), public.jnum(new.save, 'mel'))
    on conflict (player, day) do update set lv0 = coalesce(d.lv0, excluded.lv0), c0 = coalesce(d.c0, excluded.c0), m0 = coalesce(d.m0, excluded.m0), lv1 = excluded.lv1, c1 = excluded.c1, m1 = excluded.m1;
  end if;
  return null;
end $$;
drop trigger if exists player_log on public.players; create trigger player_log after update on public.players for each row execute function public.player_log();

-- ---------- conta suspensa fica fora de tudo que usa o servidor ----------
create or replace function public.social_me() returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text;
begin
  if u is null then raise exception 'sem sessao'; end if;
  insert into public.players (id) values (u) on conflict do nothing;
  if exists (select 1 from public.bans where player = u and kind = 'conta' and not off and (until is null or until > now())) then raise exception 'conta suspensa'; end if;
  while exists (select 1 from public.players where id = u and code is null) loop
    select string_agg(substr(abc, 1 + floor(random() * 31)::int, 1), '') into c from generate_series(1, 6);
    begin
      update public.players set code = c, tag = replace(gen_random_uuid()::text, '-', '') where id = u and code is null;
    exception when unique_violation then null; end;
  end loop;
  return u;
end $$;
create or replace function public.my_ban() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('k', kind, 'r', reason, 'u', until) from public.bans where player = auth.uid() and not off and (until is null or until > now()) order by kind = 'conta' desc, until desc nulls first limit 1
$$;

-- ---------- filtro: mensagem com palavrão ou xingamento não é enviada ----------
create or replace function public.chat_bad(t text) returns boolean language plpgsql immutable set search_path = '' as $$
declare p text[] := regexp_split_to_array(t, '\s+'); i int; k int; j text; s text;
begin
  for i in 1..cardinality(p) loop      -- "pau", "rola" e "cv" sozinhas têm uso normal na conversa
    if p[i] !~ '^[0-9.,:%+x-]*$' and lower(p[i]) !~ '^(rola|rolas|cv|pau)[.,!?]*$' and not public.name_ok(regexp_replace(p[i], '\d{5,}', '', 'g')) then return true; end if;
  end loop;
  i := 1;      -- letras soltas: "p o r r a"
  while i <= cardinality(p) loop
    k := i; j := ''; while k <= cardinality(p) and length(p[k]) <= 1 loop j := j || p[k]; k := k + 1; end loop;
    if length(j) >= 3 and not public.name_ok(j) then return true; end if;
    i := greatest(k, i + 1);
  end loop;
  -- >>> PALAVRAS DO CHAT AQUI <<< xingamentos e ameaças que não estão no filtro de nomes
  s := translate(lower(translate(t, 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'AAAAAEEEEIIIIOOOOOUUUUCN')), 'áàâãäéèêëíìîïóòôõöúùûüçñ01345@$', 'aaaaaeeeeiiiiooooouuuucnoieasas');
  s := ' ' || btrim(regexp_replace(s, '[^a-z]+', ' ', 'g')) || ' ';
  return s ~ ' (o+t+a+r+i+[ao]+s?|i+d+i+o+t+a+s?|i+m+b+e+c+i+l|i+m+b+e+c+i+s|b+a+b+a+c+a+s?|e+s+c+r+o+t+[ao]+s?|c+o+r+n+[ao]+s?|d+e+s+g+r+a+c+a+|s+h+i+t+|a+s+s+h+o+l+e+s?|m+i+e+r+d+a+|p+e+n+d+e+j+[ao]+s?|c+a+b+r+o+n+|s+e m+a+t+a+|se mate|vou te matar|vou matar voce|vou te pegar|manda nudes?) ';
end $$;
create or replace function public.rec_ban() returns trigger language plpgsql security definer set search_path = '' as $$
begin if exists (select 1 from public.bans where player = new.player and kind = 'conta' and not off and (until is null or until > now())) then return null; end if; return new; end $$;
drop trigger if exists rec_ban on public.records; create trigger rec_ban before insert on public.records for each row execute function public.rec_ban();

-- ---------- chat ----------
create or replace function public.chat_send(p_team boolean, p_text text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); t text := left(btrim(regexp_replace(regexp_replace(coalesce(p_text, ''), '[\u0001-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]', ' ', 'g'), '\s+', ' ', 'g')), 160); g bigint; b public.bans; n bigint; ruim text;
begin
  if t = '' then return jsonb_build_object('r', 'curto'); end if;
  perform 1 from public.players where id = u for update;
  if (select level from public.players where id = u) < 10 then return jsonb_build_object('r', 'fase'); end if;
  if p_team then select team into g from public.team_members where player = u; if g is null then return jsonb_build_object('r', 'equipe'); end if; end if;
  select * into b from public.bans where player = u and kind = 'chat' and not off and (until is null or until > now()) order by until desc nulls first limit 1;
  if b.id is not null then return jsonb_build_object('r', 'mudo', 'u', b.until); end if;
  -- link, e-mail e telefone não passam
  if t ~* '(https?:|www\.|\S\.(com|br|net|org|gg|io|me|ly|xyz|tk|link|site|app)(\W|$)|\S+@\S+\.\S)' or regexp_replace(t, '\d{1,3}(\.\d{3})+', '', 'g') ~ '(\d[\s().+-]*){8,}' then ruim := 'link'; elsif public.chat_bad(t) then ruim := 'feio'; end if;
  if ruim is not null then insert into public.day_log as d (player, day, bad) values (u, public.day_br(), 1) on conflict (player, day) do update set bad = d.bad + 1; return jsonb_build_object('r', ruim); end if;
  if exists (select 1 from public.chat_msgs where player = u and at > now() - interval '3 seconds') or (select count(*) from public.chat_msgs where player = u and at > now() - interval '5 minutes') >= 25 then return jsonb_build_object('r', 'rapido'); end if;
  if exists (select 1 from public.chat_msgs where player = u and at > now() - interval '2 minutes' and lower(txt) = lower(t)) then return jsonb_build_object('r', 'repete'); end if;
  insert into public.chat_msgs (team, player, txt) values (g, u, t) returning id into n;
  -- guarda 60 dias de conversa (as denunciadas ficam guardadas na denúncia)
  if n % 200 = 0 then delete from public.chat_msgs where at < now() - interval '60 days'; delete from public.day_log where day < public.day_br() - 90; end if;
  return jsonb_build_object('r', 'ok', 'id', n);
end $$;
create or replace function public.chat_get(p_team boolean, p_after bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); g bigint;
begin
  if p_team then select team into g from public.team_members where player = u; if g is null then return jsonb_build_object('no', true); end if; end if;
  return jsonb_build_object('team', (select name from public.teams where id = g),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 't', q.tag, 'n', coalesce(nullif(q.name, ''), 'Formiga'), 'c', q.color, 'x', x.txt, 's', extract(epoch from now() - x.at)::int, 'me', x.player = u) order by x.id), '[]')
      from (select * from public.chat_msgs m where m.team is not distinct from g and m.id > coalesce(p_after, 0) and m.hidden is null and m.at > now() - interval '7 days'
        and not exists (select 1 from public.chat_blocks b where b.player = u and b.target = m.player) order by m.id desc limit 60) x join public.players q on q.id = x.player),
    'gone', (select coalesce(jsonb_agg(id), '[]') from public.chat_msgs where hidden > now() - interval '3 minutes' and team is not distinct from g));
end $$;
create or replace function public.chat_del(p_id bigint) returns boolean language plpgsql security definer set search_path = '' as $$
begin update public.chat_msgs set hidden = now() where id = p_id and player = public.social_me() and hidden is null; return found; end $$;
create or replace function public.chat_block(p_tag text, p_on boolean) returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); f uuid := (select id from public.players where tag = p_tag);
begin
  if f is null or f = u then return false; end if;
  if p_on then
    if (select count(*) from public.chat_blocks where player = u) >= 500 then return false; end if;
    insert into public.chat_blocks values (u, f) on conflict do nothing;
  else delete from public.chat_blocks where player = u and target = f; end if;
  return true;
end $$;
create or replace function public.chat_blocked() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me();
begin return (select coalesce(jsonb_agg(jsonb_build_object('t', q.tag, 'n', coalesce(nullif(q.name, ''), 'Formiga'), 'c', q.color) order by q.name), '[]') from public.chat_blocks b join public.players q on q.id = b.target where b.player = u); end $$;
create or replace function public.chat_report(p_id bigint, p_reason int) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); m public.chat_msgs; k int;
begin
  select * into m from public.chat_msgs where id = p_id for update;
  if m.id is null or m.player = u or p_reason is null or p_reason not between 0 and 3 or (m.team is not null and not exists (select 1 from public.team_members where player = u and team = m.team)) then return 'nao'; end if;
  if (select count(*) from public.chat_reports where player = u and at > now() - interval '1 day') >= 20 then return 'limite'; end if;
  insert into public.chat_reports (msg, player, target, reason, ctx) values (m.id, u, m.player, p_reason,
    (select jsonb_agg(jsonb_build_object('id', z.id, 'n', coalesce(nullif(q.name, ''), 'Formiga'), 'x', z.txt, 'at', z.at, 'a', z.player = m.player, 'd', z.player = u) order by z.id) from (
      (select * from public.chat_msgs where team is not distinct from m.team and id <= m.id order by id desc limit 15) union all (select * from public.chat_msgs where team is not distinct from m.team and id > m.id order by id limit 5)) z join public.players q on q.id = z.player))
    on conflict do nothing;
  get diagnostics k = row_count; if k = 0 then return 'ja'; end if;
  -- 3 pessoas denunciaram: some do chat na hora, até o dono olhar
  if (select count(*) from public.chat_reports where msg = m.id) >= 3 then update public.chat_msgs set hidden = now() where id = m.id and hidden is null; end if;
  return 'ok';
end $$;

-- ---------- dono ----------
create or replace function public.admin_chat() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.dono();
  return jsonb_build_object(
    'reps', (select coalesce(jsonb_agg(to_jsonb(z) order by z.n desc, z.at desc), '[]') from (
      select r.msg, r.target, count(*) n, max(r.at) at, array_agg(r.reason) rs, (array_agg(r.ctx order by jsonb_array_length(r.ctx) desc, r.id desc))[1] ctx, (select coalesce(nullif(name, ''), 'Formiga') from public.players where id = r.target) name,
        (select hidden is not null from public.chat_msgs where id = r.msg) hid, (select count(*) from public.bans b where b.player = r.target) antes
      from public.chat_reports r where not r.done group by r.msg, r.target order by count(*) desc, max(r.at) desc limit 50) z),
    'live', (select coalesce(jsonb_agg(to_jsonb(z) order by z.id desc), '[]') from (select m.id, m.player, m.txt x, m.at, m.hidden is not null hid, t.name team, coalesce(nullif(p.name, ''), 'Formiga') n
      from public.chat_msgs m join public.players p on p.id = m.player left join public.teams t on t.id = m.team order by m.id desc limit 100) z),
    'bans', (select coalesce(jsonb_agg(to_jsonb(z) order by z.at desc), '[]') from (select b.id, b.player, b.kind, b.until, b.reason, b.at, coalesce(nullif(p.name, ''), 'Formiga') n from public.bans b join public.players p on p.id = b.player
      where not b.off and (b.until is null or b.until > now()) order by b.at desc limit 100) z));
end $$;
create or replace function public.admin_find(p_name text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.dono(); if length(btrim(coalesce(p_name, ''))) < 2 then return '[]'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(z)), '[]') from (select p.id, p.name, p.level l, p.seen_at from public.players p
    where strpos(lower(p.name), lower(btrim(p_name))) > 0 or upper(p.code) = upper(btrim(p_name)) or p.id in (select player from public.name_log where lower(name) = lower(btrim(p_name))) order by p.seen_at desc limit 20) z);
end $$;
-- ficha: tudo o que o servidor sabe para julgar uma denúncia
create or replace function public.admin_player(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare q public.players; s text[] := '{}'; r record;
begin
  perform public.dono(); select * into q from public.players where id = p_id; if q.id is null then return null; end if;
  for r in select * from public.plays where player = p_id and wins >= 5 and secs < wins * 15 and day > public.day_br() - 30 order by day desc limit 5 loop
    s := s || format('%s: venceu %s fases em só %s min', to_char(r.day, 'DD/MM'), r.wins, round(r.secs / 60.0, 1)); end loop;
  for r in select d.*, coalesce(p.wins, 0) w from public.day_log d left join public.plays p on p.player = d.player and p.day = d.day where d.player = p_id and d.lv1 - d.lv0 > coalesce(p.wins, 0) + 5 order by d.day desc limit 5 loop
    s := s || format('%s: pulou da fase %s para a %s com só %s vitórias', to_char(r.day, 'DD/MM'), r.lv0, r.lv1, r.w); end loop;
  for r in select * from public.day_log where player = p_id and (c1 - c0 > 50000 or m1 - m0 > 3000) order by day desc limit 5 loop
    s := s || format('%s: ganhou %s de ouro e %s de mel num dia', to_char(r.day, 'DD/MM'), greatest(0, r.c1 - r.c0), greatest(0, r.m1 - r.m0)); end loop;
  select count(*) n into r from public.records x join public.level_min m on m.level = x.level where x.player = p_id and x.ms < m.ms * 1.1;
  if r.n >= 5 then s := s || format('%s fases com tempo quase impossível', r.n); end if;
  return jsonb_build_object('id', q.id, 'n', coalesce(nullif(q.name, ''), 'Formiga'), 'l', q.level, 'code', q.code, 'since', q.created_at, 'seen', q.seen_at,
    'conta', not coalesce((select is_anonymous from auth.users where id = p_id), true), 'coins', public.jnum(q.save, 'coins'), 'mel', public.jnum(q.save, 'mel'), 'sus', to_jsonb(s),
    'team', (select t.name from public.team_members m join public.teams t on t.id = m.team where m.player = p_id),
    'names', (select coalesce(jsonb_agg(jsonb_build_object('n', name, 'at', at) order by at desc), '[]') from (select * from public.name_log where player = p_id order by at desc limit 15) z),
    'days', (select coalesce(jsonb_agg(to_jsonb(z) order by z.day desc), '[]') from (select p.day, p.secs, p.wins, p.losses, p.videos, d.lv0, d.lv1, d.c1 - d.c0 dc, d.m1 - d.m0 dm from public.plays p left join public.day_log d on d.player = p.player and d.day = p.day where p.player = p_id order by p.day desc limit 14) z),
    'recs', (select count(*) from public.records where player = p_id),
    'x1', (select jsonb_build_object('g', coalesce(sum(games), 0), 'w', coalesce(sum(wins), 0)) from public.x1_month where player = p_id),
    'rep', (select count(*) from public.chat_reports where target = p_id), 'repn', (select count(*) from public.name_reports where target = p_id),
    'bad', (select coalesce(sum(bad), 0) from public.day_log where player = p_id), 'fez', (select count(*) from public.chat_reports where player = p_id) + (select count(*) from public.name_reports where player = p_id),
    'chat', (select coalesce(jsonb_agg(to_jsonb(z) order by z.id desc), '[]') from (select id, txt x, at, hidden is not null hid, team is not null t from public.chat_msgs where player = p_id order by id desc limit 60) z),
    'bans', (select coalesce(jsonb_agg(to_jsonb(z) order by z.at desc), '[]') from (select id, kind, until, reason, at, off or coalesce(until < now(), false) fim from public.bans where player = p_id order by at desc limit 20) z));
end $$;
-- p_days 0 = para sempre
create or replace function public.admin_punish(p_id uuid, p_kind text, p_days int, p_reason text) returns text language plpgsql security definer set search_path = '' as $$
declare e timestamptz := case when p_days > 0 then now() + make_interval(days => least(p_days, 3650)) end; m text := left(btrim(coalesce(p_reason, '')), 200);
begin
  perform public.dono();
  if p_kind is null or p_kind not in ('chat', 'conta') or p_days is null or p_days < 0 or not exists (select 1 from public.players where id = p_id) then return 'nao'; end if;
  if m = '' then return 'motivo'; end if; if exists (select 1 from public.admins where id = p_id) then return 'dono'; end if;
  update public.bans set off = true where player = p_id and kind = p_kind and not off;
  insert into public.bans (player, kind, until, reason) values (p_id, p_kind, e, m);
  if p_kind = 'conta' then      -- sai da equipe e dos rankings
    perform public.team_out(p_id); delete from public.scores where player = p_id and month = public.month_br() and not claimed; delete from public.records where player = p_id;
    delete from public.x1_month where player = p_id and month = public.month_br(); delete from public.x1_queue where player = p_id;
    update public.chat_msgs set hidden = now() where player = p_id and hidden is null and at > now() - interval '7 days';
  else
    insert into public.mails (player, title, body) values (p_id, 'Você foi silenciado no chat', 'Motivo: ' || m || E'\n' || case when e is null then 'Você não pode mais escrever no chat.' else 'Você volta a escrever em ' || to_char(e at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') || '.' end || E'\nSe foi engano, fale com a gente em Ajustes, Ajuda.');
  end if;
  update public.chat_reports set done = true where target = p_id; if p_kind = 'conta' then update public.name_reports set done = true where target = p_id; end if;
  return 'ok';
end $$;
create or replace function public.admin_unban(p_id bigint) returns boolean language plpgsql security definer set search_path = '' as $$
begin perform public.dono(); update public.bans set off = true where id = p_id and not off; return found; end $$;
-- p_do: apaga (some do chat e fecha a denúncia), mostra (volta), arquiva (só fecha a denúncia e volta, se tinha sumido sozinha)
create or replace function public.admin_msg(p_id bigint, p_do text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform public.dono(); if p_do is null or p_do not in ('apaga', 'mostra', 'arquiva') then return false; end if;
  update public.chat_msgs set hidden = case when p_do = 'apaga' then now() end where id = p_id; update public.chat_reports set done = true where msg = p_id; return true;
end $$;

-- visitante que entra numa conta (igual à etapa15, mais o que está aqui)
create or replace function public.claim_extra(g uuid, u uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.race_members m set player = u where player = g and not exists (select 1 from public.race_members o where o.player = u and (o.day = m.day or o.race = m.race));
  insert into public.daily as d (day, player, pct, won, ms, at) select day, u, pct, won, ms, at from public.daily where player = g
    on conflict (day, player) do update set pct = greatest(d.pct, excluded.pct), won = d.won or excluded.won, ms = least(d.ms, excluded.ms);
  insert into public.colony_wins as c (week, player, wins, got) select week, u, wins, got from public.colony_wins where player = g
    on conflict (week, player) do update set wins = greatest(c.wins, excluded.wins), got = greatest(c.got, excluded.got);
  -- equipe: o visitante leva a ajuda e os baús; a equipe dele só vai junto se a conta não tiver uma
  insert into public.team_help as e (week, team, player, wins, n, ok) select week, team, u, wins, n, ok from public.team_help where player = g
    on conflict (week, team, player) do update set wins = e.wins + excluded.wins, n = e.n + excluded.n, ok = e.ok or excluded.ok;
  insert into public.team_got as e (week, player, got) select week, u, got from public.team_got where player = g on conflict (week, player) do update set got = greatest(e.got, excluded.got);
  if exists (select 1 from public.team_members where player = u) then perform public.team_out(g);
  else
    update public.teams set owner = u where owner = g; update public.team_msgs set player = u where player = g;
    update public.team_members set player = u where player = g;
  end if;
  -- ajuda, correio e cupons do visitante: o que ele já pegou não vale de novo na conta
  update public.help_msgs set player = u where player = g; update public.mails set player = u where player = g;
  insert into public.mail_reads as e (mail, player, got) select mail, u, got from public.mail_reads where player = g on conflict (mail, player) do update set got = e.got or excluded.got;
  insert into public.coupon_uses (code, player, at) select code, u, at from public.coupon_uses where player = g on conflict do nothing;
  -- conversa, bloqueios, registros e punições seguem a pessoa
  update public.chat_msgs set player = u where player = g; update public.chat_reports set target = u where target = g; update public.bans set player = u where player = g; update public.name_log set player = u where player = g;
  insert into public.chat_blocks (player, target) select u, target from public.chat_blocks where player = g and target <> u on conflict do nothing;
end $$;

do $$ declare f text; begin
  foreach f in array array['jnum(jsonb,text)','player_log()','chat_bad(text)','rec_ban()','claim_extra(uuid,uuid)','social_me()'] loop execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; end loop;
  foreach f in array array['my_ban()','chat_send(boolean,text)','chat_get(boolean,bigint)','chat_del(bigint)','chat_block(text,boolean)','chat_blocked()','chat_report(bigint,int)','admin_chat()','admin_find(text)','admin_player(uuid)','admin_punish(uuid,text,int,text)','admin_unban(bigint)','admin_msg(bigint,text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
