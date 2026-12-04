-- GIRO ESPECIAL DE SEXTA 18:00 (032, dez/2026, pedido da Bea): todo sexta às 18:00 (Brasília) quem está em 1º lugar em cada quadro do ranking ("de sempre") ganha 1 giro especial (giro épico).
-- Regras: só quem aparece no ranking (aparecer ligado, com nome e código ativo); no máximo 3 giros por aluno por sexta (se alguém é 1º em mais de 3 quadros, os quadros que passam de 3 vão pro próximo colocado); 1 vencedor por quadro; empate = maior nota, depois o código.
-- O servidor só registra QUEM ganhou (tabela fechada). O app do aluno pergunta ao abrir ("ranking_premios_meus") e entrega o giro `epico:rk<AAAAMMDD><quadro>` (id fixo: nunca entrega em dobro).
-- pg_cron roda em UTC: sexta 18:00 de Brasília = 21:00 UTC. Seguro rodar de novo (cada sexta+quadro só premia uma vez).

create table if not exists public.ranking_premio (
  semana text not null check (semana ~ '^[0-9]{8}$'),
  board text not null check (board in ('mundos', 'longe', 'estrelas', 'figurinhas', 'estudos', 'eco', 'paulrush', 'dias')),
  code text not null,
  score integer not null,
  criado_em timestamptz not null default now(),
  primary key (semana, board)
);
alter table public.ranking_premio enable row level security;
revoke all on public.ranking_premio from public, anon, authenticated;

create or replace function public.ranking_premiar_semana(p_semana text default null) returns integer language plpgsql security definer set search_path = public as $$
declare
  v_sem text := coalesce(p_semana, to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYYMMDD'));
  v_cats text[] := array['mundos', 'longe', 'estrelas', 'figurinhas', 'estudos', 'eco', 'paulrush', 'dias'];
  v_cat text; v_teto integer; v_code text; v_score integer; v_n integer := 0;
begin
  foreach v_cat in array v_cats loop
    if exists (select 1 from public.ranking_premio x where x.semana = v_sem and x.board = v_cat) then continue; end if;
    select l.teto into v_teto from public.ranking_limite('rk|' || v_cat || '|geral') l; if v_teto is null then continue; end if;
    v_code := null; v_score := null;
    select m.code, m.score into v_code, v_score
    from (
      select t.code, least(max(t.score), v_teto) as score
      from (select r.code, r.score from public.ranking_codigo r where r.board = 'rk|' || v_cat || '|geral'
            union all select k.code, k.score from public._rk_calculado(v_cat) k) t
      group by t.code having max(t.score) > 0) m
    left join public.ranking_perfil pf on pf.code = m.code left join public.fig_aluno fa on fa.code = m.code
    where coalesce(pf.aparecer, true) and coalesce(pf.nome, public._rk_nome_publico(fa.aluno)) is not null and public.fig_valido(m.code) is not null
      and (select count(*) from public.ranking_premio x where x.semana = v_sem and x.code = m.code) < 3
    order by m.score desc, m.code limit 1;
    if v_code is not null then
      insert into public.ranking_premio(semana, board, code, score) values (v_sem, v_cat, v_code, v_score) on conflict do nothing;
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;
revoke all on function public.ranking_premiar_semana(text) from public, anon, authenticated;

-- o aluno (com código) vê os giros que ganhou nas últimas 5 sextas
create or replace function public.ranking_premios_meus(p_code text) returns table(semana text, board text) language plpgsql stable security definer set search_path = public as $$
declare c text := public.fig_canon(p_code);
begin
  if c is null or c = '' or public.fig_valido(c) is null then return; end if;
  return query select p.semana, p.board from public.ranking_premio p
    where p.code = c and p.semana >= to_char((now() at time zone 'America/Sao_Paulo')::date - 35, 'YYYYMMDD') order by p.semana, p.board;
end $$;
revoke all on function public.ranking_premios_meus(text) from public;
grant execute on function public.ranking_premios_meus(text) to anon, authenticated;

do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'beaterista-ranking-sexta-18h';
  perform cron.schedule('beaterista-ranking-sexta-18h', '0 21 * * 5', $c$select public.ranking_premiar_semana()$c$);
exception when others then raise notice 'pg_cron indisponível: agende ranking_premiar_semana() na mão (sexta 21:00 UTC)'; end $$;
