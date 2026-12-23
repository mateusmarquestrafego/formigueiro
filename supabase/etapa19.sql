-- ============================================================
--  ETAPA 19: AVISOS NO CELULAR (fila de envio e quem recebe)
--  Rodar depois da etapa 18 (e de novo se rodar banco.sql). Depois dela vem a etapa19-agenda.sql, só no servidor de verdade
-- ============================================================
alter table public.players add column if not exists push_off text[] not null default '{}';      -- tipos que a pessoa desligou
create table if not exists public.push_subs (      -- cada celular que aceitou receber
  endpoint text primary key, player uuid not null references public.players(id) on delete cascade, p256dh text not null, auth text not null, at timestamptz not null default now());
create index if not exists push_subs_player on public.push_subs (player);
create table if not exists public.push_queue (
  id bigint generated always as identity primary key, player uuid not null references public.players(id) on delete cascade,
  kind text not null, ref text not null default '', title text not null, body text not null, go text not null default '', due timestamptz not null default now(), sent boolean not null default false,
  unique (player, kind, ref));
create index if not exists push_queue_due on public.push_queue (due) where not sent;
-- chaves de envio: criadas pelo próprio servidor, ninguém vê nem copia. Só a pública sai daqui
create table if not exists public.push_cfg (one boolean primary key default true check (one), pub text, priv text, secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
insert into public.push_cfg (one) values (true) on conflict do nothing;
do $$ declare t text; begin
  foreach t in array array['push_subs','push_queue','push_cfg'] loop
    execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- põe um aviso na fila, só para quem tem celular ligado e não desligou esse tipo
create or replace function public.push_add(u uuid, k text, r text, t text, b text, g text, d timestamptz) returns void language sql security definer set search_path = '' as $$
  insert into public.push_queue as q (player, kind, ref, title, body, go, due)
  select p.id, k, r, left(t, 80), left(b, 160), g, d from public.players p where p.id = u and not (k = any (p.push_off)) and exists (select 1 from public.push_subs s where s.player = u)
  on conflict (player, kind, ref) do update set title = excluded.title, body = excluded.body, go = excluded.go, due = excluded.due, sent = false
$$;

-- ---------- o jogo chama ----------
create or replace function public.push_info() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me();
begin return jsonb_build_object('key', (select pub from public.push_cfg), 'off', (select to_jsonb(push_off) from public.players where id = u)); end $$;

create or replace function public.push_on(p_end text, p_key text, p_auth text) returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me();
begin
  -- só os serviços de aviso conhecidos: Google, Apple, Mozilla e Microsoft
  if p_end is null or length(p_end) > 1000 or p_end !~ '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/[^[:space:]]+$'
    or coalesce(p_key, '') !~ '^[A-Za-z0-9_=-]{80,100}$' or coalesce(p_auth, '') !~ '^[A-Za-z0-9_=-]{16,40}$' then return false; end if;
  insert into public.push_subs (endpoint, player, p256dh, auth) values (p_end, u, p_key, p_auth)
    on conflict (endpoint) do update set player = u, p256dh = excluded.p256dh, auth = excluded.auth, at = now();
  delete from public.push_subs where player = u and endpoint not in (select endpoint from public.push_subs where player = u order by at desc limit 5);
  return true;
end $$;
create or replace function public.push_stop(p_end text) returns void language plpgsql security definer set search_path = '' as $$
begin delete from public.push_subs where endpoint = p_end and player = public.social_me(); end $$;

create or replace function public.push_set(p_off text[]) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); o text[];
begin
  select coalesce(array_agg(distinct k), '{}') into o from unnest(p_off) k where k in ('vidas','formigas','passou','amigos','equipe','premio','news');
  update public.players set push_off = o where id = u;
  delete from public.push_queue where player = u and not sent and kind = any (o);
end $$;

-- avisos com hora marcada. O jogo diz em quantos segundos as vidas enchem e as formigas terminam; cada chamada troca a anterior
create or replace function public.push_plan(p_vidas int, p_formigas int, p_premio boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); h timestamp := now() at time zone 'America/Sao_Paulo'; d date := public.day_br(); i int;
begin
  delete from public.push_queue where player = u and kind in ('vidas', 'formigas', 'premio') and not sent;
  if p_vidas between 1 and 86400 then perform public.push_add(u, 'vidas', '', 'Suas vidas encheram!', 'Os 5 corações estão prontos para jogar.', 'inicio', now() + make_interval(secs => p_vidas)); end if;
  if p_formigas between 1 and 172800 then perform public.push_add(u, 'formigas', '', 'Suas formigas terminaram!', 'O trabalho está pronto. Venha pegar.', 'formigas', now() + make_interval(secs => p_formigas)); end if;
  if p_premio is not null then      -- ao meio-dia, por 7 dias. p_premio = já pegou o de hoje
    if p_premio or h::time >= time '12:00' then d := d + 1; end if;
    for i in 0..6 loop perform public.push_add(u, 'premio', i::text, 'Seu prêmio do dia chegou!', 'Entre e pegue antes que o dia acabe.', 'premio', (d + i + time '12:00') at time zone 'America/Sao_Paulo'); end loop;
  end if;
end $$;

create or replace function public.push_test() returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me();
begin
  if exists (select 1 from public.push_queue where player = u and kind = 'teste' and due > now() - interval '30 seconds') then return false; end if;
  perform public.push_add(u, 'teste', '', 'Deu certo!', 'Os avisos do Formigueiro vão chegar assim.', 'inicio', now());
  return exists (select 1 from public.push_queue where player = u and kind = 'teste' and not sent);
end $$;

-- ---------- o que acontece no jogo vira aviso. Se o aviso falhar, o jogo segue normal ----------
create or replace function public.push_gift() returns trigger language plpgsql security definer set search_path = '' as $$
declare n text;
begin
  if tg_op = 'UPDATE' then
    if new.taken and not old.taken then delete from public.push_queue where player = new.b and kind = 'amigos' and ref in ('v' || new.a, 's' || new.a) and not sent; end if;
    return null;
  end if;
  select coalesce(nullif(name, ''), 'Formiga') into n from public.players where id = new.a;
  perform public.push_add(new.b, 'amigos', 'v' || new.a, n || ' mandou uma vida!', 'Pegue em até 24 horas, antes que suma.', 'vidas', now());
  perform public.push_add(new.b, 'amigos', 's' || new.a, 'A vida que ' || n || ' mandou some em 2 horas!', 'Corra para pegar.', 'vidas', new.at + interval '22 hours');
  return null;
exception when others then return null;
end $$;
drop trigger if exists push_gift on public.gifts; create trigger push_gift after insert or update of taken on public.gifts for each row execute function public.push_gift();

create or replace function public.push_passed() returns trigger language plpgsql security definer set search_path = '' as $$
declare n text; m int;
begin
  if new.seen then return null; end if;
  select coalesce(nullif(q.name, ''), 'Formiga'), r.ms into n, m from public.records r join public.players q on q.id = r.player where r.level = new.level and r.player <> new.player order by r.ms, r.at limit 1;
  if n is null then return null; end if;
  perform public.push_add(new.player, 'passou', new.level::text, n || ' passou você na fase ' || new.level || '!', 'Fez em ' || (m / 60000) || ':' || lpad(((m / 1000) % 60)::text, 2, '0') || '. Vai deixar?', 'passou' || new.level, now());
  return null;
exception when others then return null;
end $$;
drop trigger if exists push_passed on public.passed; create trigger push_passed after insert or update on public.passed for each row execute function public.push_passed();

create or replace function public.push_news() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.push_queue (player, kind, ref, title, body, go)
  select p.id, 'news', new.id::text, new.title, left(new.body, 160), 'noticias' from public.players p where not ('news' = any (p.push_off)) and exists (select 1 from public.push_subs s where s.player = p.id)
  on conflict do nothing;
  return null;
exception when others then return null;
end $$;
drop trigger if exists push_news on public.news; create trigger push_news after insert on public.news for each row execute function public.push_news();

-- equipe: falta pouco para o próximo baú (último quinto do caminho) e baú liberado. Uma vez por baú
create or replace function public.push_team() returns trigger language plpgsql security definer set search_path = '' as $$
declare k int; c int; g int; f int; o int; t text; x record;
begin
  if new.total <= old.total or new.week <> public.team_mon() then return null; end if;
  k := public.team_kind(new.week); c := public.team_color(new.week); g := public.team_unit(k, c);
  if new.hit > old.hit then
    for x in select m.player from public.team_members m join public.team_help h on h.team = m.team and h.player = m.player and h.week = new.week where m.team = new.team and h.wins >= 3 and h.ok and m.player is distinct from auth.uid() loop
      perform public.push_add(x.player, 'equipe', 'b' || new.week || new.hit, 'Sua equipe ganhou um baú!', 'Entre e pegue o seu.', 'equipe', now());
    end loop;
  elsif new.hit < 4 then
    f := ceil(g * (new.hit + 1) / 4.0)::int - new.total; o := ceil(g * (new.hit + 1) / 4.0)::int - old.total;
    if f > 0 and f <= g / 20 and o > g / 20 then
      t := case k when 0 then 'bloco' when 1 then 'fase' when 2 then 'fase muito difícil' when 3 then 'desafio do dia' else 'bloco ' || (array['azul', 'verde', 'amarelo', 'laranja', 'roxo', 'rosa'])[c + 1] end;
      if f > 1 then t := case k when 0 then 'blocos' when 1 then 'fases' when 2 then 'fases muito difíceis' when 3 then 'desafios do dia' else 'blocos ' || (array['azuis', 'verdes', 'amarelos', 'laranjas', 'roxos', 'rosas'])[c + 1] end; end if;
      for x in select m.player from public.team_members m where m.team = new.team and m.player is distinct from auth.uid() loop
        perform public.push_add(x.player, 'equipe', 'f' || new.week || new.hit, case when f = 1 then 'Falta 1 ' else 'Faltam ' || replace(to_char(f, 'FM999,999'), ',', '.') || ' ' end || t || ' para o próximo baú!', 'Ajude a sua equipe a chegar lá.', 'equipe', now());
      end loop;
    end if;
  end if;
  return null;
exception when others then return null;
end $$;
drop trigger if exists push_team on public.team_weeks; create trigger push_team after update on public.team_weeks for each row execute function public.push_team();

-- ---------- só o servidor de envio chama ----------
create or replace function public.push_keys(p_secret text, p_pub text, p_priv text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.push_cfg where secret = p_secret) then raise exception 'nao'; end if;
  if p_pub is not null then update public.push_cfg set pub = p_pub, priv = p_priv where priv is null; end if;
  return (select jsonb_build_object('pub', pub, 'priv', priv) from public.push_cfg);
end $$;
-- separa o que está na hora e já marca como enviado, para nunca mandar duas vezes. Aviso atrasado mais de 3 horas é jogado fora
create or replace function public.push_take(p_secret text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  if not exists (select 1 from public.push_cfg where secret = p_secret) then raise exception 'nao'; end if;
  delete from public.push_queue where due < now() - interval '3 hours' and not sent or sent and due < now() - interval '2 days';
  with x as (select id from public.push_queue where not sent and due <= now() order by due limit 200 for update skip locked),
    y as (update public.push_queue q set sent = true from x where q.id = x.id returning q.*)
  select coalesce(jsonb_agg(jsonb_build_object('t', y.title, 'b', y.body, 'g', y.go, 'k', y.kind || y.ref, 'e', s.endpoint, 'p', s.p256dh, 'a', s.auth)), '[]') into r from y join public.push_subs s on s.player = y.player;
  return r;
end $$;
create or replace function public.push_gone(p_secret text, p_ends text[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.push_cfg where secret = p_secret) then raise exception 'nao'; end if;
  delete from public.push_subs where endpoint = any (p_ends);
end $$;

do $$ declare f text; begin
  foreach f in array array['push_add(uuid,text,text,text,text,text,timestamptz)','push_gift()','push_passed()','push_news()','push_team()','push_keys(text,text,text)','push_take(text)','push_gone(text,text[])',
    'push_info()','push_on(text,text,text)','push_stop(text)','push_set(text[])','push_plan(int,int,boolean)','push_test()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['push_info()','push_on(text,text,text)','push_stop(text)','push_set(text[])','push_plan(int,int,boolean)','push_test()'] loop
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['push_keys(text,text,text)','push_take(text)','push_gone(text,text[])'] loop
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
