-- ============================================================
--  ETAPA 21: REGRAS DO CHAT (aceite), RESULTADO DAS DENÚNCIAS E LIMPEZA DIÁRIA
--  Rodar depois da etapa 20. Publicar o jogo novo junto: sem o aceite, ninguém escreve no chat. Pode rodar mais de uma vez.
-- ============================================================
-- ---------- aceite: uma vez só. Se as regras mudarem de verdade, suba a versão aqui e em CHAT.regras (chat.js) ----------
alter table public.players add column if not exists rules_v int not null default 0, add column if not exists rules_at timestamptz;
create or replace function public.chat_accept(p_v int) returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := public.social_me();
begin
  if p_v is null or p_v <> 1 then return false; end if;
  update public.players set rules_v = p_v, rules_at = now() where id = u and rules_v < p_v; return true;
end $$;
create or replace function public.chat_rules() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.players where id = new.player and rules_v >= 1) then raise exception 'aceite as regras do chat'; end if;
  return new;
end $$;
drop trigger if exists chat_rules on public.chat_msgs; create trigger chat_rules before insert on public.chat_msgs for each row execute function public.chat_rules();

-- ---------- quem denunciou recebe o resultado no Correio, quando o dono fecha a denúncia no painel ----------
create or replace function public.rep_mail(p uuid, ok boolean, chat boolean) returns void language plpgsql security definer set search_path = '' as $$
declare b text := case when ok then 'Analisamos sua denúncia. As regras foram quebradas e tomamos uma medida. Obrigado por ajudar!'
  else 'Analisamos sua denúncia e não encontramos quebra das regras.' || case when chat then ' Se quiser, você pode bloquear a pessoa no chat para não ver mais as mensagens dela.' else '' end end;
begin
  -- várias denúncias fechadas de uma vez viram uma carta só
  if not exists (select 1 from public.mails where player = p and at = now() and body = b) then insert into public.mails (player, title, body) values (p, 'Resultado da sua denúncia', b); end if;
end $$;
create or replace function public.chat_rep_done() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.rep_mail(new.player, exists (select 1 from public.chat_msgs where id = new.msg and hidden is not null) or exists (select 1 from public.bans where player = new.target and at = now()), true); return null;
end $$;
create or replace function public.name_rep_done() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.rep_mail(new.player, exists (select 1 from public.blocked_names where name = lower(btrim(new.name))) or exists (select 1 from public.bans where player = new.target and at = now()), false); return null;
end $$;
drop trigger if exists chat_rep_done on public.chat_reports; create trigger chat_rep_done after update on public.chat_reports for each row when (new.done and not old.done) execute function public.chat_rep_done();
drop trigger if exists name_rep_done on public.name_reports; create trigger name_rep_done after update on public.name_reports for each row when (new.done and not old.done) execute function public.name_rep_done();

-- ---------- limpeza: os prazos prometidos na página de privacidade (um dia de folga, porque roda uma vez por dia) ----------
create or replace function public.limpeza() returns void language sql security definer set search_path = '' as $$
  delete from public.chat_msgs where at < now() - interval '59 days';
  delete from public.day_log where day < public.day_br() - 89;
  delete from public.x1_matches where at < now() - interval '59 days';
$$;
do $$ declare f text; begin
  foreach f in array array['chat_rules()','rep_mail(uuid,boolean,boolean)','chat_rep_done()','name_rep_done()','limpeza()','chat_accept(int)'] loop execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; end loop;
  grant execute on function public.chat_accept(int) to authenticated;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then      -- só existe no servidor de verdade
    execute $c$select cron.unschedule(jobid) from cron.job where jobname = 'formigueiro-prazos'$c$;
    execute $c$select cron.schedule('formigueiro-prazos', '30 7 * * *', 'select public.limpeza()')$c$;
  end if;
end $$;
