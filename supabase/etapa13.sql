-- Visual do jogador (avatar, moldura e título) para os outros verem. Só acrescenta: nenhuma função antiga muda.
-- Guarda só os códigos; o celular desenha. Código que o celular não conhece é ignorado.
alter table public.players add column if not exists look text[];

create or replace function public.set_look(p_a text, p_f text, p_t text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_a is null or p_f is null or p_t is null or p_a !~ '^[a-z0-9]{0,16}$' or p_f !~ '^[a-z0-9]{0,16}$' or p_t !~ '^[a-z0-9]{0,16}$' then return false; end if;
  update public.players set look = array[p_a, p_f, p_t] where id = auth.uid();
  return found;
end $$;

-- visual de uma lista de jogadores: { tag: [avatar, moldura, título] }
create or replace function public.looks(p_tags text[]) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(q.tag, to_jsonb(q.look)), '{}'::jsonb) from public.players q
  where auth.uid() is not null and cardinality(p_tags) <= 120 and q.tag = any(p_tags) and q.look is not null
$$;

-- visual do adversário de uma partida de x1 em que a própria pessoa está
create or replace function public.x1_look(p_match bigint) returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(q.look) from public.x1_sides me join public.x1_matches g on g.id = me.match
  join public.x1_sides op on op.match = me.match and op.side = 3 - me.side join public.players q on q.id = op.player
  where me.match = p_match and me.player = auth.uid() and (me.side = 1 or not g.ghost) limit 1
$$;
revoke all on function public.set_look(text, text, text), public.looks(text[]), public.x1_look(bigint) from public, anon;
grant execute on function public.set_look(text, text, text), public.looks(text[]), public.x1_look(bigint) to authenticated;
