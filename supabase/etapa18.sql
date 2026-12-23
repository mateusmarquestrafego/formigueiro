-- ============================================================
--  ETAPA 18: vida mandada por amigo vale 24 horas e depois some
--  Rodar depois da etapa 17 (e de novo se rodar banco.sql, etapa8.sql ou etapa14.sql)
-- ============================================================
create or replace function public.send_life(p_tag text) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); f uuid := (select id from public.players where tag = p_tag); d date := public.day_br();
begin
  if f is null or f = u or not (exists (select 1 from public.friends where a = u and b = f) or exists (select 1 from public.team_members a join public.team_members b on b.team = a.team where a.player = u and b.player = f)) then return 'nao'; end if;
  perform 1 from public.players where id in (u, f) order by id for update;
  if exists (select 1 from public.gifts where a = u and b = f and day = d) then return 'ja'; end if;
  if (select count(*) from public.gifts where a = u and day = d) >= 5 then return 'limite'; end if;
  if (select count(*) from public.gifts where b = f and day = d) >= 5 or (select count(*) from public.gifts where b = f and not taken and at > now() - interval '24 hours') >= 5 then return 'cheio'; end if;
  insert into public.gifts (a, b, day) values (u, f, d);
  return 'ok';
end $$;
create or replace function public.take_lives(p_n int) returns int language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); k int;
begin
  perform 1 from public.players where id = u for update;
  update public.gifts g set taken = true from (select a, day from public.gifts where b = u and not taken and at > now() - interval '24 hours' order by at limit greatest(0, least(5, p_n))) x
    where g.b = u and g.a = x.a and g.day = x.day;
  get diagnostics k = row_count;
  if k > 0 then update public.players set asked_at = null where id = u; end if;
  return k;
end $$;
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
    'gifts', coalesce((select jsonb_agg(coalesce(nullif(q.name, ''), 'Formiga') order by g.at) from public.gifts g join public.players q on q.id = g.a where g.b = u and not g.taken and g.at > now() - interval '24 hours'), '[]'::jsonb),
    'gx', coalesce((select jsonb_agg(greatest(0, floor(extract(epoch from g.at + interval '24 hours' - now())))::int order by g.at) from public.gifts g where g.b = u and not g.taken and g.at > now() - interval '24 hours'), '[]'::jsonb),
    'sent', (select count(*) from public.gifts where a = u and day = d), 'got', (select count(*) from public.gifts where b = u and day = d),
    'asked', coalesce(r.asked_at > now() - interval '24 hours', false),
    'inv', least(10, (select count(*) from public.players where invited_by = u and level >= 10)), 'wait', (select count(*) from public.players where invited_by = u and level < 10),
    'paid', r.inv_paid, 'mine', r.invited_by is not null and r.level >= 10 and not r.inv_got,
    'prize', exists (select 1 from public.scores where player = u and pos is not null and not claimed),
    'queen', exists (select 1 from public.passes where month = public.month_br() and player = u));
end $$;
do $$ declare f text; begin
  foreach f in array array['send_life(text)','take_lives(int)','social()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
