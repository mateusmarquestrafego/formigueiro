-- ============================================================
--  ETAPA 20: PRESENTE DE VOLTA (7 ou 30 dias sem jogar, no máximo 1 por mês)
--  Rodar depois da etapa 19 (e de novo se rodar a etapa19.sql)
-- ============================================================
alter table public.players add column if not exists back_days int, add column if not exists back_at timestamptz;      -- presente esperando / quando ganhou o último
-- a ausência é medida pelo relógio do servidor, no momento em que a pessoa reaparece
create or replace function public.back_mark() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.rev > 0 and old.seen_at <= now() - interval '7 days' and (old.back_at is null or old.back_at <= now() - interval '30 days') then
    new.back_days := case when old.seen_at <= now() - interval '30 days' then 30 else 7 end; new.back_at := now();
  end if;
  return new;
end $$;
drop trigger if exists back_mark on public.players; create trigger back_mark before update of seen_at on public.players for each row execute function public.back_mark();

-- 0 = não tem; 7 ou 30 = tem. Com p_take, entrega e apaga: só vale uma vez
create or replace function public.back_gift(p_take boolean) returns int language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); d int;
begin
  update public.players set seen_at = now() where id = u returning back_days into d;
  if p_take and d is not null then update public.players set back_days = null where id = u; end if;
  return coalesce(d, 0);
end $$;

-- igual ao da etapa 19, mais os avisos "Suas formigas estão com saudade!"
create or replace function public.push_plan(p_vidas int, p_formigas int, p_premio boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me(); h timestamp := now() at time zone 'America/Sao_Paulo'; d date := public.day_br(); i int; b timestamptz := (select back_at from public.players where id = u); t timestamptz; v timestamptz; n int;
begin
  delete from public.push_queue where player = u and kind in ('vidas', 'formigas', 'premio') and not sent;
  if p_vidas between 1 and 86400 then perform public.push_add(u, 'vidas', '', 'Suas vidas encheram!', 'Os 5 corações estão prontos para jogar.', 'inicio', now() + make_interval(secs => p_vidas)); end if;
  if p_formigas between 1 and 172800 then perform public.push_add(u, 'formigas', '', 'Suas formigas terminaram!', 'O trabalho está pronto. Venha pegar.', 'formigas', now() + make_interval(secs => p_formigas)); end if;
  -- primeiro meio-dia em que o presente de 7 e o de 30 dias já valem. Quem recebe o de 7 e não volta ainda recebe o de 30
  foreach n in array array[7, 30] loop
    t := (d + n + case when h::time > time '12:00' then 1 else 0 end + time '12:00') at time zone 'America/Sao_Paulo';
    if b is null or b <= t - interval '30 days' then
      perform public.push_add(u, 'premio', 'v' || n, 'Suas formigas estão com saudade!', 'Elas guardaram um presente para você.', 'inicio', t); v := coalesce(v, t);
    end if;
  end loop;
  if p_premio is not null then      -- ao meio-dia, por 7 dias. p_premio = já pegou o de hoje
    if p_premio or h::time >= time '12:00' then d := d + 1; end if;
    for i in 0..6 loop
      t := (d + i + time '12:00') at time zone 'America/Sao_Paulo'; exit when t >= v;      -- no dia do presente vai um aviso só
      perform public.push_add(u, 'premio', i::text, 'Seu prêmio do dia chegou!', 'Entre e pegue antes que o dia acabe.', 'premio', t);
    end loop;
  end if;
end $$;
do $$ declare f text; begin
  foreach f in array array['back_mark()','back_gift(boolean)','push_plan(int,int,boolean)'] loop execute format('revoke all on function public.%s from public, anon, authenticated', f); end loop;
  foreach f in array array['back_gift(boolean)','push_plan(int,int,boolean)'] loop execute format('grant execute on function public.%s to authenticated', f); end loop;
end $$;
