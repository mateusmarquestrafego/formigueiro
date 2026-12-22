-- Perfil: em quantas fases a pessoa tem o melhor tempo e em quantas está entre os 3 primeiros.
-- Só leitura: não muda tabela nem função que já existe. Mesmo desempate da vitória (tempo, depois quem fez antes).
create or replace function public.level_tops(p_tag text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('r1', count(*) filter (where z.n = 0), 'r3', count(*) filter (where z.n < 3))
  from public.players p
  join public.records r on r.player = p.id
  cross join lateral (select count(*) n from (select 1 from public.records o where o.level = r.level and (o.ms, o.at) < (r.ms, r.at) limit 3) k) z
  where auth.uid() is not null and case when p_tag is null then p.id = auth.uid() else p.tag = p_tag end
$$;
revoke all on function public.level_tops(text) from public, anon;
grant execute on function public.level_tops(text) to authenticated;
