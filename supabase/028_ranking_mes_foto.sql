-- RANKING "ESTE MÊS" POR FOTO MENSAL + ATUALIZAÇÃO DIÁRIA ÀS 19:00 (30/nov/2026, pedido da Bea: "contabilizar do mês inteiro"; depois ela trocou a sexta por todo dia às 19:00).
-- >>> Aplicada no Supabase "beaterista-app" em 30/nov/2026 com o OK da Bea (a agenda ficou: diário 19:00 Brasília + virada do mês). <<<
-- Problema: o quadro "este mês" só tinha quem mandou número do aparelho, e só desde a 1ª abertura dele (um aluno que jogou hoje aparecia sozinho em 1º).
-- Agora, pra FIGURINHAS e ESTUDOS (o servidor já sabe o total de TODOS os alunos ativos): tira-se uma FOTO do total no dia 1º de cada mês (00:05, Brasília)
-- e o "este mês" = total de agora − total da foto, publicado TODO DIA às 19:00 (Brasília). Quem entra no meio do mês começa do zero. Estrelas continuam vindo do aparelho.
-- Mês sem foto (novembro/2026) continua como era. O quadro "de sempre" segue ao vivo. Tabelas fechadas (RLS); só funções. Seguro rodar de novo.
-- pg_cron roda em UTC: 19:00 de Brasília = 22:00 UTC; 00:05 de Brasília no dia 1º = 03:05 UTC.

create table if not exists public.ranking_base_mes (
  mes text not null check (mes ~ '^[0-9]{4}-[0-9]{2}$'),
  categoria text not null check (categoria in ('figurinhas', 'estudos')),
  code text not null,
  base integer not null check (base >= 0),
  criado_em timestamptz not null default now(),
  primary key (mes, categoria, code)
);
create table if not exists public.ranking_mes_publicado (
  mes text not null check (mes ~ '^[0-9]{4}-[0-9]{2}$'),
  categoria text not null check (categoria in ('figurinhas', 'estudos')),
  code text not null,
  score integer not null check (score >= 0),
  primary key (mes, categoria, code)
);
create table if not exists public.ranking_mes_meta (mes text primary key, publicado_em timestamptz not null default now());
alter table public.ranking_base_mes enable row level security; alter table public.ranking_mes_publicado enable row level security; alter table public.ranking_mes_meta enable row level security;
revoke all on public.ranking_base_mes, public.ranking_mes_publicado, public.ranking_mes_meta from anon, authenticated;

-- mês de agora no horário de Brasília ("2026-12")
create or replace function public._rk_mes_agora() returns text language sql stable as $$ select to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM') $$;
revoke all on function public._rk_mes_agora() from public, anon, authenticated;

-- foto: guarda o total de cada aluno ativo no começo do mês; quem aparece depois entra com a base = o total dele na 1ª vez que é visto (começa do zero). Nunca sobrescreve.
create or replace function public.ranking_foto_mes(p_mes text default null) returns integer language plpgsql security definer set search_path = public as $$
declare m text := coalesce(p_mes, public._rk_mes_agora()); n integer := 0; c text; k integer;
begin
  foreach c in array array['figurinhas', 'estudos'] loop
    insert into public.ranking_base_mes(mes, categoria, code, base) select m, c, x.code, greatest(0, x.score) from public._rk_calculado(c) x on conflict do nothing;
    get diagnostics k = row_count; n := n + k;
  end loop;
  return n;
end $$;
revoke all on function public.ranking_foto_mes(text) from public, anon, authenticated;

-- publica: "este mês" = total de agora − foto (nunca negativo). Roda todo dia 19:00 e na virada do mês.
create or replace function public.ranking_publicar_mes(p_mes text default null) returns integer language plpgsql security definer set search_path = public as $$
declare m text := coalesce(p_mes, public._rk_mes_agora()); n integer := 0; c text; k integer;
begin
  perform public.ranking_foto_mes(m); -- alunos novos desde a última foto entram com base = total de agora
  foreach c in array array['figurinhas', 'estudos'] loop
    delete from public.ranking_mes_publicado where mes = m and categoria = c;
    insert into public.ranking_mes_publicado(mes, categoria, code, score)
      select m, c, x.code, greatest(0, x.score - coalesce(b.base, x.score)) from public._rk_calculado(c) x left join public.ranking_base_mes b on b.mes = m and b.categoria = c and b.code = x.code;
    get diagnostics k = row_count; n := n + k;
  end loop;
  insert into public.ranking_mes_meta(mes, publicado_em) values (m, now()) on conflict (mes) do update set publicado_em = now();
  return n;
end $$;
revoke all on function public.ranking_publicar_mes(text) from public, anon, authenticated;

-- top 10: no "este mês" de figurinhas/estudos usa o quadro publicado (se o mês já tem publicação); o resto fica como antes.
create or replace function public.ranking_top_codigo(p_code text, p_board text) returns table(nome text, score integer, eu boolean)
language plpgsql security definer set search_path = public as $$
declare c text := public.fig_canon(p_code); cat text := split_part(p_board, '|', 2); per text := split_part(p_board, '|', 3); teto integer;
begin
  if c is null or c = '' or public.fig_valido(c) is null then return; end if;
  select l.teto into teto from public.ranking_limite(p_board) l; if teto is null then return; end if;
  if per <> 'geral' and cat in ('figurinhas', 'estudos') and exists (select 1 from public.ranking_mes_meta mm where mm.mes = per) then
    return query
      with melhor as (select p.code, least(p.score, teto) as score from public.ranking_mes_publicado p where p.mes = per and p.categoria = cat and p.score > 0)
      select coalesce(pf.nome, public._rk_nome_publico(fa.aluno)) as nome, m.score, (m.code = c) as eu
      from melhor m left join public.ranking_perfil pf on pf.code = m.code left join public.fig_aluno fa on fa.code = m.code
      where coalesce(pf.aparecer, true) and coalesce(pf.nome, public._rk_nome_publico(fa.aluno)) is not null and public.fig_valido(m.code) is not null
      order by m.score desc, 1 limit 10;
    return;
  end if;
  return query
    with todos as (
      select r.code, r.score from public.ranking_codigo r where r.board = p_board
      union all
      select k.code, k.score from public._rk_calculado(cat) k where per = 'geral'
    ), melhor as (select t.code, least(max(t.score), teto) as score from todos t group by t.code having max(t.score) > 0)
    select coalesce(pf.nome, public._rk_nome_publico(fa.aluno)) as nome, m.score, (m.code = c) as eu
    from melhor m left join public.ranking_perfil pf on pf.code = m.code left join public.fig_aluno fa on fa.code = m.code
    where coalesce(pf.aparecer, true) and coalesce(pf.nome, public._rk_nome_publico(fa.aluno)) is not null and public.fig_valido(m.code) is not null
    order by m.score desc, 1 limit 10;
end $$;

-- agenda (pg_cron, UTC): todo dia 19:00 Brasília = 22:00 UTC; dia 1º 00:05 Brasília = 03:05 UTC
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname in ('beaterista-ranking-sexta', 'beaterista-ranking-diario', 'beaterista-ranking-virada-mes');
  perform cron.schedule('beaterista-ranking-diario', '0 22 * * *', $c$select public.ranking_publicar_mes()$c$);
  perform cron.schedule('beaterista-ranking-virada-mes', '5 3 1 * *', $c$select public.ranking_publicar_mes()$c$);
end $$;
