// Rudimentix com o kit visual da Bea: abertura, contagem 3-2-1, as duas pistas e os controles originais (teclado e toque), placar PONTOS/COMBO/PRECISÃO calculado de verdade,
// combo, recorde (só real), vitória, derrota, transição de fase, jingles que NÃO cobrem o áudio rítmico, pausa/sair, 4 larguras (retrato e paisagem), sem rolagem horizontal e sem erros de console.
// Screenshots em SHOTS (padrão /tmp/apo/kit-shots/rudimentix).
import fs from 'node:fs';
import { serve, launch, context, sleep, check, done } from './harness.mjs';
const SHOTS = process.env.SHOTS || '/tmp/apo/kit-shots/rudimentix'; fs.mkdirSync(SHOTS, { recursive: true });
const { srv, url } = await serve(); const { browser, ctx } = await launch({ viewport: { width: 390, height: 780 } });
const page = await ctx.newPage(); const errs = []; const erroConsole = (m) => { if (m.type() === 'error' && !/Failed to load resource|supabase|net::ERR|favicon/i.test(m.text())) errs.push(m.text().slice(0, 200)); };
page.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); page.on('console', erroConsole);
await page.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); } catch (e) {} });
await page.goto(url + '/aluno.html#/jogos/rudimentos'); await sleep(2000);
const ev = (fn, arg) => page.evaluate(fn, arg);
const emPlay = () => page.waitForFunction(() => window.__rud && window.__rud.state === 'play', null, { timeout: 12000 });
const metricas = () => ev(() => [...document.querySelectorAll('.rd-metrics b')].map((b) => b.textContent));
await ev(() => { window.__toca = async (de, ate, modo) => { const T = window.__rud; const a = (await import('/js/audio.js')).audio(false);
  for (let i = de; i < Math.min(ate, T.chart.length); i++) { const nota = T.chart[i]; if (modo === 'pula' && i % 8 === 7) continue; const lado = modo === 'errada' ? (nota.side === 'D' ? 'E' : 'D') : nota.side;
    const lim = performance.now() + 40000; while (a.currentTime < T.t0 + nota.t - 0.005 && performance.now() < lim) await new Promise((r) => setTimeout(r, 2)); document.querySelector(`.rd-pad.${lado}`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); } }; });

/* ---------- abertura e tela da fase ---------- */
await ev(() => document.querySelector('.mp-node[data-pos="0"]').click()); await sleep(200);
check('abertura do kit aparece ao entrar na fase (título Rudimentix)', await ev(() => !!document.querySelector('.kit-abertura') && /Rudimentix/i.test(document.querySelector('.kit-abertura').textContent)));
await sleep(1500);
check('abertura termina sozinha e libera o jogo', await ev(() => !document.querySelector('.kit-abertura')));
check('css do kit aplicado (moldura dourada) e fase/placar/Paul na tela', await ev(() => { const r = document.querySelector('.jg-rud.kit-rud'); return !!r && getComputedStyle(r).borderTopWidth === '3px' && !!r.querySelector('.rd-metrics') && !!r.querySelector('img.rd-paul[src*="paul-foco"]') && /1 · toque simples/.test(r.querySelector('.rd-titulo').textContent); }));
check('placar começa zerado: PONTOS 0, COMBO ×0, PRECISÃO —', JSON.stringify(await metricas()) === JSON.stringify(['0', '×0', '—']));
check('instrumentos ilustrados: caixa (E · CAIXA) e pad de estudo (D · BUMBO), com letras e hitbox grande', await ev(() => { const e = document.querySelector('.rd-pad.E'); const d = document.querySelector('.rd-pad.D'); const r = (x) => x.getBoundingClientRect(); return e.querySelector('img[src*="caixa.webp"]') && d.querySelector('img[src*="pad-estudo.webp"]') && /E · caixa/i.test(e.textContent) && /D · bumbo/i.test(d.textContent) && r(e).left < r(d).left && r(e).width >= 120 && r(e).height >= 70 && e.dataset.inst === 'caixa' && d.dataset.inst === 'bumbo'; }));
check('as 2 pistas e os controles originais continuam: figura, andamento (80/100/120/140), como jogar, padrão escrito', await ev(() => [...document.querySelectorAll('.rd-chip')].map((x) => x.textContent.replace(/^✓ /, '')).join() === 'colcheia,semicolcheia,jogar na tela,microfone' && [...document.querySelectorAll('.rd-vin small')].map((x) => x.textContent.replace(/\D/g, '')).join() === '80,100,120,140' && document.querySelectorAll('.rd-l').length === 16));
check('alvos de toque >= 44 px (voltar, ⚙, chips, andamentos, jogar, pads)', await ev(() => ['.rd-volta', '.kit-cfg-btn', '.rd-chip', '.rd-vin', '.rd-go', '.rd-pad'].every((s) => [...document.querySelectorAll(s)].every((b) => { const r = b.getBoundingClientRect(); return b.offsetWidth >= 43.5 && b.offsetHeight >= 43.5; }))));
check('textos escuros no creme e claros no azul (contraste)', await ev(() => { const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g).map(Number).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; }; const ct = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const cs = (s) => getComputedStyle(document.querySelector(s)); const cr = (s) => ct(cs(s).color, cs(s).backgroundColor); return cr('.rd-ctrl') >= 7 && cr('.rd-chip:not(.on)') >= 7 && cr('.rd-go') >= 7 && ct(cs('.rd-info').color, 'rgb(16, 28, 51)') >= 7; }));
await page.screenshot({ path: `${SHOTS}/390-1-ajustes.png` });
/* teclado: as mesmas teclas de sempre (E: ← F A · D: → J L) continuam acendendo o pad certo */
const teclas = await ev(async () => { const out = {}; for (const [k, lado] of [['ArrowLeft', 'E'], ['f', 'E'], ['a', 'E'], ['ArrowRight', 'D'], ['j', 'D'], ['l', 'D']]) { document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); out[k] = document.querySelector(`.rd-pad.${lado}`).classList.contains('hit') && !document.querySelector(`.rd-pad.${lado === 'E' ? 'D' : 'E'}`).classList.contains('hit'); await new Promise((r) => setTimeout(r, 200)); } return out; });
check('teclado original: ← F A = E (caixa) · → J L = D (bumbo), com o impacto do pad sincronizado', Object.values(teclas).every(Boolean), JSON.stringify(teclas));
check('abrir a engrenagem mostra volume/mudo/animações próprios dos efeitos', await ev(() => { document.querySelector('.kit-cfg-btn').click(); const ok = !document.querySelector('.kit-cfg-box').hidden && !!document.querySelector('.kit-cfg-box input[aria-label="volume dos efeitos"]'); document.querySelector('.kit-cfg-btn').click(); return ok; }));

/* ---------- escolhe o andamento mais rápido (turbo, 140) pra rodadas curtas ---------- */
await ev(() => document.querySelector('.rd-vin[title^="turbo"]').click()); await sleep(400);
check('andamento turbo (140 BPM) escolhido pelo disco', (await ev(() => document.querySelector('.rd-vin.on').title)).includes('140'));

/* ---------- contagem 3-2-1 (fora do relógio musical) ---------- */
const antes = await ev(() => window.__ac.started);
await ev(() => document.querySelector('.rd-go').click()); await sleep(250);
check('clicar em jogar abre a contagem 3 (peça do kit) e o jogo ainda não começou', await ev(() => !!document.querySelector('.kit-contagem .kit-num[src*="contagem-3"]') && window.__rud.state === 'intro'));
check('o motor já tem as 64 notas (nada muda no padrão) e a tela vira modo jogo (ajustes escondidos, pads visíveis)', await ev(() => window.__rud.chart.length === 64 && getComputedStyle(document.querySelector('.rd-ctrl')).display === 'none' && document.querySelector('.rd-pad.E').getBoundingClientRect().height > 60));
const pic = await page.evaluate(() => window.__peak(500)); check('o som da contagem sai (jingle independente)', pic > 0.003, String(pic));
await sleep(1500); check('contagem passa por 2 e 1 antes do PLAY', await ev(() => !!document.querySelector('.kit-contagem .kit-num[src*="contagem-1"]') || !!document.querySelector('.kit-contagem .kit-num[src*="play"]')));
await sleep(80); // ~2,3 s depois do clique: os 3 números e o "valendo" já tocaram (2,1 s), o metrônomo só entra aos 2,6 s
const dep = await ev(() => window.__ac.started); check('sem sons duplicados na contagem (3 números + 1 "valendo" = 4 fontes, sem metrônomo ainda)', dep - antes === 4, `delta ${dep - antes}`);
await emPlay(); check('depois do PLAY começa a tocada de sempre (estado play, contagem some)', await ev(() => !document.querySelector('.kit-contagem') && window.__rud.state === 'play'));
check('Paul em foco durante a tocada e o padrão escrito segue visível', await ev(() => !!document.querySelector('img.rd-paul[src*="paul-foco"]') && document.querySelectorAll('.rd-l').length === 16));
check('guarda: com o metrônomo/pistas tocando o jingle do kit NÃO toca (só o visual)', await ev(async () => { const K = await import('/js/jogos/kit-fx.js'); return K.som('acerto') === false && K.som('combo') === false; }));

/* ---------- acerto, mão trocada, combo e precisão ao vivo ---------- */
await ev(() => window.__toca(0, 5)); await sleep(150);
const m1 = await metricas(); check('5 acertos no tempo: PONTOS 500, COMBO ×5, PRECISÃO 100% (calculados do motor)', m1.join('|') === '500|×5|100%', m1.join('|'));
await ev(() => window.__toca(5, 6, 'errada')); await sleep(150);
const m2 = await metricas(); check('mão trocada: o combo zera (×0), pontos ficam, precisão cai para 83%', m2.join('|') === '500|×0|83%', m2.join('|'));
check('o Paul reage ao erro (paul-erro) com mensagem', await ev(() => !!document.querySelector('img.rd-paul[src*="paul-erro"]') && /outra mão/.test(document.querySelector('.rd-info').textContent)));
await ev(() => window.__toca(6, 16)); await sleep(150);
const m3 = await metricas(); check('10 acertos seguidos: COMBO ×10 e PONTOS 1.500', m3[1] === '×10' && m3[0] === '1.500', m3.join('|'));
check('combo ×10: selo de combo do kit com multiplicador dinâmico', await ev(() => /×10/.test((document.querySelector('.kit-combo') || {}).textContent || '')));
check('a placar bate com as notas julgadas pelo motor (recalculado de fora)', await ev(() => { const c = window.__rud.chart.filter((n) => n.res); const pts = c.reduce((t, n) => t + (n.res === 'perfeito' ? 100 : n.res === 'bom' ? 75 : 0), 0); const ok = c.filter((n) => n.res === 'perfeito' || n.res === 'bom').length; const m = [...document.querySelectorAll('.rd-metrics b')].map((b) => b.textContent); return m[0] === String(pts).replace(/\B(?=(\d{3})+(?!\d))/g, '.') && m[2] === `${Math.round((ok / c.length) * 100)}%`; }));
await page.screenshot({ path: `${SHOTS}/390-2-jogando.png` });
await ev(() => window.__toca(16, 64)); await sleep(2000);

/* ---------- vitória (1ª vez: sem recorde) ---------- */
check('terminou: tela de vitória do kit com estrelas, texto e ações', await ev(() => { const v = document.querySelector('.kit-vitoria'); return !!v && v.querySelectorAll('.kit-estrelas span.on').length === 2 && /98%/.test(v.textContent) && [...v.querySelectorAll('.kit-btn')].every((b) => b.getBoundingClientRect().height >= 44); }));
check('1ª vez nesta célula: NÃO mostra "novo recorde" (recorde só quando supera um real)', await ev(() => !document.querySelector('.kit-vitoria .kit-fim-recorde')));
check('o resultado original (% e estrelas) continua gravado e igual: 98%, ganhou 2 ★', await ev(() => /98%/.test(document.querySelector('.rd-res').textContent) && /ganhou 2 ★/.test(document.querySelector('.rd-res').textContent) && /^2\/24/.test(document.querySelector('.rd-topo .rd-est').textContent)));
check('placar final fica na tela (98% de precisão)', (await metricas())[2] === '98%');
await page.screenshot({ path: `${SHOTS}/390-3-vitoria.png` });
check('jingle de vitória pode tocar no fim (a tocada acabou): guarda liberada', await ev(async () => { const K = await import('/js/jogos/kit-fx.js'); return K.som('acerto') === true; }));
/* 2ª rodada: tudo certo = 100% > 98% real = recorde */
await ev(() => [...document.querySelectorAll('.kit-vitoria .kit-btn')].find((b) => /jogar de novo/.test(b.textContent)).click()); await sleep(300);
check('"jogar de novo" volta pra contagem e zera o placar', await ev(() => !!document.querySelector('.kit-contagem') && document.querySelector('.rd-metrics b').textContent === '0'));
await emPlay(); await ev(() => window.__toca(0, 64)); await sleep(2000);
check('100% supera o recorde real (98%): "novo recorde" aparece e 3 estrelas', await ev(() => { const v = document.querySelector('.kit-vitoria'); return !!v && !!v.querySelector('.kit-fim-recorde') && v.querySelectorAll('.kit-estrelas span.on').length === 3 && /recorde/i.test(v.getAttribute('aria-label')); }));
await page.screenshot({ path: `${SHOTS}/390-4-recorde.png` });
await ev(() => [...document.querySelectorAll('.kit-vitoria .kit-btn')].find((b) => /ver resultado/.test(b.textContent)).click()); await sleep(400);
check('"ver resultado" fecha a tela e mostra o resultado detalhado e os botões originais', await ev(() => !document.querySelector('.kit-fim') && !document.querySelector('.rd-res').hidden && /ganhou 1 ★|passou!/.test(document.querySelector('.rd-res').textContent) && document.querySelectorAll('.rd-extra .btn').length >= 1));

/* ---------- derrota (mão trocada o tempo todo): incentivo, sem punição ---------- */
await ev(() => document.querySelector('.rd-go').click()); await emPlay(); await ev(() => window.__toca(0, 64, 'errada')); await sleep(2000);
check('derrota: tela de incentivo (Paul), tentar de novo / fases, sem alterar as estrelas', await ev(() => { const d = document.querySelector('.kit-derrota'); return !!d && !!d.querySelector('img[src*="paul-incentivo"]') && /bora|quase/i.test(d.textContent) && /tentar de novo/.test(d.textContent) && /fases/.test(d.textContent) && /^3\/24/.test(document.querySelector('.rd-topo .rd-est').textContent) && /precisa de 70%/.test(document.querySelector('.rd-res').textContent); }));
await page.screenshot({ path: `${SHOTS}/390-5-derrota.png` });
check('derrota: placar mostra 0 pontos e 0% de precisão (nada fixo)', JSON.stringify(await metricas()) === JSON.stringify(['0', '×0', '0%']));

/* ---------- transição de fase (vitória -> próxima fase) ---------- */
await ev(() => [...document.querySelectorAll('.kit-derrota .kit-btn')].find((b) => /tentar de novo/.test(b.textContent)).click()); await emPlay(); await ev(() => window.__toca(0, 64)); await sleep(2000);
await ev(() => [...document.querySelectorAll('.kit-vitoria .kit-btn')].find((b) => /próxima fase/.test(b.textContent)).click()); await sleep(250);
check('próxima fase: plaquinha de transição do kit e a fase 2 abre (toque duplo)', await ev(() => !!document.querySelector('.kit-transicao img[src*="proxima-fase"]') && /2 · toque duplo/.test(document.querySelector('.rd-titulo').textContent)));
await sleep(1300); check('transição some sozinha', await ev(() => !document.querySelector('.kit-transicao')));

/* ---------- pausa durante a contagem e sair: nada vaza ---------- */
await ev(() => document.querySelector('.rd-go').click()); await sleep(600);
await ev(() => document.querySelector('.jg-pausa-btn').click()); await sleep(400);
check('pausar durante a contagem cancela a contagem e o jogo não começa sozinho', await ev(() => !document.querySelector('.kit-contagem') && window.__rud.state === 'idle')); await sleep(3200);
check('continua parado depois do tempo da contagem (timers cancelados)', await ev(() => window.__rud.state === 'idle' && !document.querySelector('.kit-contagem')));
await ev(() => [...document.querySelectorAll('.jg-pausa-box button')].find((b) => /continuar/.test(b.textContent)).click()); await emPlay();
check('continuar depois da pausa refaz a contagem e a tocada recomeça', await ev(() => window.__rud.state === 'play'));
await ev(() => document.querySelector('.jg-pausa-btn').click()); await sleep(300);
await ev(() => [...document.querySelectorAll('.jg-pausa-box button')].find((b) => /escolher rudimento/.test(b.textContent)).click()); await sleep(1200);
const saiu = await ev(() => ({ fx: document.querySelectorAll('.kit-fx').length, rud: window.__rud === undefined, aud: window.__audible(), vivos: [...window.__ac.live].map((n) => n.constructor.name + ':' + (n.buffer ? n.buffer.duration.toFixed(2) : n.frequency ? n.frequency.value : '')).join(','), nos: document.querySelectorAll('.mp-node').length }));
// o mapa de fases toca o próprio arpejo de "fase destravada" (523/659/784 Hz) ao reabrir: não é do jogo; qualquer outra fonte viva seria o metrônomo, as pistas ou um efeito do kit preso
const presas = saiu.vivos.split(',').filter((x) => x && !/^OscillatorNode:(523|659|784)$/.test(x));
check('sair da fase: sem efeitos, sem __rud, sem áudio rítmico nem jingle do kit preso', saiu.fx === 0 && saiu.rud && presas.length === 0 && saiu.nos === 11, JSON.stringify(saiu));

/* ---------- mudo dos efeitos: a contagem fica em silêncio, a tocada não depende disso ---------- */
await ev(() => document.querySelector('.mp-node[data-pos="0"]').click()); await sleep(1500);
await ev(async () => { (await import('/js/jogos/kit-fx.js')).setConfig({ mudo: true }); }); await sleep(100);
await ev(() => document.querySelector('.rd-go').click()); const mudoPico = await page.evaluate(() => window.__peak(1200));
check('efeitos mudos (config própria): a contagem não faz som', mudoPico < 0.002, String(mudoPico));
await emPlay(); const pTocada = await page.evaluate(() => window.__peak(900)); check('mas o metrônomo/pistas continuam tocando (volume dos efeitos é independente)', pTocada > 0.003, String(pTocada));
await ev(async () => { (await import('/js/jogos/kit-fx.js')).setConfig({ mudo: false }); });
await ev(() => document.querySelector('.rd-volta').click()); await sleep(500);

/* ---------- movimento reduzido ---------- */
{ const c2 = await context(browser, { viewport: { width: 390, height: 780 }, reducedMotion: 'reduce' }); const p2 = await c2.newPage(); p2.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); p2.on('console', erroConsole);
  await p2.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); } catch (e) {} });
  await p2.goto(url + '/aluno.html#/jogos/rudimentos'); await sleep(2000); await p2.evaluate(() => document.querySelector('.mp-node[data-pos="0"]').click()); await sleep(700);
  check('movimento reduzido: abertura curta e pad sem animação de impacto', await p2.evaluate(() => { const pad = document.querySelector('.rd-pad.E'); pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); return !document.querySelector('.kit-abertura') && getComputedStyle(pad).animationName === 'none' && pad.classList.contains('hit'); }));
  await c2.close(); }

/* ---------- 4 larguras, retrato e paisagem: sem rolagem horizontal, pista + pads juntos ---------- */
const TELAS = [[320, 568], [390, 780], [768, 1024], [1280, 800], [568, 320], [844, 390], [1024, 768]];
for (const [w, hh] of TELAS) {
  const c3 = await context(browser, { viewport: { width: w, height: hh }, isMobile: w < 900, hasTouch: w < 900 }); const p3 = await c3.newPage(); p3.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); p3.on('console', erroConsole);
  await p3.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); } catch (e) {} });
  await p3.goto(url + '/aluno.html#/jogos/rudimentos'); await sleep(1800); await p3.evaluate(() => document.querySelector('.mp-node[data-pos="0"]').click()); await sleep(1500);
  const idle = await p3.evaluate(() => { const r = document.querySelector('.jg-rud'); return { sx: document.documentElement.scrollWidth - innerWidth, rx: r.scrollWidth - r.clientWidth, alvos: ['.rd-volta', '.kit-cfg-btn', '.rd-chip', '.rd-vin', '.rd-go', '.rd-pad'].every((s) => [...document.querySelectorAll(s)].every((b) => { return b.offsetWidth >= 43.5 && b.offsetHeight >= 43.5; })), pals: [...document.querySelectorAll('.rd-ctrl,.rd-go,.rd-pads')].every((e) => e.getBoundingClientRect().width <= innerWidth + 1) }; });
  check(`${w}x${hh} (ajustes): sem rolagem horizontal, nada vaza e alvos >= 44 px`, idle.sx <= 1 && idle.rx <= 1 && idle.alvos && idle.pals, JSON.stringify(idle));
  await p3.evaluate(() => document.querySelector('.rd-go').click()); await sleep(900);
  const jg = await p3.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(); const lane = q('.rd-wrap'); const pad = q('.rd-pad.E'); const padD = q('.rd-pad.D'); const topoApp = [...document.querySelectorAll('header,.top,.topbar,.app-top')].map((e) => ({ p: getComputedStyle(e).position, b: e.getBoundingClientRect().bottom })).filter((x) => x.p === 'fixed' || x.p === 'sticky').reduce((m, x) => Math.max(m, x.b), 0);
    return { sx: document.documentElement.scrollWidth - innerWidth, laneTop: lane.top, laneBottom: lane.bottom, padTop: pad.top, padBottom: Math.max(pad.bottom, padD.bottom), padL: pad.left, padR: padD.right, laneW: lane.width, laneH: lane.height, ih: innerHeight, iw: innerWidth, topoApp, lado: pad.top < lane.bottom - 4 }; });
  const retrato = w < hh; const deitado = w > hh && hh <= 540; // celular deitado: pista e pads lado a lado; tablet/desktop: um em cima do outro
  const juntos = jg.laneTop >= 0 && jg.padBottom <= jg.ih + 1 && jg.laneH >= 100 && (deitado ? jg.lado : jg.padTop - jg.laneBottom < 24 && jg.padTop >= jg.laneBottom - 1) && jg.padL >= 0 && jg.padR <= jg.iw + 1;
  check(`${w}x${hh} (jogando): pista e pads inteiros na tela, juntos, sem rolagem entre a linha de acerto e os pads`, juntos && jg.sx <= 1, JSON.stringify(jg));
  if ((w === 390 && hh === 780) || (w === 1280 && hh === 800) || (w === 320 && hh === 568) || (w === 844 && hh === 390) || (w === 768 && hh === 1024)) await p3.screenshot({ path: `${SHOTS}/${w}x${hh}-jogando.png` });
  if ((w === 1280 && hh === 800) || (w === 844 && hh === 390)) { await p3.evaluate(() => document.querySelector('.jg-pausa-btn').click()); await sleep(300); await p3.evaluate(() => [...document.querySelectorAll('.jg-pausa-box button')].find((b) => /continuar/.test(b.textContent)).click()); await sleep(300); await p3.evaluate(() => window.scrollTo(0, 0)); await p3.screenshot({ path: `${SHOTS}/${w}x${hh}-ajustes.png`, fullPage: true }); }
  await c3.close();
}
check('sem erros de script nem de console', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
