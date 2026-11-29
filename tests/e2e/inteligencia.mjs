// E2E do painel "Inteligência Beaterista" (app da Bea): o app de verdade + as funções SQL de verdade (Postgres local descartável; NUNCA o Supabase de produção).
// Precisa do Postgres local com supabase/tests/025_stubs_locais.sql + 025_central_participacao.sql carregados (veja supabase/tests/e2e/LEIAME.md) e do pacote `pg` em /tmp/pgshim.
import { createRequire } from 'node:module';
import { serve, launch, fakeLogin, sleep, check, done } from './harness.mjs';
const { Client } = createRequire('/tmp/pgshim/node_modules/')('pg');
const pg = new Client({ host: '/tmp/pgt', port: 5544, user: 'postgres', database: 't' }); await pg.connect();
await pg.query(`truncate public.cp_pesquisas, public.cp_giros, public.cp_depoimentos, public.cp_dep_reservas, public.cp_votos, public.cp_pedidos, public.cp_artistas_pedidos, public.cp_artistas_alias, public.cp_artistas, public.cp_falhas restart identity cascade; delete from public.alunos_codigos;
  insert into public.alunos_codigos(code, nome, ativo, categoria) values ('ANA001','Ana',true,'aluno'),('BIA002','Bia',true,'amigo'),('CAI003','Caio',true,'aluno');`);
let filaA = Promise.resolve(); const anon = (fn, args) => (filaA = filaA.then(() => anon1(fn, args), () => anon1(fn, args)));
const anon1 = async (fn, args) => { await pg.query('begin'); await pg.query('set local role anon'); const n = Object.keys(args); const r = await pg.query(`select public.${fn}(${n.map((k, i) => `${k} => $${i + 1}`).join(',')}) r`, n.map((k) => (args[k] && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))); await pg.query('commit'); return r.rows[0].r; };
await anon('cp_pesquisa_enviar', { p_code: 'ANA001', p_nota: 5, p_jogo: 'Paul Rush', p_aprendendo: 'sim', p_instrumento: 'bateria', p_nps: 10, p_melhorar: 'mais fases', p_conteudo: null, p_curso: 'bateria' });
await anon('cp_pesquisa_enviar', { p_code: 'BIA002', p_nota: 2, p_jogo: 'Uno Musical', p_aprendendo: 'mais-ou-menos', p_instrumento: 'teclado', p_nps: 4, p_melhorar: 'travou muito', p_conteudo: 'músicas do Queen', p_curso: null });
await anon('cp_pesquisa_enviar', { p_code: 'CAI003', p_nota: 4, p_jogo: 'Paul Rush', p_aprendendo: 'sim', p_instrumento: 'violão', p_nps: 9, p_melhorar: null, p_conteudo: null, p_curso: null });
const dep = await anon('cp_dep_enviar', { p_code: 'ANA001', p_tipo: 'texto', p_texto: 'Adoro o Play, aprendi muito com o Paul Rush!', p_resp: {}, p_path: null, p_bytes: null, p_menor: false, p_resp_nome: null, p_resp_contato: null });
await anon('cp_dep_autorizar', { p_code: 'ANA001', p_id: dep.id, p_autoriza: true });
const depM = await anon('cp_dep_enviar', { p_code: 'BIA002', p_tipo: 'texto', p_texto: 'Sou menor, mas amo o jogo de ritmo.', p_resp: {}, p_path: null, p_bytes: null, p_menor: true, p_resp_nome: 'Marta', p_resp_contato: 'marta@exemplo.com' });
await anon('cp_dep_autorizar', { p_code: 'BIA002', p_id: depM.id, p_autoriza: true });
await anon('cp_pedido_enviar', { p_code: 'ANA001', p_categoria: 'novo-jogo', p_titulo: 'Jogo de baixo', p_descricao: 'quero tocar baixo' }); await anon('cp_pedido_enviar', { p_code: 'BIA002', p_categoria: 'bug', p_titulo: 'Erro no Uno', p_descricao: null });
await anon('cp_artista_pedir', { p_code: 'ANA001', p_nome: 'The Beatles', p_musica: null, p_jogo: null, p_comentario: null }); await anon('cp_artista_pedir', { p_code: 'BIA002', p_nome: 'beatles', p_musica: null, p_jogo: null, p_comentario: null }); await anon('cp_artista_pedir', { p_code: 'CAI003', p_nome: 'Queen', p_musica: null, p_jogo: null, p_comentario: null });
const g = (await pg.query("select id from cp_giros where code='ANA001' and tipo='pesquisa'")).rows[0]; await anon('cp_giro_abrir', { p_code: 'ANA001', p_id: g.id });

let email = 'bea@exemplo.com'; // quem "está logado" nas chamadas da professora
let fila = Promise.resolve(); const admin = (fn, args) => (fila = fila.then(() => admin1(fn, args), () => admin1(fn, args)));
async function admin1(fn, args) { const n = Object.keys(args || {}); await pg.query('begin'); try { await pg.query('set local role authenticated'); await pg.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ email })]); const r = await pg.query(`select * from public.${fn}(${n.map((k, i) => `${k} => $${i + 1}`).join(',')})`, n.map((k) => args[k])); await pg.query('commit'); return { ok: true, rows: r.rows }; } catch (e) { await pg.query('rollback'); return { ok: false, msg: e.message }; } }
const { srv, url } = await serve(); const { browser, ctx } = await launch({ viewport: { width: 390, height: 844 }, isMobile: false, hasTouch: false });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await fakeLogin(ctx, page, url);
const chamadas = [];
await ctx.route(/\/rest\/v1\/rpc\/cp_admin_/, async (route) => {
  const fn = route.request().url().split('/rpc/')[1]; let a = {}; try { a = JSON.parse(route.request().postData() || '{}'); } catch { /* ok */ } chamadas.push(fn);
  const r = await admin(fn, a); if (!r.ok) return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: r.msg }) });
  // funções que retornam jsonb vêm como 1 linha/1 coluna; as que retornam tabela, várias linhas
  const linhas = r.rows; const body = linhas.length === 1 && Object.keys(linhas[0]).length === 1 && typeof Object.values(linhas[0])[0] === 'object' && !Array.isArray(Object.values(linhas[0])[0]) && /resumo|dep_publicar|verificar|arquivo_apagado|pedido_status|artista_status|juntar/.test(fn) ? Object.values(linhas[0])[0] : linhas;
  return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
});

await page.goto(`${url}/index.html#/inteligencia`); await sleep(2800);
const txt = () => page.evaluate(() => document.querySelector('#view').innerText.replace(/\s+/g, ' '));
let t = await txt();
check('abre a Inteligência Beaterista (rota + menu)', /Inteligência Beaterista/i.test(t));
check('resumo: satisfação média 3,67 / 5, 3 respostas', /3,67 \/ 5/.test(t) && /3 respostas/.test(t), t.slice(0, 200));
check('resumo: NPS = 33 (2 promotores, 1 detrator, 3 respostas)', /NPS\s*33/.test(t), (t.match(/NPS[^a-z]*\d+/i) || [])[0]);
check('resumo: aprendizado 67% sim · 33% mais ou menos', /67% sim/.test(t) && /33% mais ou menos/.test(t));
check('resumo: jogos favoritos (Paul Rush 2) e instrumentos', /Paul Rush/.test(t) && /bateria/.test(t) && /teclado/.test(t));
check('resumo: "The Beatles" e "beatles" aparecem como UM artista (2 pedidos)', /The Beatles/.test(t) && !/\bbeatles\b.*\bbeatles\b/.test(t.replace(/The Beatles/g, 'X')));
check('resumo: giros distribuídos (3 de pesquisa + 2 de depoimento = 5)', /giros distribuídos\s*5/i.test(t), (t.match(/giros distribuídos[^a-z]*\d+/i) || [])[0]);
await page.screenshot({ path: `${process.env.SHOTS || '/tmp'}/in-1-resumo.png`, fullPage: true });
// filtro por modalidade
await page.selectOption('select[aria-label="modalidade de acesso"]', 'amigo'); await sleep(1500); t = await txt(); check('filtro por modalidade (amigo): 1 resposta, nota 2 / 5', /2 \/ 5/.test(t) && /1 resposta/.test(t));
await page.selectOption('select[aria-label="modalidade de acesso"]', ''); await sleep(1200);
await page.selectOption('select[aria-label="curso"]', 'bateria'); await sleep(1500); t = await txt(); check('filtro por curso (bateria): 1 resposta', /1 resposta/.test(t)); await page.selectOption('select[aria-label="curso"]', ''); await sleep(1000);
await page.selectOption('select[aria-label="período"]', '0'); await sleep(1200);
// Pesquisas: buscar + CSV
await page.click('.in-aba:has-text("Pesquisas")'); await sleep(400); t = await txt(); check('pesquisas: lista as 3 respostas com o código', /código ANA001/.test(t) && /código BIA002/.test(t));
await page.fill('input[aria-label="buscar"]', 'queen'); await sleep(300); check('pesquisas: busca (sem acento/maiúscula)', /código BIA002/.test(await txt()) && !/código ANA001/.test(await txt())); await page.fill('input[aria-label="buscar"]', '');
await page.evaluate(() => { window.__csv = null; const o = URL.createObjectURL; URL.createObjectURL = (b) => { b.text().then((x) => { window.__csv = x; }); return o.call(URL, b); }; });
await page.click('button:has-text("exportar CSV")'); await sleep(600); const csv1 = await page.evaluate(() => window.__csv);
check('pesquisas: exporta CSV com cabeçalho e 3 linhas', !!csv1 && csv1.startsWith('data;código;modalidade') && csv1.trim().split('\r\n').length === 4, (csv1 || '').slice(0, 90));
// Depoimentos: publicar
await page.click('.in-aba:has-text("Depoimentos")'); await sleep(500); t = await txt();
check('depoimentos: mostra os 2; o do menor mostra o responsável e "não verificado"', /Adoro o Play/.test(t) && /MENOR/.test(t) && /Marta/.test(t) && /não verificado/.test(t));
const botoes = await page.$$eval('.in-item', (els) => els.map((e) => [e.innerText.slice(0, 40), !!e.querySelector('button.primary:not([disabled])')]));
check('depoimentos: "publicar" liga só pra quem autorizou', botoes.every(([, ativo]) => ativo === true), JSON.stringify(botoes));
await page.screenshot({ path: `${process.env.SHOTS || '/tmp'}/in-2-depoimentos.png`, fullPage: true });
await page.evaluate(() => { const art = [...document.querySelectorAll('.in-item')].find((e) => /Marta/.test(e.innerText)); art.querySelector('button.primary').click(); }); await sleep(1200);
check('menor sem responsável verificado: o banco RECUSA publicar', (await pg.query("select status from cp_depoimentos where responsavel_nome='Marta'")).rows[0].status !== 'publicado');
await page.evaluate(() => { const art = [...document.querySelectorAll('.in-item')].find((e) => /Marta/.test(e.innerText)); [...art.querySelectorAll('button')].find((b) => /responsável verificado/.test(b.textContent)).click(); }); await sleep(1500);
await page.evaluate(() => { const art = [...document.querySelectorAll('.in-item')].find((e) => /Marta/.test(e.innerText)); art.querySelector('button.primary').click(); }); await sleep(1500);
check('verificado + autorizado: publica o depoimento do menor', (await pg.query("select status from cp_depoimentos where responsavel_nome='Marta'")).rows[0].status === 'publicado');
await page.evaluate(() => { const art = [...document.querySelectorAll('.in-item')].find((e) => /Adoro o Play/.test(e.innerText)); art.querySelector('input[aria-label="nome exibido"]').value = 'Ana'; art.querySelector('button.primary').click(); }); await sleep(1500);
const pubs = await anon('cp_dep_publicos', {}); check('página pública: os 2 publicados, sem código nem contato', pubs.length === 2 && !JSON.stringify(pubs).match(/ANA001|BIA002|marta@|exemplo/));
await page.evaluate(() => { const art = [...document.querySelectorAll('.in-item')].find((e) => /Adoro o Play/.test(e.innerText)); [...art.querySelectorAll('button')].find((b) => /retirar do ar/.test(b.textContent)).click(); }); await sleep(1500);
check('retirar do ar tira da página pública', (await anon('cp_dep_publicos', {})).length === 1);
// Pedidos: status
await page.click('.in-aba:has-text("Pedidos")'); await sleep(500); await page.selectOption('.in-item:has-text("Jogo de baixo") select', 'planejado'); await sleep(1500);
check('pedidos: Bea muda o status e o aluno vê', (await pg.query("select status from cp_pedidos where titulo='Jogo de baixo'")).rows[0].status === 'planejado' && (await anon('cp_pedidos_lista', { p_code: 'BIA002' })).pedidos.some((p) => p.titulo === 'Jogo de baixo' && p.status === 'planejado'));
await page.click('.in-item:has-text("Erro no Uno") button:has-text("esconder")'); await sleep(1500); check('pedidos: esconder tira da lista dos alunos', !(await anon('cp_pedidos_lista', { p_code: 'BIA002' })).pedidos.some((p) => p.titulo === 'Erro no Uno'));
// Artistas: adicionar
await page.click('.in-aba:has-text("Artistas")'); await sleep(500); await page.click('.in-item:has-text("The Beatles") button:has-text("marcar como adicionado")'); await sleep(1500);
check('artistas: "adicionado" aparece pros alunos em "chegaram ao Play"', (await anon('cp_artistas_lista', { p_code: 'ANA001' })).adicionados.some((a) => a.nome === 'The Beatles'));
await page.screenshot({ path: `${process.env.SHOTS || '/tmp'}/in-3-artistas.png`, fullPage: true });
// Permissão: quem não é da Bea NÃO vê nada
email = 'intruso@exemplo.com'; await page.goto('about:blank'); await page.goto(`${url}/index.html#/inteligencia`); await sleep(3000); t = await txt();
check('intruso (outra conta logada): não vê dados, só aviso de permissão', !/Adoro o Play|código ANA001/.test(t) && /sem permissão/.test(t), t.slice(0, 160));
check('nenhum erro de script', errs.length === 0, errs.slice(0, 2).join(' | '));
await browser.close(); srv.close(); await pg.end(); process.exit(done() ? 1 : 0);
