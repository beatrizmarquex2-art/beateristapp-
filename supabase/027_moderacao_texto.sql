-- MODERAÇÃO DE TEXTO NO SERVIDOR (30/nov/2026) · migração 027 (a 025 é a central de participação e a 026 é o ranking por código, ambas já aplicadas) — NÃO APLICADA: só vale depois que a Bea autorizar rodar no projeto do Beaterista (beaterista-app).
-- Espelha js/palavras-bloqueadas.js: o app já confere no aparelho, aqui o banco recusa o texto mesmo se alguém burlar a tela.
-- Pega palavras com número/símbolo no lugar de letra (p0rra), letras repetidas, espaço ou ponto no meio (p u t a) e as gírias/memes da lista.
-- NÃO bloqueia números de verdade (67 bpm), nomes de artistas ou termos de música. O meme "67" só vale sozinho.
-- Tabelas protegidas por trigger BEFORE INSERT/UPDATE: aluno_visitas.name, ranking_scores.name, presente_leads (nome, instrumento_outro), resgates_print.nome
-- e as etiquetas do perfil dentro de aluno_progresso.dados -> outros -> beaterista-inicio-perfil (i, e, m e as metas personalizadas "c:...").
-- Seguro rodar de novo. Mensagem pro app: "Que tal escolher outras palavras? Queremos manter nosso universo musical agradável para todos."

create or replace function public.texto_adequado(p_texto text) returns boolean
language plpgsql immutable set search_path = public as $$
declare
  n text; palavras text[]; w text; tok text; grudado text; letras text := ''; saida text[] := '{}';
  lista text[] := array[
    'puta','puto','putaria','putinha','putao','porra','caralho','caraio','karalho','carai','krl','cacete','merda','merdinha','bosta','bostinha','foda','fode','foder','fodase','fodido','fodida','fdp','vsf','vtnc','pqp','pnc',
    'cu','cuzao','cuzona','cuzinho','buceta','bct','xoxota','xana','piroca','punheta','boquete','siririca','tomanocu','vaitomanocu',
    'viado','viadinho','bicha','sapatao','traveco','vagabunda','vagabundo','vadia','piranha','arrombado','arrombada','desgraca','desgracado',
    'otario','otaria','idiota','imbecil','retardado','retardada','mongol','babaca','escroto','escrota','burro','burra','estupido','estupida','trouxa','corno','cornudo','cretino','cretina','demente','debil','lazarento','nojento','mulambo',
    'sexo','sexy','porno','pornografia','nude','nudes','tesao','transar','estupro','estuprador','pedofilo','pedofilia',
    'nazista','nazismo','hitler','racista','crioulo','suicidio','suicida','cocaina','maconha','heroina',
    'sixseven','seissete','aura','farmaaura','farmador','farmadora','farmar','farmando','farmei','sigma','skibidi','gyatt','gyat','rizz','mewing','brainrot','cringe','cringy','ohio',
    'fuck','fucking','shit','bitch','dick','pussy','cunt','asshole','nigger','nigga','faggot','porn','sex'];
begin
  if p_texto is null or btrim(p_texto) = '' then return true; end if;
  if p_texto ~ '^\s*6\s*[-.,_ ]?\s*7\s*$' then return false; end if;                 -- o meme "67" sozinho
  n := lower(translate(p_texto, 'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn'));
  n := translate(n, '013457@$!|8', 'oieastaasib');                                     -- número/símbolo no lugar de letra
  palavras := regexp_split_to_array(regexp_replace(n, '[^a-z]+', ' ', 'g'), '\s+');
  foreach tok in array palavras loop
    if tok = '' then continue; end if;
    if length(tok) = 1 then letras := letras || tok; else if letras <> '' then saida := saida || letras; letras := ''; end if; saida := saida || tok; end if;
  end loop;
  if letras <> '' then saida := saida || letras; end if;                              -- letras soltas seguidas (p u t a) viram uma palavra
  foreach tok in array saida loop
    if tok = any (lista) or regexp_replace(tok, '(.)\1+', '\1', 'g') = any (lista) then return false; end if;
  end loop;
  grudado := regexp_replace(regexp_replace(n, '[^a-z]+', '', 'g'), '(.)\1+', '\1', 'g');
  foreach w in array lista loop
    if length(w) >= 5 and position(regexp_replace(w, '(.)\1+', '\1', 'g') in grudado) > 0 then return false; end if;
  end loop;
  return true;
end $$;

-- auto-teste: se algum caso falhar, a migração inteira é desfeita (nada fica pela metade)
do $$ begin
  assert not public.texto_adequado('p0rra'), 'p0rra'; assert not public.texto_adequado('p u t a'), 'p u t a'; assert not public.texto_adequado('cringe'), 'cringe';
  assert not public.texto_adequado('67'), '67'; assert not public.texto_adequado('farmar pontos'), 'farmar';
  assert public.texto_adequado('67 bpm'), '67 bpm'; assert public.texto_adequado('compasso 6/7'), '6/7'; assert public.texto_adequado('Paranoid'), 'Paranoid';
  assert public.texto_adequado('Black Sabbath'), 'Black Sabbath'; assert public.texto_adequado('Pantera'), 'Pantera'; assert public.texto_adequado('tocar na formatura'), 'formatura';
end $$;

create or replace function public._texto_exige(p text) returns void language plpgsql set search_path = public as $$
begin if not public.texto_adequado(p) then raise exception 'texto_inadequado' using errcode = 'P0001', hint = 'Que tal escolher outras palavras? Queremos manter nosso universo musical agradável para todos.'; end if; end $$;

create or replace function public.trg_texto_nome() returns trigger language plpgsql set search_path = public as $$
declare v text;
begin
  v := case tg_table_name when 'aluno_visitas' then new.name when 'ranking_scores' then new.name when 'resgates_print' then new.nome when 'presente_leads' then new.nome || ' ' || coalesce(new.instrumento_outro, '') else null end;
  perform public._texto_exige(v); return new;
end $$;
do $$ declare t text; c text; begin
  foreach t in array array['aluno_visitas', 'ranking_scores', 'resgates_print', 'presente_leads'] loop
    execute format('drop trigger if exists trg_texto_nome on public.%I', t);
    execute format('create trigger trg_texto_nome before insert or update on public.%I for each row execute function public.trg_texto_nome()', t);
  end loop;
end $$;

-- etiquetas e metas do perfil dentro do progresso do aluno
create or replace function public.trg_texto_perfil() returns trigger language plpgsql set search_path = public as $$
declare p jsonb := new.dados -> 'outros' -> 'beaterista-inicio-perfil'; g jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return new; end if;
  perform public._texto_exige(coalesce(p ->> 'i', '') || ' ' || coalesce(p ->> 'e', '') || ' ' || coalesce(p ->> 'm', ''));
  if jsonb_typeof(p -> 'g') = 'array' then
    for g in select * from jsonb_array_elements(p -> 'g') loop
      if jsonb_typeof(g) = 'string' and (g #>> '{}') like 'c:%' then perform public._texto_exige(substr(g #>> '{}', 3)); end if;
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists trg_texto_perfil on public.aluno_progresso;
create trigger trg_texto_perfil before insert or update of dados on public.aluno_progresso for each row execute function public.trg_texto_perfil();
