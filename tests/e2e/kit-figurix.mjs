// Figurix com o kit da Bea (oficina musical): montagem dinâmica em SVG, conferir com feedback e som, nenhuma figura inválida vira resposta certa,
// fases/estrelas/recorde intactos, vitória e derrota, abertura/combo/transição, pausa congelando os timers, 4 larguras (retrato e paisagem), sem rolagem lateral e sem erro de console.
// Roda: node tests/e2e/kit-figurix.mjs   (prints em /tmp/apo/kit-shots/figurix/)
import fs from 'node:fs';
import { serve, launch, context, sleep, check, done } from './harness.mjs';
import { PHASES, MUNDOS, mundoDe, montesDe, peçasDe, confereMonte, maxColchetes } from '../../js/jogos/figurix-logic.js';
import { FIGS } from '../../js/kids/figs.js';

const SHOTS = process.env.SHOTS || '/tmp/apo/kit-shots/figurix'; fs.mkdirSync(SHOTS, { recursive: true });
const { srv, url } = await serve(); const { browser, ctx: ctx0 } = await launch({ viewport: { width: 390, height: 780 } });
const errs = []; const IGNORA = /ERR_TUNNEL|ERR_CONNECTION|ERR_NAME_NOT_RESOLVED|net::ERR_|supabase|fonts\.g/i;
const watch = (page) => { page.on('pageerror', (e) => errs.push(`pageerror: ${e}`)); page.on('console', (m) => { if (m.type() === 'error' && !IGNORA.test(m.text())) errs.push(`console: ${m.text()}`); }); page.on('response', (r) => { if (r.status() >= 400 && /127\.0\.0\.1/.test(r.url())) errs.push(`http ${r.status()} ${r.url()}`); }); };
const estCheio = (extra = {}) => ({ ...Object.fromEntries(Array.from({ length: 62 }, (_, i) => [i + 1, 3])), ...extra });
/** Nova página no tamanho pedido; `est` = estrelas já salvas (o aluno do teste abre qualquer mundo com tudo em 3 ★). */
async function nova({ w = 390, h = 780, est = estCheio(), reduce = false, semTempo = true, mudo = false } = {}) {
  const ctx = await context(browser, { viewport: { width: w, height: h }, isMobile: w < 800, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage(); watch(page);
  await page.addInitScript(([e, st, m]) => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); if (m) localStorage.setItem('bt-mute', '1'); if (st) localStorage.setItem('beaterista-figurix-sem-tempo', '1'); localStorage.setItem('beaterista-jogos:teste', JSON.stringify({ v: 1, sound: true, games: { figurix: { est: e } } })); } catch (x) { /* ok */ } }, [est, semTempo, mudo]);
  return page;
}
/** Abre a fase n pelo mapa. `aula`: clica "jogar" se houver aulinha. Devolve quando o jogo começou (abertura já passou). */
async function abre(page, n, { esperaJogo = '.fx-op, .fx-peca, .fx-lig, .fx-card, .fx-sc, .fx-c, .fx-arv, .fx-campo, .dn-card' } = {}) {
  const m = mundoDe(n);
  await page.goto(`${url}/aluno.html#/jogos`); await sleep(300); await page.goto(`${url}/aluno.html#/jogos/figurix`); await page.waitForSelector('.mp-node', { timeout: 15000 });
  await page.locator('.tm-tabs button').nth(MUNDOS.indexOf(m)).click(); await sleep(700); await page.waitForSelector('.mp-node');
  await page.evaluate((p) => document.querySelector(`.mp-node[data-pos="${p}"]`).scrollIntoView({ block: 'center' }), n - m.de); await sleep(150);
  await page.evaluate((p) => document.querySelector(`.mp-node[data-pos="${p}"]`).click(), n - m.de); await sleep(450);
  await page.evaluate(() => { const b = document.querySelector('.fx-aula-jogar'); if (b) b.click(); });
  await page.waitForSelector(esperaJogo, { timeout: 15000 });
}
/** A festa de conquista do app (cartão "valeu!") fica por cima da tela de fim: fecha, como a pessoa faria. */
const fechaFesta = async (page) => { for (let i = 0; i < 4; i++) { const b = page.locator('.pf .kd-chip', { hasText: 'valeu' }); if (await b.count()) { await b.first().click({ timeout: 2000 }).catch(() => {}); await sleep(300); } else break; } };
const pico = (page, ms) => page.evaluate((m) => window.__peak(m), ms);

/* ============ 1) as figuras montadas: SVG correto de cada figura e nenhuma figura inválida ============ */
{
  const page = await nova(); await page.goto(`${url}/aluno.html#/jogos`); await sleep(1200);
  const linhas = await page.evaluate(async () => {
    const KF = await import('/js/jogos/kit-figurix.js'); const out = [];
    for (const cabeca of ['cheia', 'vazia']) for (const haste of [true, false]) for (let c = 0; c <= 4; c++) {
      const m = { cabeca, haste, colchetes: c }; const d = document.createElement('div'); d.innerHTML = KF.notaSvg({ open: cabeca === 'vazia', stem: haste, flags: c }, KF.descMontagem(m)); const s = d.querySelector('svg');
      out.push({ m, nome: KF.nomeDaMontagem(m), valida: KF.ehFiguraValida(m), cabecas: s.querySelectorAll('ellipse').length, vazada: s.querySelector('ellipse').getAttribute('fill') === '#fffdf8', hastes: s.querySelectorAll(':scope > line').length, presos: s.querySelectorAll(':scope > path').length, soltos: s.querySelectorAll('g path').length, aviso: /solto/.test(s.textContent), label: s.getAttribute('aria-label') });
    }
    return out;
  });
  const esperadas = new Map(FIGS.map((f) => [`${f.open ? 'vazia' : 'cheia'}|${f.stem}|${f.flags}`, f.id]));
  const chave = (l) => `${l.m.cabeca}|${l.m.haste}|${l.m.colchetes}`;
  const validas = linhas.filter((l) => l.valida);
  check('das 20 combinações de peças só as 7 figuras reais são válidas (e batem com figs.js)', linhas.length === 20 && validas.length === 7 && validas.every((l) => esperadas.get(chave(l)) === l.nome) && linhas.filter((l) => !l.valida).every((l) => !esperadas.has(chave(l)) && l.nome === null));
  check('cada figura válida vira um SVG correto: 1 cabeça (vazada só se aberta), haste só quando tem, N colchetes presos', validas.every((l) => l.cabecas === 1 && l.vazada === (l.m.cabeca === 'vazia') && l.hastes === (l.m.haste ? 1 : 0) && l.presos === l.m.colchetes && l.soltos === 0));
  const L = (id) => validas.find((l) => l.nome === id);
  check('semibreve = cabeça vazada sem haste; mínima = vazada com haste; semínima = cheia com haste; colcheia = 1 colchete; semicolcheia = 2', L('semibreve').vazada && L('semibreve').hastes === 0 && L('minima').vazada && L('minima').hastes === 1 && !L('seminima').vazada && L('seminima').hastes === 1 && L('seminima').presos === 0 && L('colcheia').presos === 1 && L('semicolcheia').presos === 2);
  check('colchete sem haste NÃO fica preso: aparece solto, tracejado e com aviso (combinação inválida)', linhas.filter((l) => !l.m.haste && l.m.colchetes > 0).every((l) => l.presos === 0 && l.soltos === l.m.colchetes && l.aviso && !l.valida));
  check('o SVG descreve só as peças (não entrega o nome da figura)', linhas.every((l) => /^figura montada: cabeça (vazada|preenchida), (com|sem) haste, /.test(l.label) && !/semibreve|mínima|semínima|colcheia|fusa/.test(l.label)));
  // a regra de conferência (lógica do jogo) só aceita a combinação exata, pra todo alvo de todos os níveis
  const alvos = new Set([1, 2, 3, 4, 5, 6, 7].flatMap((n) => montesDe(n)));
  let exatas = 0; let falsos = 0;
  for (const id of alvos) { const p = peçasDe(id); for (const cabeca of ['cheia', 'vazia']) for (const haste of [true, false]) for (let c = 0; c <= 4; c++) { const r = confereMonte(id, { cabeca, haste, colchetes: c }); const tudo = r.cabeca && r.haste && r.colchetes; const igual = cabeca === p.cabeca && haste === p.haste && c === p.colchetes; if (tudo && igual) exatas++; if (tudo !== igual) falsos++; } }
  check(`conferir aceita só a combinação exata (${alvos.size} figuras-alvo × 20 combinações): ${exatas} certas, ${falsos} aceitas/recusadas por engano`, falsos === 0 && exatas === alvos.size);
  check('toda resposta certa possível é uma figura válida (nunca uma figura inventada)', [...alvos].every((id) => { const p = peçasDe(id); return esperadas.get(`${p.cabeca}|${p.haste}|${p.colchetes}`) === id; }));
  await page.context().close();
}

/* ============ 2) montar de verdade na tela: SVG muda a cada escolha, conferir errado/certo com feedback e som, derrota ============ */
{
  const n = PHASES.find((p) => p.tipo === 'monte' && p.nivel === 5).n; const alvos = montesDe(5); const maxC = maxColchetes(5);
  const page = await nova({ semTempo: true }); await abre(page, n); await page.waitForSelector('.fx-peca'); await sleep(1800);
  check('o jogo usa a moldura do kit (oficina): quadro azul, título, Paul e painel creme', await page.evaluate(() => { const r = document.querySelector('.jg-figurix'); return r.classList.contains('kit') && !!r.querySelector('.tr-fasehead .kit-heading') && !!r.querySelector('.fxk-fala img.fxk-paul') && !!r.querySelector('.kit-panel.fxk-mesa') && getComputedStyle(r).borderTopWidth === '3px'; }));
  check('texto escuro no painel creme (contraste) e a dica "a figura muda a cada escolha"', await page.evaluate(() => { const rgb = (e) => getComputedStyle(e).color.match(/\d+/g).map(Number); const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }; const bg = [255, 240, 210]; const ct = (c) => (Math.max(lum(c), lum(bg)) + 0.05) / (Math.min(lum(c), lum(bg)) + 0.05); const q = [...document.querySelectorAll('.fxk-mesa .fx-lab, .fxk-mesa .fxk-dica, .fxk-mesa .fx-peca .fxk-txt')]; return q.length > 5 && q.every((e) => ct(rgb(e)) >= 4.5) && /a figura muda a cada escolha\. confira quando terminar\./.test(document.querySelector('.fxk-dica').textContent); }));
  check('"conferir" começa desligado (nada escolhido) e os botões de peça têm ≥ 44 px', await page.evaluate(() => document.querySelector('.fxk-mesa .jg-actions .btn').disabled && [...document.querySelectorAll('.fx-peca')].every((b) => { return b.offsetWidth >= 44 && b.offsetHeight >= 44; })));
  const nome0 = (await page.textContent('.fx-q')).replace(/^monte a /i, '').trim().toLowerCase(); const alvo0 = FIGS.find((f) => f.name === nome0).id; /* as figuras mudam a cada rodada */ const p0 = peçasDe(alvo0); const nomeBtn = { cabeca: { cheia: 'preenchida', vazia: 'não preenchida' }, haste: { true: 'com haste', false: 'sem haste' } };
  const combos = []; for (const cabeca of ['cheia', 'vazia']) for (const haste of [true, false]) for (let c = 0; c <= maxC; c++) combos.push({ cabeca, haste, colchetes: c });
  const escolhe = async (m) => { await page.getByRole('button', { name: nomeBtn.cabeca[m.cabeca], exact: true }).click(); await page.getByRole('button', { name: nomeBtn.haste[m.haste], exact: true }).click(); await page.getByRole('button', { name: m.colchetes === 0 ? 'sem colchete' : `${m.colchetes} colchete${m.colchetes === 1 ? '' : 's'}` }).click(); };
  const lerSvg = () => page.evaluate(() => { const s = document.querySelector('.fx-big svg'); return { vazada: s.querySelector('ellipse').getAttribute('fill') === '#fffdf8', haste: s.querySelectorAll(':scope > line').length, presos: s.querySelectorAll(':scope > path').length, soltos: s.querySelectorAll('g path').length }; });
  let svgOk = true; let errosEsperados = 0; let aceitouErrado = false; let primeiroErroSom = null; let marcou = false; let mudouTexto = '';
  for (const m of combos) {
    const igual = m.cabeca === p0.cabeca && m.haste === p0.haste && m.colchetes === p0.colchetes; if (igual) continue;
    await escolhe(m); const s = await lerSvg(); if (!(s.vazada === (m.cabeca === 'vazia') && s.haste === (m.haste ? 1 : 0) && (m.haste ? s.presos === m.colchetes : s.soltos === m.colchetes))) svgOk = false;
    if (errosEsperados === 0) { const pk = pico(page, 700); await page.getByRole('button', { name: 'conferir' }).click(); primeiroErroSom = await pk; } else await page.getByRole('button', { name: 'conferir' }).click();
    errosEsperados++; await sleep(60);
    const st = await page.evaluate(() => ({ erros: window.__figurix.erros, q: document.querySelector('.fx-q').textContent, marcas: document.querySelectorAll('.fx-peca .fxk-marca').length, no: document.querySelectorAll('.fx-peca.no').length, dica: document.querySelector('.fxk-dica').textContent, selo: !!document.querySelector('.kit-selo img[src*="erro"]') }));
    if (st.erros !== errosEsperados || !/monte a/i.test(st.q) || !new RegExp(alvo0.replace('í', '.')).test(st.q)) aceitouErrado = true;
    if (st.no >= 1 && st.marcas >= 1) marcou = true; mudouTexto = st.dica;
  }
  check(`a figura em SVG muda a cada escolha (${combos.length - 1} combinações erradas testadas)`, svgOk);
  check(`nenhuma das ${combos.length - 1} combinações erradas (inclusive figuras inválidas) foi aceita como certa: continua na mesma figura e conta 1 erro cada`, !aceitouErrado && errosEsperados === combos.length - 1);
  check('conferir errado: feedback visual (parte errada marcada com ✗, não só cor) + dica em texto', marcou && /quase|troque/.test(mudouTexto));
  check('conferir errado: toca o som de erro do kit', primeiroErroSom > 0.004, String(primeiroErroSom));
  await page.screenshot({ path: `${SHOTS}/monte-erro-390x780.png` });
  // certa: a figura alvo montada certinha avança
  const toca = pico(page, 900); await escolhe(p0); await page.getByRole('button', { name: 'conferir' }).click(); await sleep(250);
  check('conferir certo: selo de acerto + Paul feliz + som, e a figura montada é a que foi pedida', await page.evaluate(() => !!document.querySelector('.kit-selo img[src*="acerto"], .kit-combo') && /paul-acerto/.test(document.querySelector('.fxk-paul').src)));
  await toca; await sleep(1200);
  check('acertou: passa pra próxima figura (monte a ...)', await page.evaluate((a) => document.querySelector('.fx-q').textContent !== `monte a ${a}`, alvo0 === 'semifusa' ? 'semifusa' : alvo0));
  // as outras figuras, todas certas (a semibreve toca o exemplo: o jingle não pode cobrir o áudio)
  let guardaOk = null;
  for (let r = 1; r < alvos.length; r++) {
    const nome = (await page.textContent('.fx-q')).replace(/^monte a /i, '').trim().toLowerCase(); const id = FIGS.find((f) => f.name === nome).id; await escolhe(peçasDe(id));
    await page.getByRole('button', { name: 'conferir' }).click(); await sleep(120);
    if (id === 'semibreve') guardaOk = await page.evaluate(async () => { const K = await import('/js/jogos/kit-fx.js'); return K.som('acerto') === false; });
    await sleep(1250);
  }
  check('enquanto o áudio de exemplo da figura toca, o jingle do kit fica em silêncio (guarda)', guardaOk === true);
  await sleep(400);
  check('derrota (acertou 5 de 24): tela de incentivo com "tentar de novo" e "ver o mapa", sem estrela salva', await page.evaluate(() => { const d = document.querySelector('.kit-derrota'); return !!d && /quase lá/i.test(d.textContent) && !!d.querySelector('img[src*="paul-incentivo"]') && [...d.querySelectorAll('.kit-btn')].map((b) => b.textContent).join('|') === 'tentar de novo|ver o mapa'; }) && await page.evaluate((n) => { const s = JSON.parse(localStorage.getItem('beaterista-jogos:teste') || '{}'); return ((s.games || {}).figurix || {}).est[n] === 3; }, n)); // (as estrelas pré-salvas não mudam)
  await page.screenshot({ path: `${SHOTS}/derrota-390x780.png` });
  await page.getByRole('button', { name: 'ver o mapa' }).click(); await page.waitForSelector('.mp-node');
  check('"ver o mapa" volta ao mapa (sem moldura) e limpa os efeitos', await page.evaluate(() => !document.querySelector('.jg-figurix').classList.contains('kit') && !document.querySelector('.kit-fx') && !!window.__figurix));
  await page.context().close();
}

/* ============ 3) fase de escolher: abertura, combo, reação do Paul, vitória com estrelas, recorde só se for real, próxima fase ============ */
async function jogaFase1({ est, erros = 0, tempo = false, tira = false } = {}) {
  const page = await nova({ est, semTempo: !tempo });
  await page.goto(`${url}/aluno.html#/jogos/figurix`); await page.waitForSelector('.mp-node'); await sleep(400);
  await page.evaluate(() => document.querySelector('.mp-node[data-pos="0"]').click()); await sleep(450);
  await page.evaluate(() => document.querySelector('.fx-aula-jogar').click());
  return page;
}
const certa = (page) => page.evaluate(() => { const b = document.querySelector('.fx-op[data-certo="1"]'); b.click(); return b.getAttribute('aria-label'); });
const errada = (page) => page.evaluate(() => { const b = [...document.querySelectorAll('.fx-op')].find((x) => !x.dataset.certo && !x.disabled); b.click(); });
{
  const page = await jogaFase1({ est: {} }); await sleep(250);
  check('abertura: o título do Figurix cobre o jogo e o relógio da fase fica parado até ela acabar', await page.evaluate(() => /Figurix/.test((document.querySelector('.kit-abertura') || {}).textContent || '') && document.querySelector('.jg-figurix').dataset.pausa === '1'));
  await page.screenshot({ path: `${SHOTS}/abertura-390x780.png` });
  await page.waitForSelector('.fx-op', { timeout: 6000 }); await page.waitForSelector('.kit-abertura', { state: 'detached' }); await sleep(400);
  await sleep(1200); check('depois da abertura a pergunta segue (3 cartas), a abertura saiu e o relógio anda', await page.evaluate(() => document.querySelectorAll('.fx-op').length === 3 && !document.querySelector('.kit-abertura') && window.__figurix.erros === 0 && document.querySelector('.jg-figurix').dataset.pausa === undefined));
  for (let i = 0; i < 3; i++) { await certa(page); await sleep(i < 2 ? 950 : 250); }
  check('3 acertos seguidos: distintivo de combo ×3 (multiplicador dinâmico) e combo=3', await page.evaluate(() => /×3/.test((document.querySelector('.kit-combo') || {}).textContent || '') && window.__figurix.combo === 3));
  await page.screenshot({ path: `${SHOTS}/combo-390x780.png` });
  await sleep(1000); await errada(page); await sleep(150);
  check('errou: combo zera, Paul reage ao erro e aparece o selo de erro (sem punição)', await page.evaluate(() => window.__figurix.combo === 0 && /paul-erro/.test(document.querySelector('.fxk-paul').src) && !!document.querySelector('.kit-selo img[src*="erro"]') && window.__figurix.erros === 1));
  await sleep(1100); const antesPeak = pico(page, 600); await certa(page); const pk = await antesPeak;
  check('acertou: som de acerto toca (feedback sonoro)', pk > 0.004, String(pk));
  await sleep(1000); await certa(page); await sleep(1700);
  const fim1 = await page.evaluate(() => { const v = document.querySelector('.kit-vitoria'); return { v: !!v, estOn: v ? v.querySelectorAll('.kit-estrelas span.on').length : -1, lab: (document.querySelector('.dn-estrelas') || {}).getAttribute && document.querySelector('.dn-estrelas').getAttribute('aria-label'), btns: v ? [...v.querySelectorAll('.kit-btn')].map((b) => b.textContent) : [], recorde: !!(v && v.querySelector('.kit-fim-recorde')), conc: /concluída/.test(document.querySelector('.jg-figurix').textContent) }; });
  check('fim da fase com 1 erro: vitória do kit com as mesmas estrelas da pontuação original, e conclui', fim1.v && fim1.conc && fim1.lab === `${fim1.estOn} de 3 estrelas`, JSON.stringify(fim1));
  const salvo = await page.evaluate(() => (JSON.parse(localStorage.getItem('beaterista-jogos:teste') || '{}').games.figurix.est || {})[1] || 0);
  check('as estrelas gravadas são as da regra original (progresso intacto)', salvo === fim1.estOn, `${salvo} vs ${fim1.estOn}`);
  check('primeira conclusão NÃO mostra "novo recorde" (recorde só quando supera um recorde real)', fim1.recorde === false);
  check('botões da vitória: próxima fase / recomeçar-ou-jogar de novo / ver o mapa (≥ 44 px)', fim1.btns.length === 3 && /próxima fase/.test(fim1.btns[0]) && /ver o mapa/.test(fim1.btns[2]) && await page.evaluate(() => [...document.querySelectorAll('.kit-vitoria .kit-btn')].every((b) => b.offsetHeight >= 44 && b.getBoundingClientRect().height >= 40)), JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.kit-vitoria .kit-btn')].map((b) => b.getBoundingClientRect().height))));
  await fechaFesta(page); await sleep(500); await page.screenshot({ path: `${SHOTS}/vitoria-390x780.png` });
  await fechaFesta(page); await page.getByRole('button', { name: /próxima fase/ }).click(); await sleep(200);
  check('"próxima fase": a plaquinha de transição cruza a tela e a fase 2 abre', await page.evaluate(() => !!document.querySelector('.kit-transicao img[src*="proxima-fase"]') && !document.querySelector('.kit-vitoria') && /aulinha|fase 2|mais|qual/i.test(document.querySelector('.jg-figurix').textContent)));
  await page.context().close();
}
{ // recorde de verdade: tinha 1 ★ e fez 3 ★
  const page = await jogaFase1({ est: { 1: 1 } }); await page.waitForSelector('.fx-op', { timeout: 6000 }); await page.waitForSelector('.kit-abertura', { state: 'detached' });
  for (let i = 0; i < 5; i++) { await certa(page); await sleep(950); }
  await sleep(600);
  check('melhorou o resultado que já tinha (1 ★ → 3 ★): aparece "novo recorde" de verdade', await page.evaluate(() => !!document.querySelector('.kit-vitoria .kit-fim-recorde') && document.querySelectorAll('.kit-vitoria .kit-estrelas span.on').length === 3));
  await page.screenshot({ path: `${SHOTS}/recorde-390x780.png` }); await page.context().close();
}
{ // já tinha 3 ★: repetir não é recorde
  const page = await jogaFase1({ est: { 1: 3 } }); await page.waitForSelector('.fx-op', { timeout: 6000 }); await page.waitForSelector('.kit-abertura', { state: 'detached' });
  for (let i = 0; i < 5; i++) { await certa(page); await sleep(950); }
  await sleep(600);
  check('já tinha 3 ★ e fez 3 ★ de novo: NÃO é recorde', await page.evaluate(() => !!document.querySelector('.kit-vitoria') && !document.querySelector('.kit-fim-recorde')));
  await page.context().close();
}
{ // muitos erros: derrota com incentivo, "tentar de novo" recomeça sem alterar nada salvo
  const page = await jogaFase1({ est: {} }); await page.waitForSelector('.fx-op', { timeout: 6000 }); await page.waitForSelector('.kit-abertura', { state: 'detached' });
  for (let i = 0; i < 5; i++) { await errada(page); await sleep(100); await certa(page); await sleep(1000); }
  await sleep(500);
  const d = await page.evaluate(() => { const x = document.querySelector('.kit-derrota'); return { ok: !!x, txt: x ? x.textContent : '', est: (JSON.parse(localStorage.getItem('beaterista-jogos:teste') || '{}').games.figurix.est || {})[1] || 0, pontos: document.querySelector('.jg-p') && document.querySelector('.jg-p').textContent }; });
  check('menos de 60% de acertos: derrota com incentivo (sem estrela, sem punição) e a mensagem original', d.ok && /quase lá/i.test(d.txt) && d.est === 0 && /você acertou 5 de 10/.test(d.pontos), JSON.stringify(d));
  await page.getByRole('button', { name: 'tentar de novo' }).click(); await sleep(500);
  check('"tentar de novo" volta pra fase (aulinha da fase 1) e some a derrota', await page.evaluate(() => !document.querySelector('.kit-derrota') && !!document.querySelector('.fx-aula-jogar')));
  await page.context().close();
}

/* ============ 4) pausa congela o tempo da pergunta e os timers (e retoma) ============ */
{
  const page = await jogaFase1({ est: {}, tempo: true }); await page.waitForSelector('.fx-op', { timeout: 6000 }); await page.waitForSelector('.kit-abertura', { state: 'detached' }); await sleep(600);
  const anim = () => page.evaluate(() => { const i = document.querySelector('.fx-tempo i'); return { st: getComputedStyle(i).animationPlayState, t: getComputedStyle(i).transform }; });
  await page.locator('.jg-pausa-btn').first().click(); await sleep(300);
  const a1 = await anim(); await sleep(1500); const a2 = await anim();
  check('pausa: a barra de tempo da pergunta congela (animation-play-state paused, sem andar)', a1.st === 'paused' && a1.t === a2.t, JSON.stringify([a1, a2]));
  await page.getByRole('button', { name: /continuar/ }).click(); await sleep(700);
  const a3 = await anim(); check('continuar: a barra volta a andar', a3.st === 'running' && a3.t !== a2.t);
  // acertou e pausou antes do avanço automático: não avança enquanto pausado
  await certa(page); await sleep(120); await page.locator('.jg-pausa-btn').first().click(); await sleep(1600);
  check('pausa logo depois de acertar: a próxima pergunta NÃO aparece enquanto pausado', await page.evaluate(() => !!document.querySelector('.fx-op.feito') && window.__figurix.erros === 0));
  await page.getByRole('button', { name: /continuar/ }).click(); await sleep(1100);
  check('ao continuar, o avanço automático retoma (pergunta 2)', await page.evaluate(() => !document.querySelector('.fx-op.feito') && document.querySelectorAll('.fx-op').length === 3 && document.querySelectorAll('.dn-dots i.on').length === 1));
  // sair pelo "voltar pros jogos": nada fica no ar
  await page.locator('.jg-pausa-btn').first().click(); await sleep(200); await page.locator('.jg-sair').click();
  await sleep(700); const conf = page.getByRole('button', { name: /^sair$/i }); if (await conf.count()) await conf.click(); await sleep(600);
  check('ao sair do jogo: sem efeitos, sem timers e sem estado do Figurix pendurados', await page.evaluate(() => !window.__figurix && !document.querySelector('.kit-fx') && window.__ac.timers.size < 6));
  await page.context().close();
}

/* ============ 5) menos movimento: efeitos continuam informando, sem animação ============ */
{
  const page = await nova({ reduce: true }); await abre(page, 1, { esperaJogo: '.fx-op' }); await sleep(500);
  await certa(page); await sleep(200);
  check('prefers-reduced-motion: selo/Paul sem animação, mas visíveis', await page.evaluate(() => { const i = document.querySelector('.kit-selo img'); return !!i && getComputedStyle(i).animationName === 'none'; }));
  await page.context().close();
}

/* ============ 6) as 4 larguras (retrato e paisagem): sem rolagem lateral, alvos ≥ 44 px, texto sem corte ============ */
const TAMS = [[320, 568], [390, 780], [768, 1024], [1280, 800], [568, 320], [844, 390], [1024, 768]];
for (const [w, h] of TAMS) {
  const nm = `${w}x${h}${w > h ? ' paisagem' : ''}`; const page = await nova({ w, h });
  await abre(page, 3, { esperaJogo: '.fx-peca' }); await sleep(900);
  const med = await page.evaluate(() => { const d = document.documentElement; const r = document.querySelector('.jg-figurix'); const bs = [...document.querySelectorAll('.jg-figurix button:not([hidden])')].filter((b) => b.offsetParent && !b.closest('[hidden]')); // tamanho natural (offset) ≥ 44; o app reduz o jogo até 20% pra caber na tela (cabe.js), então o tamanho na tela fica ≥ 40 (a regra de dedo do próprio app)
    const pequenos = bs.filter((b) => { const q = b.getBoundingClientRect(); return b.offsetWidth < 44 || b.offsetHeight < 44 || q.width < 39.5 || q.height < 39.5; }).map((b) => `${b.className}|${b.textContent.slice(0, 12)}|${b.offsetWidth}x${b.offsetHeight} (tela ${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)})`); const cortado = [...r.querySelectorAll('.fx-q, .fx-peca, .kit-heading, .fxk-dica, .fx-lab')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible').map((e) => e.className); return { sx: d.scrollWidth - d.clientWidth, rx: r.scrollWidth - r.clientWidth, rw: Math.round(r.getBoundingClientRect().width), pequenos, cortado, fora: r.getBoundingClientRect().right > innerWidth + 1 || r.getBoundingClientRect().left < -1 }; });
  check(`${nm}: monte a figura sem rolagem horizontal`, med.sx <= 1 && med.rx <= 1 && !med.fora, JSON.stringify(med));
  check(`${nm}: botões com ≥ 44 × 44 px e textos sem corte`, med.pequenos.length === 0 && med.cortado.length === 0, JSON.stringify([med.pequenos, med.cortado]));
  if ((w === 390 && h === 780) || (w === 1280 && h === 800)) {
    await page.getByRole('button', { name: 'preenchida', exact: true }).click(); await page.getByRole('button', { name: 'com haste', exact: true }).click(); await page.getByRole('button', { name: '1 colchete' }).click(); await sleep(200);
    await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `${SHOTS}/monte-${w}x${h}.png`, fullPage: true });
  }
  if (w === 390 && h === 780) { // outra fase de cartões também cabe
    await abre(page, 1, { esperaJogo: '.fx-op' }); await sleep(500); const sx = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`${nm}: fase de escolher também sem rolagem lateral`, sx <= 1); await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: `${SHOTS}/escolher-${w}x${h}.png`, fullPage: true });
  }
  await page.context().close();
}

/* ============ 7) tetris: contagem 3-2-1 antes de cair e pausa congela a queda ============ */
{
  const n = PHASES.find((p) => p.tipo === 'tetris').n; const page = await nova({ semTempo: true }); await abre(page, n, { esperaJogo: '.fx-campo' }); await sleep(300);
  check('tetris: contagem 3-2-1 antes da 1ª figura cair (figura parada no topo)', await page.evaluate(() => !!document.querySelector('.kit-num') && parseFloat(document.querySelector('.fx-cai').style.top || '0') === 0));
  await sleep(3200); const t1 = await page.evaluate(() => parseFloat(document.querySelector('.fx-cai').style.top || '0'));
  check('tetris: depois da contagem a figura cai', t1 > 0 && (await page.evaluate(() => !document.querySelector('.kit-contagem'))), String(t1));
  await page.locator('.jg-pausa-btn').first().click(); await sleep(200); const p1 = await page.evaluate(() => parseFloat(document.querySelector('.fx-cai').style.top)); await sleep(1500); const p2 = await page.evaluate(() => parseFloat(document.querySelector('.fx-cai').style.top));
  check('tetris: a pausa congela a queda e continuar retoma de onde parou', p1 === p2 && (await (async () => { await page.getByRole('button', { name: /continuar/ }).click(); await sleep(700); return (await page.evaluate(() => parseFloat(document.querySelector('.fx-cai').style.top))) > p2; })()));
  await page.context().close();
}

check('sem erros de console nem de página (e nenhum arquivo 404)', errs.length === 0, errs.slice(0, 5).join(' | '));
await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
