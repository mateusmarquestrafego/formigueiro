-- ============================================================
--  ETAPA 19, parte 2: a cada minuto olha a fila e, só se houver aviso na hora, chama o envio (function "avisos"). Custo zero
--  Rodar só no Supabase do jogo, depois da etapa19.sql e de publicar a function
-- ============================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;
create or replace function public.push_tick(p_force boolean default false) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_force or exists (select 1 from public.push_queue where not sent and due <= now()) then
    perform net.http_post(url := 'https://dibwdqbhbmfmwqsszynk.supabase.co/functions/v1/avisos', body := '{}'::jsonb, timeout_milliseconds := 20000,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-chave', (select secret from public.push_cfg)));
  end if;
end $$;
revoke all on function public.push_tick(boolean) from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname in ('formigueiro-avisos', 'formigueiro-limpeza');
select cron.schedule('formigueiro-avisos', '* * * * *', 'select public.push_tick()');
select cron.schedule('formigueiro-limpeza', '0 7 * * *', $$delete from cron.job_run_details where end_time < now() - interval '2 days'$$);
