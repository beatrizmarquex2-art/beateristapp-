-- DETALHE DO 1º LUGAR NO RANKING (pedido da Bea, dez/2026): "deixa no ranking do top 1 mostrando quais jogos ele conseguiu isso e os estudos também".
-- >>> Aplicada no Supabase "beaterista-app" em 18/dez/2026 com o OK da Bea (migration ranking_detalhe_033). Seguro rodar de novo. <<<
-- O aparelho do aluno manda, junto do número, o detalhe ({"figurix":2,"paulta":3} em mundos; {"teoria":12,"caminhos":4} em estudos).
-- O servidor guarda só isso (chaves a-z/0-9/_ de até 24 letras, no máximo 14, valores inteiros de 0 a 100000) e devolve o detalhe SÓ do 1º lugar do quadro.
-- Nunca devolve código nem nome completo (o mesmo nome público do ranking). Tabela continua fechada (RLS); só funções.

alter table public.ranking_codigo add column if not exists detalhe jsonb;

create or replace function public._rk_detalhe_limpo(p jsonb) returns jsonb language sql immutable as $$
  select coalesce(jsonb_object_agg(x.k, floor((x.v)::numeric)::integer), '{}'::jsonb)
  from (
    select e.key as k, e.value::text as v
    from jsonb_each(case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end) e
    where e.key ~ '^[a-z0-9_]{1,24}$' and jsonb_typeof(e.value) = 'number' and (e.value::text)::numeric between 0 and 100000
    limit 14
  ) x
$$;

create or replace function public.ranking_detalhe_salvar(p_code text, p_board text, p_detalhe jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare c text := public.fig_canon(p_code);
begin
  if c is null or c = '' or public.fig_valido(c) is null then return jsonb_build_object('ok', false, 'motivo', 'codigo'); end if;
  if p_board not in ('rk|mundos|geral', 'rk|estudos|geral') then return jsonb_build_object('ok', false, 'motivo', 'quadro'); end if;
  update public.ranking_codigo set detalhe = public._rk_detalhe_limpo(p_detalhe) where board = p_board and code = c; -- só quem já tem número no quadro
  return jsonb_build_object('ok', true);
end $$;

-- 1º lugar do quadro (mesma regra do ranking_top_codigo: junta o que o servidor calcula com o que o app mandou; vale o maior; quem escolheu não aparecer fica de fora)
create or replace function public.ranking_top1_detalhe(p_code text, p_board text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c text := public.fig_canon(p_code); cat text := split_part(p_board, '|', 2); teto integer; r record;
begin
  if c is null or c = '' or public.fig_valido(c) is null then return null; end if;
  if p_board not in ('rk|mundos|geral', 'rk|estudos|geral') then return null; end if;
  select l.teto into teto from public.ranking_limite(p_board) l; if teto is null then return null; end if;
  with todos as (
      select k.code, k.score from public.ranking_codigo k where k.board = p_board
      union all
      select k.code, k.score from public._rk_calculado(cat) k
    ), melhor as (select t.code, least(max(t.score), teto) as score from todos t group by t.code having max(t.score) > 0)
  select m.code, coalesce(pf.nome, public._rk_nome_publico(fa.aluno)) as nome into r
    from melhor m left join public.ranking_perfil pf on pf.code = m.code left join public.fig_aluno fa on fa.code = m.code
    where coalesce(pf.aparecer, true) and coalesce(pf.nome, public._rk_nome_publico(fa.aluno)) is not null and public.fig_valido(m.code) is not null
    order by m.score desc, 2 limit 1;
  if r.code is null then return null; end if;
  return jsonb_build_object('nome', r.nome, 'detalhe', (select d.detalhe from public.ranking_codigo d where d.board = p_board and d.code = r.code));
end $$;

revoke all on function public._rk_detalhe_limpo(jsonb) from public, anon, authenticated;
revoke all on function public.ranking_detalhe_salvar(text, text, jsonb), public.ranking_top1_detalhe(text, text) from public;
grant execute on function public.ranking_detalhe_salvar(text, text, jsonb), public.ranking_top1_detalhe(text, text) to anon, authenticated;
