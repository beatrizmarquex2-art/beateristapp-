-- HORA DO PÓDIO (035, pedido da Bea): sexta 18h fecha a semana. Hall da fama (semana e sempre), molduras ouro/prata/bronze pra quem subir no pódio
-- de estrelas, figurinhas ou mundos da semana. Valem roleta: estrelas da semana, eco, rush (só se o 1º passar o recorde já premiado) e dias em sequência.
create table if not exists public.ranking_foto (board text not null, code text not null, score integer not null, tirada_em timestamptz not null default now(), primary key (board, code));
alter table public.ranking_foto enable row level security;
revoke all on public.ranking_foto from public, anon, authenticated;
create table if not exists public.ranking_semana_fechada (semana text primary key, fechada_em timestamptz not null default now());
alter table public.ranking_semana_fechada enable row level security;
revoke all on public.ranking_semana_fechada from public, anon, authenticated;

create or replace function public._rk_atual(p_cat text) returns table(code text, nome text, score integer) language sql stable security definer set search_path = public as $$
  select m.code, coalesce(pf.nome, public._rk_nome_publico(fa.aluno)), m.score
  from (select t.code, least(max(t.score), (select l.teto from public.ranking_limite('rk|' || p_cat || '|geral') l))::integer as score
        from (select r.code, r.score from public.ranking_codigo r where r.board = 'rk|' || p_cat || '|geral'
              union all select k.code, k.score from public._rk_calculado(p_cat) k) t
        group by t.code having max(t.score) > 0) m
  left join public.ranking_perfil pf on pf.code = m.code left join public.fig_aluno fa on fa.code = m.code
  where coalesce(pf.aparecer, true) and coalesce(pf.nome, public._rk_nome_publico(fa.aluno)) is not null and public.fig_valido(m.code) is not null
$$;
revoke all on function public._rk_atual(text) from public, anon, authenticated;

-- o que cada um ganhou desde a última sexta (quem chegou depois da foto conta tudo)
create or replace function public._rk_ganho(p_cat text) returns table(code text, nome text, score integer) language sql stable security definer set search_path = public as $$
  select g.code, g.nome, g.ganho from (
    select a.code, a.nome, (a.score - coalesce(f.score, case when fa.primeiro_acesso > (select max(x.tirada_em) from public.ranking_foto x) then 0 else a.score end))::integer as ganho
    from public._rk_atual(p_cat) a left join public.ranking_foto f on f.board = p_cat and f.code = a.code left join public.fig_aluno fa on fa.code = a.code) g
  where g.ganho > 0
$$;
revoke all on function public._rk_ganho(text) from public, anon, authenticated;

create or replace function public._rk_tirar_foto() returns void language plpgsql security definer set search_path = public as $$
declare v_cat text;
begin
  foreach v_cat in array array['estrelas', 'figurinhas', 'mundos'] loop
    delete from public.ranking_foto where board = v_cat;
    insert into public.ranking_foto(board, code, score) select v_cat, a.code, a.score from public._rk_atual(v_cat) a;
  end loop;
end $$;
revoke all on function public._rk_tirar_foto() from public, anon, authenticated;

create or replace function public.ranking_fechar_semana(p_semana text default null) returns integer language plpgsql security definer set search_path = public as $$
declare
  v_sem text := coalesce(p_semana, to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYYMMDD'));
  v_cat text; v_n integer := 0; v_i integer;
begin
  insert into public.ranking_semana_fechada(semana) values (v_sem) on conflict do nothing;
  get diagnostics v_i = row_count; if v_i = 0 then return 0; end if;
  delete from public.ranking_podio where semana = v_sem;
  foreach v_cat in array array['estrelas', 'figurinhas', 'mundos'] loop
    insert into public.ranking_podio(semana, board, posicao, code, score)
    select v_sem, v_cat, row_number() over (order by g.score desc, g.code), g.code, g.score from public._rk_ganho(v_cat) g order by g.score desc, g.code limit 3;
  end loop;
  foreach v_cat in array array['eco', 'paulrush', 'dias'] loop
    insert into public.ranking_podio(semana, board, posicao, code, score)
    select v_sem, v_cat, row_number() over (order by a.score desc, a.code), a.code, a.score from public._rk_atual(v_cat) a order by a.score desc, a.code limit 3;
  end loop;
  foreach v_cat in array array['estrelas', 'eco', 'paulrush', 'dias'] loop
    insert into public.ranking_premio(semana, board, code, score)
    select v_sem, v_cat, x.code, x.score from public.ranking_podio x
    where x.semana = v_sem and x.board = v_cat
      and (v_cat not in ('eco', 'paulrush') or (x.posicao = 1 and x.score > coalesce((select max(p.score) from public.ranking_premio p where p.board = v_cat), 0)))
      and (select count(*) from public.ranking_premio p where p.semana = v_sem and p.code = x.code) < 3
    order by x.posicao limit 1
    on conflict do nothing;
    get diagnostics v_i = row_count; v_n := v_n + v_i;
  end loop;
  perform public._rk_tirar_foto();
  return v_n;
end $$;
revoke all on function public.ranking_fechar_semana(text) from public, anon, authenticated;

create or replace function public._rk_moldura_semana(p_code text) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select (array['ouro', 'prata', 'bronze'])[min(x.posicao)] from public.ranking_podio x
    where x.code = p_code and x.board in ('estrelas', 'figurinhas', 'mundos') and x.semana = (select max(s.semana) from public.ranking_semana_fechada s)), '')
$$;
revoke all on function public._rk_moldura_semana(text) from public, anon, authenticated;

create or replace function public.moldura_da_semana(p_code text) returns text language plpgsql stable security definer set search_path = public as $$
declare c text := public.fig_canon(p_code);
begin
  if c is null or c = '' or public.fig_valido(c) is null then return ''; end if;
  return public._rk_moldura_semana(c);
end $$;
revoke all on function public.moldura_da_semana(text) from public;
grant execute on function public.moldura_da_semana(text) to anon, authenticated;

create or replace function public.ranking_hall(p_code text) returns table(periodo text, board text, posicao integer, nome text, score integer, eu boolean, parcial boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare c text := public.fig_canon(p_code); v_sem text; v_cat text;
begin
  if c is null or c = '' or public.fig_valido(c) is null then return; end if;
  select max(s.semana) into v_sem from public.ranking_semana_fechada s;
  foreach v_cat in array array['estrelas', 'figurinhas', 'mundos'] loop
    return query select 'sempre'::text, v_cat, (row_number() over (order by a.score desc, a.code))::integer, a.nome, a.score, a.code = c, false
      from public._rk_atual(v_cat) a order by a.score desc, a.code limit 3;
    if v_sem is null then
      return query select 'semana'::text, v_cat, (row_number() over (order by g.score desc, g.code))::integer, g.nome, g.score, g.code = c, true
        from public._rk_ganho(v_cat) g order by g.score desc, g.code limit 3;
    else
      return query select 'semana'::text, v_cat, x.posicao::integer, coalesce(pf.nome, public._rk_nome_publico(fa.aluno)), x.score, x.code = c, false
        from public.ranking_podio x left join public.ranking_perfil pf on pf.code = x.code left join public.fig_aluno fa on fa.code = x.code
        where x.semana = v_sem and x.board = v_cat and coalesce(pf.aparecer, true) and public.fig_valido(x.code) is not null order by x.posicao;
    end if;
  end loop;
end $$;
revoke all on function public.ranking_hall(text) from public;
grant execute on function public.ranking_hall(text) to anon, authenticated;

-- há quantas semanas seguidas o atual 1º está no topo (eco e rush)
create or replace function public.ranking_reinado(p_code text, p_board text) returns table(nome text, semanas integer)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare c text := public.fig_canon(p_code); v_code text; v_n integer := 0; r record;
begin
  if c is null or c = '' or public.fig_valido(c) is null or p_board not in ('eco', 'paulrush') then return; end if;
  select a.code into v_code from public._rk_atual(p_board) a order by a.score desc, a.code limit 1; if v_code is null then return; end if;
  for r in select x.code from public.ranking_podio x where x.board = p_board and x.posicao = 1 order by x.semana desc loop
    exit when r.code <> v_code; v_n := v_n + 1;
  end loop;
  return query select a.nome, v_n from public._rk_atual(p_board) a where a.code = v_code and v_n > 0;
end $$;
revoke all on function public.ranking_reinado(text, text) from public;
grant execute on function public.ranking_reinado(text, text) to anon, authenticated;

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
      coalesce(nullif(public._rk_moldura_semana(m.code), ''), (select pm.moldura from public.perfil_moldura pm where pm.code = m.code), '')
    from melhor m left join public.ranking_perfil pf on pf.code = m.code left join public.fig_aluno fa on fa.code = m.code
    where coalesce(pf.aparecer, true) and coalesce(pf.nome, public._rk_nome_publico(fa.aluno)) is not null and public.fig_valido(m.code) is not null
    order by m.score desc, 1 limit 10;
end $$;
revoke all on function public.ranking_top_podio(text, text) from public;
grant execute on function public.ranking_top_podio(text, text) to anon, authenticated;

-- primeira semana começa a contar agora; um só agendamento fecha tudo na sexta
select public._rk_tirar_foto() where not exists (select 1 from public.ranking_foto);
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname in ('beaterista-ranking-sexta-18h', 'beaterista-ranking-podio-18h');
  perform cron.schedule('beaterista-ranking-sexta-18h', '0 21 * * 5', $c$select public.ranking_fechar_semana()$c$);
end $$;
