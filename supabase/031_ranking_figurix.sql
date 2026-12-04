-- RANKING: o Figurix entra na conta de 'Mundos terminados' e 'Chegou mais longe' (031, dez/2026, pedido da Bea: o Fernando terminou um mundo e não aparecia).
-- O Figurix guarda a estrela por número de fase ("1".."62"), sem o prefixo do mundo; a função antiga só lia chaves "mundo:fase". Aqui, de 12 em 12 fases é um mundo.
-- Só troca a função _rk_calculado (create or replace); nenhuma tabela ou dado muda. Pra desfazer: rodar de novo o trecho da 026.

create or replace function public._rk_calculado(p_cat text) returns table(code text, score integer) language plpgsql stable security definer set search_path = public as $$
begin
  if p_cat = 'figurinhas' then
    return query select f.code, f.coladas::integer from public.fig_aluno f where f.coladas > 0 and public.fig_valido(f.code) is not null;
  elsif p_cat in ('mundos', 'longe') then
    return query with kv as (
        select a.code, g.g as jogo, regexp_match(e.key, '^(.+):(\d+)$') as m
        from public.aluno_progresso a cross join (values ('fuga'), ('figurix'), ('toca'), ('detetive')) g(g)
        cross join lateral jsonb_each(case when jsonb_typeof(a.dados -> 'jogos' -> g.g -> 'est') = 'object' then a.dados -> 'jogos' -> g.g -> 'est' else '{}'::jsonb end) e
        where jsonb_typeof(e.value) = 'number' and (e.value::text)::numeric >= 1),
      -- Figurix guarda só o número da fase ("1".."62"): de 12 em 12 fases é um mundo (1-12, 13-24, …). Os outros jogos seguem "mundo:fase".
      fx as (
        select a.code, 'figurix'::text as jogo, 'fx' || ceil(e.key::int / 12.0)::int as mundo, (((e.key::int - 1) % 12) + 1) as n
        from public.aluno_progresso a
        cross join lateral jsonb_each(case when jsonb_typeof(a.dados -> 'jogos' -> 'figurix' -> 'est') = 'object' then a.dados -> 'jogos' -> 'figurix' -> 'est' else '{}'::jsonb end) e
        where e.key ~ '^[0-9]{1,3}$' and e.key::int >= 1 and jsonb_typeof(e.value) = 'number' and (e.value::text)::numeric >= 1),
      ok as (select k.code, k.jogo, k.m[1] as mundo, k.m[2]::int as n from kv k where k.m is not null and k.m[2]::int between 1 and 12
             union all select code, jogo, mundo, n from fx
             union all -- Paul Rush: 12 fases em 4 mundos de 3 (fase 1-3 = mundo 1, …); dado em jogos.paulrush.concluidas (lista de fases)
             select a.code, 'paulrush'::text, 'pr' || ceil((c.v)::int / 3.0)::int, (((c.v)::int - 1) % 3) + 1
               from public.aluno_progresso a cross join lateral jsonb_array_elements_text(case when jsonb_typeof(a.dados -> 'jogos' -> 'paulrush' -> 'concluidas') = 'array' then a.dados -> 'jogos' -> 'paulrush' -> 'concluidas' else '[]'::jsonb end) c(v)
               where c.v ~ '^[0-9]{1,2}$' and (c.v)::int between 1 and 12),
      por as (select o.code, o.jogo, o.mundo, count(distinct o.n)::int as c from ok o group by 1, 2, 3)
      select p.code, (case when p_cat = 'mundos' then count(*) filter (where p.c >= case when p.jogo = 'paulrush' then 3 else 12 end) else sum(p.c) end)::integer from por p where public.fig_valido(p.code) is not null group by p.code;
  elsif p_cat = 'estudos' then
    return query select a.code, (select coalesce(sum(case jsonb_typeof(o.value) when 'array' then jsonb_array_length(o.value) when 'object' then (select count(*) from jsonb_object_keys(o.value)) when 'number' then floor((o.value::text)::numeric) else 0 end), 0)
        from jsonb_each(case when jsonb_typeof(a.dados -> 'outros') = 'object' then a.dados -> 'outros' else '{}'::jsonb end) o
        where o.key in ('beaterista-teoria-feitas', 'beaterista-estudos-vistos', 'beaterista-caminhos-feitos'))::integer
      from public.aluno_progresso a where public.fig_valido(a.code) is not null;
  elsif p_cat = 'eco' then
    return query select a.code, coalesce((select max((r.value::text)::numeric) from jsonb_each(case when jsonb_typeof(a.dados -> 'jogos' -> 'genius' -> 'recs') = 'object' then a.dados -> 'jogos' -> 'genius' -> 'recs' else '{}'::jsonb end) r where jsonb_typeof(r.value) = 'number'), 0)::integer
      from public.aluno_progresso a where public.fig_valido(a.code) is not null;
  end if;
end $$;
revoke all on function public._rk_calculado(text) from public, anon, authenticated;
