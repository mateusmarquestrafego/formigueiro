-- Estatísticas do perfil: soma dos dias jogados da própria pessoa (tempo, vitórias, derrotas, vídeos). Só leitura.
create or replace function public.my_totals() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('s', coalesce(sum(secs), 0), 'w', coalesce(sum(wins), 0), 'l', coalesce(sum(losses), 0), 'v', coalesce(sum(videos), 0), 'd', count(*))
  from public.plays where player = auth.uid()
$$;
revoke all on function public.my_totals() from public, anon;
grant execute on function public.my_totals() to authenticated;
