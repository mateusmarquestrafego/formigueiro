-- ============================================================
--  FORMIGUEIRO · etapa 15: AJUDA, DENÚNCIAS, CORREIO, NOTÍCIAS E CUPONS
--  Rodar depois da etapa14 (e de novo, se a etapa 8, 9 ou 14 for rodada outra vez). Pode rodar mais de uma vez.
-- ============================================================

-- mensagens para o dono: 0 bug, 1 algo errado, 2 ideia, 3 preciso de ajuda
create table if not exists public.help_msgs (
  id bigint generated always as identity primary key, player uuid not null references public.players(id) on delete cascade,
  kind int not null, txt text not null, info jsonb not null default '{}', at timestamptz not null default now(), reply text, done boolean not null default false);
create index if not exists help_msgs_player on public.help_msgs (player, at desc);
-- correio: carta de uma pessoa ou (player nulo) de todo mundo que já jogava no dia do envio. gift no formato da loja: 'moedas 300 + ima 1'
create table if not exists public.mails (
  id bigint generated always as identity primary key, player uuid references public.players(id) on delete cascade,
  title text not null, body text not null, quote text, gift text, at timestamptz not null default now(), off boolean not null default false);
create index if not exists mails_player on public.mails (player, at desc);
create table if not exists public.mail_reads (mail bigint not null references public.mails(id) on delete cascade, player uuid not null references public.players(id) on delete cascade, got boolean not null default false, primary key (mail, player));
create table if not exists public.news (id bigint generated always as identity primary key, title text not null, body text not null, at timestamptz not null default now(), until timestamptz);
create table if not exists public.coupons (code text primary key, gift text not null, at timestamptz not null default now(), until timestamptz, max_uses int, uses int not null default 0, off boolean not null default false);
create table if not exists public.coupon_uses (code text not null references public.coupons(code) on delete cascade, player uuid not null references public.players(id) on delete cascade, at timestamptz not null default now(), primary key (code, player));
create table if not exists public.coupon_tries (player uuid not null references public.players(id) on delete cascade, day date not null, n int not null default 1, primary key (player, day));
-- denúncias: 0 nome ofensivo, 1 trapaça, 2 se passa por outra pessoa. Cada pessoa denuncia o mesmo nome uma vez
create table if not exists public.name_reports (
  id bigint generated always as identity primary key, player uuid not null references public.players(id) on delete cascade,
  target uuid references public.players(id) on delete cascade, team bigint references public.teams(id) on delete cascade,
  reason int not null, name text not null, at timestamptz not null default now(), done boolean not null default false);
create unique index if not exists name_reports_p on public.name_reports (player, target, name) where target is not null;
create unique index if not exists name_reports_t on public.name_reports (player, team, name) where team is not null;
create table if not exists public.blocked_names (name text primary key, at timestamptz not null default now());
do $$ declare t text; begin
  foreach t in array array['help_msgs','name_reports','blocked_names','mails','mail_reads','news','coupons','coupon_uses','coupon_tries'] loop
    execute 'alter table public.' || t || ' enable row level security'; execute 'revoke all on public.' || t || ' from public, anon, authenticated';
  end loop;
end $$;

-- nome que o dono proibiu nunca mais entra, nem de jogador nem de equipe
create or replace function public.name_block() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.blocked_names where name = lower(btrim(new.name))) then
    new.name := case tg_table_name when 'teams' then 'Equipe ' || new.id else 'Formiga' end;
  end if;
  return new;
end $$;
drop trigger if exists name_block on public.players; create trigger name_block before insert or update of name on public.players for each row execute function public.name_block();
drop trigger if exists name_block on public.teams; create trigger name_block before insert or update of name on public.teams for each row execute function public.name_block();

-- ---------- jogador ----------
create or replace function public.help_send(p_kind int, p_text text, p_info jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); t text := left(btrim(regexp_replace(coalesce(p_text, ''), '[\u0001-\u0009\u000b-\u001f]', '', 'g')), 600);
begin
  if p_kind is null or p_kind not between 0 and 3 then return 'nao'; end if;
  if length(t) < 5 then return 'curto'; end if;
  perform 1 from public.players where id = u for update;
  if (select count(*) from public.help_msgs where player = u and at > now() - interval '1 day') >= 8 then return 'limite'; end if;
  insert into public.help_msgs (player, kind, txt, info) values (u, p_kind, t,
    jsonb_build_object('v', left(coalesce(p_info->>'v', ''), 12), 'l', left(coalesce(p_info->>'l', ''), 6), 'd', left(coalesce(p_info->>'d', ''), 160), 't', left(coalesce(p_info->>'t', ''), 20)));
  return 'ok';
end $$;
-- tudo o que chega para a pessoa: cartas dos últimos 60 dias e notícias que estão valendo
create or replace function public.mail_for(u uuid) returns setof public.mails language sql stable security definer set search_path = '' as $$
  select m.* from public.mails m join public.players p on p.id = u where not m.off and m.at > now() - interval '60 days' and (m.player = u or (m.player is null and p.created_at <= m.at))
$$;
create or replace function public.inbox() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me();
begin
  return jsonb_build_object(
    'mails', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 't', x.title, 'x', x.body, 'q', x.quote, 'g', x.gift, 's', extract(epoch from now() - x.at)::int, 'read', x.read, 'got', x.got, 'sup', x.quote is not null) order by x.at desc, x.id desc), '[]')
      from (select m.*, r.mail is not null as read, coalesce(r.got, false) as got from public.mail_for(u) m left join public.mail_reads r on r.mail = m.id and r.player = u order by m.at desc, m.id desc limit 40) x),
    'news', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 't', n.title, 'x', n.body, 's', extract(epoch from now() - n.at)::int) order by n.at desc, n.id desc), '[]')
      from (select * from public.news where until is null or until > now() order by at desc, id desc limit 12) n));
end $$;
-- abre a carta; com p_get, entrega o presente (uma vez só)
create or replace function public.mail_open(p_id bigint, p_get boolean) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); g text; k int;
begin
  select coalesce(gift, '') into g from public.mail_for(u) where id = p_id; if g is null then return null; end if;
  insert into public.mail_reads (mail, player) values (p_id, u) on conflict do nothing;
  if not coalesce(p_get, false) or g = '' then return ''; end if;
  update public.mail_reads set got = true where mail = p_id and player = u and not got; get diagnostics k = row_count;
  return case when k = 1 then g else '' end;
end $$;
create or replace function public.coupon_use(p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); c public.coupons; k int; d date := public.day_br();
begin
  perform 1 from public.players where id = u for update;
  if coalesce((select n from public.coupon_tries where player = u and day = d), 0) >= 12 then return jsonb_build_object('r', 'limite'); end if;
  select * into c from public.coupons where code = upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')) for update;
  if c.code is null or c.off then
    insert into public.coupon_tries as t (player, day) values (u, d) on conflict (player, day) do update set n = t.n + 1;      -- evita adivinhar código
    return jsonb_build_object('r', 'nao');
  end if;
  if exists (select 1 from public.coupon_uses where code = c.code and player = u) then return jsonb_build_object('r', 'ja'); end if;
  if c.until < now() or c.uses >= c.max_uses then return jsonb_build_object('r', 'fim'); end if;
  insert into public.coupon_uses (code, player) values (c.code, u); update public.coupons set uses = uses + 1 where code = c.code;
  return jsonb_build_object('r', 'ok', 'g', c.gift);
end $$;
create or replace function public.report_name(p_tag text, p_team text, p_reason int) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); f uuid; t bigint; n text; k int;
begin
  if p_reason is null or p_reason not between 0 and 2 then return 'nao'; end if;
  if p_team is not null then select id, name into t, n from public.teams where code = upper(p_team); else select id, coalesce(nullif(name, ''), 'Formiga') into f, n from public.players where tag = p_tag and id <> u; end if;
  if t is null and f is null then return 'nao'; end if;
  perform 1 from public.players where id = u for update;
  if (select count(*) from public.name_reports where player = u and at > now() - interval '1 day') >= 15 then return 'limite'; end if;
  insert into public.name_reports (player, target, team, reason, name) values (u, f, t, p_reason, n) on conflict do nothing;
  get diagnostics k = row_count; return case when k = 0 then 'ja' else 'ok' end;
end $$;

-- ---------- dono (só quem está em admins) ----------
create or replace function public.dono() returns void language plpgsql stable security definer set search_path = '' as $$
begin if auth.uid() is null or not exists (select 1 from public.admins where id = auth.uid()) then raise exception 'sem acesso'; end if; end $$;
create or replace function public.gift_ok(t text) returns boolean language sql immutable set search_path = '' as $$
  select t ~ '^(moedas [1-9]\d{0,4}|mel [1-9]\d{0,3}|vidas [1-9]\d?|(gancho|ima|vaga|embaralhar) [1-9]\d?)( \+ (moedas [1-9]\d{0,4}|mel [1-9]\d{0,3}|vidas [1-9]\d?|(gancho|ima|vaga|embaralhar) [1-9]\d?))*$'
$$;
create or replace function public.admin_help() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.dono();
  return jsonb_build_object(
    'open', (select count(*) from public.help_msgs where not done),
    'msgs', (select coalesce(jsonb_agg(to_jsonb(z) order by z.done, z.at desc), '[]') from (select h.id, h.kind, h.txt, h.info, h.at, h.reply, h.done, coalesce(nullif(p.name, ''), 'Formiga') n, p.level l from public.help_msgs h join public.players p on p.id = h.player order by h.done, h.at desc limit 100) z),
    'reps', (select coalesce(jsonb_agg(to_jsonb(z) order by z.n desc, z.at desc), '[]') from (
      select case when r.team is null then 'p' else 't' end tp, coalesce(r.target::text, r.team::text) id, r.name, count(*) n, max(r.at) at, count(*) filter (where r.reason = 0) r0, count(*) filter (where r.reason = 1) r1, count(*) filter (where r.reason = 2) r2
      from public.name_reports r where not r.done group by r.target, r.team, r.name order by count(*) desc, max(r.at) desc limit 60) z),
    'news', (select coalesce(jsonb_agg(to_jsonb(z) order by z.at desc, z.id desc), '[]') from (select *, until is not null and until < now() as fim from public.news order by at desc, id desc limit 30) z),
    'mails', (select coalesce(jsonb_agg(to_jsonb(z) order by z.at desc), '[]') from (select m.id, m.title, m.body, m.gift, m.at, m.off, (select count(*) from public.mail_reads r where r.mail = m.id) lidas from public.mails m where m.player is null order by m.at desc limit 30) z),
    'coupons', (select coalesce(jsonb_agg(to_jsonb(z) order by z.at desc), '[]') from (select *, until is not null and until < now() as fim from public.coupons order by at desc limit 60) z));
end $$;
-- resposta do suporte: vai para o correio da pessoa
create or replace function public.admin_reply(p_id bigint, p_text text, p_gift text, p_done boolean) returns text language plpgsql security definer set search_path = '' as $$
declare t text := left(btrim(coalesce(p_text, '')), 1000); g text := nullif(btrim(coalesce(p_gift, '')), ''); h public.help_msgs;
begin
  perform public.dono(); select * into h from public.help_msgs where id = p_id for update; if h.id is null then return 'nao'; end if;
  if g is not null and not public.gift_ok(g) then return 'presente'; end if; if t = '' and g is not null then return 'texto'; end if;
  if t <> '' then insert into public.mails (player, title, body, quote, gift) values (h.player, 'Resposta do suporte', t, left(h.txt, 200), g); end if;
  update public.help_msgs set done = coalesce(p_done, done), reply = case when t <> '' then t else reply end where id = p_id;
  return 'ok';
end $$;
create or replace function public.admin_name(p_type text, p_id text, p_name text, p_ban boolean) returns boolean language plpgsql security definer set search_path = '' as $$
declare w text := lower(btrim(coalesce(p_name, '')));
begin
  perform public.dono();
  if p_ban and w <> '' and w <> 'formiga' and w !~ '^equipe \d+$' then      -- troca o nome e proíbe para sempre
    insert into public.blocked_names (name) values (w) on conflict do nothing;
    insert into public.mails (player, title, body)
      select id, 'Seu nome foi trocado', 'O nome "' || name || '" não segue as regras do jogo. Escolha outro no seu perfil.' from public.players where lower(btrim(name)) = w
      union all select owner, 'O nome da equipe foi trocado', 'O nome "' || name || '" não segue as regras do jogo.' from public.teams where lower(btrim(name)) = w;
    update public.players set name = name where lower(btrim(name)) = w; update public.teams set name = name where lower(btrim(name)) = w;
    update public.name_reports set done = true where lower(btrim(name)) = w;
  end if;
  update public.name_reports set done = true where name = p_name and case when p_type = 't' then team::text = p_id else target::text = p_id end;
  return true;
end $$;
create or replace function public.admin_news(p_title text, p_text text, p_days int) returns text language plpgsql security definer set search_path = '' as $$
declare t text := left(btrim(coalesce(p_title, '')), 60); x text := left(btrim(coalesce(p_text, '')), 1000);
begin
  perform public.dono(); if t = '' or x = '' then return 'texto'; end if;
  insert into public.news (title, body, until) values (t, x, case when p_days between 1 and 365 then now() + make_interval(days => p_days) end); return 'ok';
end $$;
create or replace function public.admin_mail(p_title text, p_text text, p_gift text) returns text language plpgsql security definer set search_path = '' as $$
declare t text := left(btrim(coalesce(p_title, '')), 60); x text := left(btrim(coalesce(p_text, '')), 1000); g text := nullif(btrim(coalesce(p_gift, '')), '');
begin
  perform public.dono(); if t = '' or x = '' then return 'texto'; end if; if g is not null and not public.gift_ok(g) then return 'presente'; end if;
  insert into public.mails (title, body, gift) values (t, x, g); return 'ok';
end $$;
create or replace function public.admin_coupon(p_code text, p_gift text, p_days int, p_max int) returns text language plpgsql security definer set search_path = '' as $$
declare c text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')); k int;
begin
  perform public.dono(); if c !~ '^[A-Z0-9]{4,16}$' then return 'codigo'; end if; if not coalesce(public.gift_ok(p_gift), false) then return 'presente'; end if;
  insert into public.coupons (code, gift, until, max_uses) values (c, p_gift, case when p_days between 1 and 365 then now() + make_interval(days => p_days) end, case when p_max > 0 then p_max end) on conflict do nothing;
  get diagnostics k = row_count; return case when k = 0 then 'usado' else 'ok' end;
end $$;
-- tira do ar: n notícia, m carta para todos, c cupom (volta a ligar se já estava desligado)
create or replace function public.admin_off(p_what text, p_id text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform public.dono();
  if p_what = 'n' then update public.news set until = now() where id = p_id::bigint; elsif p_what = 'm' then update public.mails set off = not off where id = p_id::bigint and player is null; elsif p_what = 'c' then update public.coupons set off = not off where code = p_id; end if;
  return found;
end $$;

-- visitante que entra numa conta (igual à etapa14, mais as mensagens de ajuda)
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
end $$;

do $$ declare f text; begin
  foreach f in array array['name_block()','mail_for(uuid)','dono()','gift_ok(text)','claim_extra(uuid,uuid)','help_send(int,text,jsonb)','report_name(text,text,int)','inbox()','mail_open(bigint,boolean)','coupon_use(text)','admin_help()','admin_reply(bigint,text,text,boolean)','admin_name(text,text,text,boolean)','admin_news(text,text,int)','admin_mail(text,text,text)','admin_coupon(text,text,int,int)','admin_off(text,text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['help_send(int,text,jsonb)','report_name(text,text,int)','inbox()','mail_open(bigint,boolean)','coupon_use(text)','admin_help()','admin_reply(bigint,text,text,boolean)','admin_name(text,text,text,boolean)','admin_news(text,text,int)','admin_mail(text,text,text)','admin_coupon(text,text,int,int)','admin_off(text,text)'] loop
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
