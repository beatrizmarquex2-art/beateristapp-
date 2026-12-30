-- PÓDIO E MOLDURA NO RANKING (034, dez/2026, pedido da Bea): ao tocar num nome do ranking, aparecem quantas vezes a pessoa fez top 1, 2 e 3 e qual moldura usa.
-- Só ACRESCENTA (2 tabelas, funções novas e 1 agendamento). O giro de sexta (032) continua igual.
-- Top 1 começa no histórico dos prêmios (desde 04/12/2026); top 2 e 3 contam a partir desta migração.

create table if not exists public.ranking_podio (
  semana text not null check (semana ~ '^[0-9]{8}$'),
  board text not null,
  posicao smallint not null check (posicao between 1 and 3),
  code text not null,
  score integer not null,
  criado_em timestamptz not null default now(),
  primary key (semana, board, posicao)
);
alter table public.ranking_podio enable row level security;
revoke all on public.ranking_podio from public, anon, authenticated;

create table if not exists public.perfil_moldura (
  code text primary key,
  moldura text not null check (moldura ~ '^[a-z0-9_-]{0,30}$'),
  atualizado_em timestamptz not null default now()
);
alter table public.perfil_moldura enable row level security;
revoke all on public.perfil_moldura from public, anon, authenticated;

insert into public.ranking_podio(semana, board, posicao, code, score, criado_em)
  select semana, board, 1, code, score, criado_em from public.ranking_premio on conflict do nothing;

create or replace function public.ranking_podio_semana(p_semana text default null) returns integer language plpgsql security definer set search_path = public as $$
declare
  v_sem text := coalesce(p_semana, to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYYMMDD'));
  v_cat text; v_teto integer; v_n integer := 0; v_i integer;
begin
  foreach v_cat in array array['mundos', 'longe', 'estrelas', 'figurinhas', 'estudos', 'eco', 'paulrush', 'dias'] loop
    if exists (select 1 from public.ranking_podio x where x.semana = v_sem and x.board = v_cat) then continue; end if;
    select l.teto into v_teto from public.ranking_limite('rk|' || v_cat || '|geral') l; if v_teto is null then continue; end if;
    insert into public.ranking_podio(semana, board, posicao, code, score)
    select v_sem, v_cat, row_number() over (order by m.score desc, m.code), m.code, m.score
    from (
      select t.code, least(max(t.score), v_teto) as score
      from (select r.code, r.score from public.ranking_codigo r where r.board = 'rk|' || v_cat || '|geral'
            union all select k.code, k.score from public._rk_calculado(v_cat) k) t
      group by t.code having max(t.score) > 0) m
    left join public.ranking_perfil pf on pf.code = m.code left join public.fig_aluno fa on fa.code = m.code
    where coalesce(pf.aparecer, true) and coalesce(pf.nome, public._rk_nome_publico(fa.aluno)) is not null and public.fig_valido(m.code) is not null
    order by m.score desc, m.code limit 3
    on conflict do nothing;
    get diagnostics v_i = row_count; v_n := v_n + v_i;
  end loop;
  return v_n;
end $$;
revoke all on function public.ranking_podio_semana(text) from public, anon, authenticated;

create or replace function public.moldura_salvar(p_code text, p_moldura text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c text := public.fig_canon(p_code);
begin
  if c is null or c = '' or public.fig_valido(c) is null or coalesce(p_moldura, '') !~ '^[a-z0-9_-]{0,30}$' then return jsonb_build_object('ok', false); end if;
  insert into public.perfil_moldura(code, moldura) values (c, coalesce(p_moldura, ''))
    on conflict (code) do update set moldura = excluded.moldura, atualizado_em = now();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.moldura_salvar(text, text) from public;
grant execute on function public.moldura_salvar(text, text) to anon, authenticated;

-- mesma lista e mesma ordem de ranking_top_codigo, com o pódio e a moldura de cada linha (o código de ninguém sai daqui)
create or replace function public.ranking_top_podio(p_code text, p_board text)
returns table(nome text, score integer, eu boolean, top1 integer, top2 integer, top3 integer, moldura text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare c text := public.fig_canon(p_code); cat text := split_part(p_board, '|', 2); per text := split_part(p_board, '|', 3); teto integer; fechado boolean;
begin
  if c is null or c = '' or public.fig_valido(c) is null then return; end if;
  select l.teto into teto from public.ranking_limite(p_board) l; if teto is null then return; end if;
  fechado := per <> 'geral' and cat in ('figurinhas', 'estudos') and exists (select 1 from public.ranking_mes_meta mm where mm.mes = per);
  return query
    with todos as (
      select p.code, p.score from public.ranking_mes_publicado p where fechado and p.mes = per and p.categoria = cat
      union all
      select r.code, r.score from public.ranking_codigo r where not fechado and r.board = p_board
      union all
      select k.code, k.score from public._rk_calculado(cat) k where not fechado and per = 'geral'
    ), melhor as (select t.code, least(max(t.score), teto) as score from todos t group by t.code having max(t.score) > 0)
    select coalesce(pf.nome, public._rk_nome_publico(fa.aluno)), m.score, (m.code = c),
      (select count(*)::int from public.ranking_podio x where x.code = m.code and x.posicao = 1),
      (select count(*)::int from public.ranking_podio x where x.code = m.code and x.posicao = 2),
      (select count(*)::int from public.ranking_podio x where x.code = m.code and x.posicao = 3),
      coalesce((select pm.moldura from public.perfil_moldura pm where pm.code = m.code), '')
    from melhor m left join public.ranking_perfil pf on pf.code = m.code left join public.fig_aluno fa on fa.code = m.code
    where coalesce(pf.aparecer, true) and coalesce(pf.nome, public._rk_nome_publico(fa.aluno)) is not null and public.fig_valido(m.code) is not null
    order by m.score desc, 1 limit 10;
end $$;
revoke all on function public.ranking_top_podio(text, text) from public;
grant execute on function public.ranking_top_podio(text, text) to anon, authenticated;

do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'beaterista-ranking-podio-18h';
  perform cron.schedule('beaterista-ranking-podio-18h', '1 21 * * 5', $c$select public.ranking_podio_semana()$c$);
exception when others then raise notice 'pg_cron indisponível: agende ranking_podio_semana() na mão (sexta 21:01 UTC)'; end $$;
