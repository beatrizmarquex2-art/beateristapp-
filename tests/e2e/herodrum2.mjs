// Hero Drum 2.0: treino livre (loop de compassos, rudimentos), partitura, diagnóstico adiantado/atrasado.
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve(); const { browser } = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
await ctx.route('**/rest/v1/rpc/aluno_codigo_ok', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'true' }));
await ctx.route('**/rest/v1/rpc/midis_publicos_lista', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.addInitScript(() => { localStorage.setItem('beaterista-aluno-nome', 'T'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); });
const shot = (n) => p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/hd2-${n}.png` });
const click = (sel) => p.locator(sel).first().click();
// "toca" sozinho as notas do treino com `late` ms de atraso (passa pelo caminho real de acerto: rzHit)
const driver = (late) => p.evaluate((late) => { window.__drv && clearInterval(window.__drv); const H = window.BeaterRhythm._hd; window.__drv = setInterval(() => { const h = H(); if (h.phase !== 'play') return; const s = h.time(); for (const n of h.chart) { if (n.res || n.cpu) continue; if (n.t + late / 1000 <= s && n.t > s - 0.3) { h.hit(n.lane); } if (n.t > s + 1) break; } }, 8); }, late);

await p.goto(`${url}/aluno.html#/ritmo`); await sleep(2500);
check('o pacote novo (hd-logic) carregou', await p.evaluate(() => !!window.HDLogic && typeof window.HDLogic.diagnose === 'function'));
await click('[data-act="rz-acc"][data-v="treino"]'); await sleep(200);
check('menu tem o Treino livre com rudimentos e loop', await p.evaluate(() => /Treino livre/.test(document.body.textContent) && !!document.querySelector('[data-act="rz-tr-go"]') && !!document.querySelector('[data-act="rz-tr-mode"][data-v="rud"]')));
await shot('1-menu-treino');

/* ---- rudimento (paradiddle, 60 bpm, loop de 2 compassos): ~8 s por rodada ---- */
await click('[data-act="rz-tr-mode"][data-v="rud"]'); await sleep(150);
check('modo rudimento mostra os 6 rudimentos e o andamento', await p.evaluate(() => document.querySelectorAll('[data-act="rz-tr-rud"]').length === 6 && /bpm/.test(document.body.textContent)));
await click('[data-act="rz-tr-go"]'); await sleep(1200);
check('treino de rudimento: tela de jogo com partitura e "Rodada"', await p.evaluate(() => !!document.querySelector('#rz-part') && /Rodada/.test(document.querySelector('.rz-hud').textContent) && document.querySelector('.rz-hud [data-act="rz-quit"]').textContent === 'Terminar'));
const info = await p.evaluate(() => { const h = window.BeaterRhythm._hd(); return { n: h.chart.length, hands: h.chart.slice(0, 8).map((n) => n.hand).join(''), win: h.tr.win, nb: h.tr.nbars }; });
check('paradiddle: 32 notas em 2 compassos, mãos RLRRLRLL, janela do loop 1–2', info.n === 32 && info.hands === 'RLRRLRLL' && info.win && info.win.a === 1 && info.win.b === 2 && info.nb === 2, JSON.stringify(info));
await shot('2-rudimento');
check('a partitura desenhou algo (canvas com tinta)', await p.evaluate(() => { const c = document.querySelector('#rz-part'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let dark = 0; for (let i = 0; i < d.length; i += 40) if (d[i] < 90) dark++; return c.width > 100 && dark > 30; }));
await driver(40); await sleep(21000); // ~2 rodadas tocando 40 ms atrasada
const mid = await p.evaluate(() => { const h = window.BeaterRhythm._hd(); return { rounds: h.tr.rounds.length, s: h.time(), hi: h.tr.win.hi, dev: h.stats.dev.length }; });
check('o loop voltou sozinho (rodadas registradas) e o tempo nunca passou do fim do trecho', mid.rounds >= 2 && mid.s < mid.hi + 0.5, JSON.stringify(mid));
check('cada rodada guardou a precisão (0–100)', await p.evaluate(() => window.BeaterRhythm._hd().tr.rounds.every((r) => r.acc >= 0 && r.acc <= 100 && r.n === 32)));
check('o HUD mostra a rodada atual', await p.evaluate(() => Number(document.querySelector('#rz-rodada').textContent) >= 3));
await p.evaluate(() => clearInterval(window.__drv));
await click('.rz-hud [data-act="rz-quit"]'); await sleep(500);
const fim = await p.evaluate(() => ({ t: document.querySelector('.rz-tr-end') ? document.querySelector('.rz-tr-end').textContent : '', bins: document.querySelectorAll('.rz-hist i').length, rs: document.querySelectorAll('.rz-rd').length }));
check('fim do treino: "sem pontos nem estrelas", barras das rodadas e histograma de 13 faixas', /treino terminado/.test(fim.t) && /sem pontos nem estrelas/.test(fim.t) && fim.bins === 13 && fim.rs >= 2, JSON.stringify({ ...fim, t: fim.t.slice(0, 80) }));
check('diagnóstico acusa "atrasada" perto de 40 ms', await p.evaluate(() => { const t = document.querySelector('.rz-diag'); const m = t && t.textContent.match(/(\d+) ms atrasada/); return !!m && Math.abs(+m[1] - 40) <= 18; }));
await shot('3-fim-treino');
check('o resumo ficou guardado no progresso (histórico do diagnóstico)', await p.evaluate(() => { const d = window.BeaterRhythm._hd().hero.diag; return d.length === 1 && d[0].n >= 20 && Math.abs(d[0].m - 40) <= 18; }));
check('treino não gera pontos, estrela nem recorde', await p.evaluate(() => { const R = JSON.stringify(window.BeaterRhythm._hd().hero.best); return R === '{}' && !document.querySelector('.rz-hall') && !/★/.test(document.querySelector('.rz-tr-end').textContent); }));

/* ---- treinar de novo gera outro histórico e compara ---- */
await click('[data-act="rz-again"]'); await sleep(900);
await driver(-30); await sleep(14000); await p.evaluate(() => clearInterval(window.__drv));
await click('.rz-hud [data-act="rz-quit"]'); await sleep(500);
check('segundo treino (adiantada) compara com o anterior', await p.evaluate(() => /no treino anterior/.test(document.querySelector('.rz-diag').textContent) && /adiantada/.test(document.querySelector('.rz-diag').textContent)));

/* ---- música com loop de compassos (1 a 2) ---- */
await click('[data-act="rz-menu"]'); await sleep(500);
await click('[data-act="rz-acc"][data-v="treino"]'); await sleep(200);
await click('[data-act="rz-tr-mode"][data-v="musica"]'); await sleep(150);
check('modo música mostra "Do compasso / Até o compasso"', await p.evaluate(() => /Do compasso/.test(document.body.textContent) && /Até o compasso/.test(document.body.textContent)));
await click('[data-act="rz-tr-b"][data-v="-1"]'); await sleep(100); // 4 -> 3
await click('[data-act="rz-tr-b"][data-v="-1"]'); await sleep(100); // 3 -> 2
await click('[data-act="rz-tr-go"]'); await sleep(1500);
const m2 = await p.evaluate(() => { const h = window.BeaterRhythm._hd(); return { win: h.tr.win, nb: h.tr.nbars, rud: !!h.tr.rud }; });
check('música: loop dos compassos 1 a 2', m2.win && m2.win.a === 1 && m2.win.b === 2 && m2.nb >= 8, JSON.stringify(m2));
const dur = await p.evaluate(() => { const h = window.BeaterRhythm._hd(); return (h.tr.win.hi - h.tr.win.lo); });
await driver(0); await sleep(Math.min(32000, dur * 1000 * 2.4 + 6000));
const m3 = await p.evaluate(() => { const h = window.BeaterRhythm._hd(); return { rounds: h.tr.rounds.length, s: h.time(), hi: h.tr.win.hi, lo: h.tr.win.lo }; });
check('música em loop: voltou ao começo do trecho pelo menos 2 vezes e nunca escapou', m3.rounds >= 2 && m3.s < m3.hi + 0.5 && m3.s > m3.lo - 6, JSON.stringify(m3));
await p.evaluate(() => clearInterval(window.__drv));
await click('.rz-hud [data-act="rz-quit"]'); await sleep(400);
check('fim do treino da música', await p.evaluate(() => /treino terminado/.test(document.body.textContent)));

/* ---- partitura no jogo normal (Ajustes) ---- */
await click('[data-act="rz-menu"]'); await sleep(500);
await click('[data-act="rz-acc"][data-v="ajustes"]'); await sleep(200);
check('Ajustes tem a chave da Partitura', await p.evaluate(() => !!document.querySelector('[data-act="rz-tr-part"][data-v="1"]')));
await click('[data-act="rz-tr-part"][data-v="1"]'); await sleep(200);
await click('[data-act="rz-tier"][data-v="1"]'); await sleep(300);
await click('[data-act="rz-play"]'); await sleep(2500);
const normal = await p.evaluate(() => ({ part: !!document.querySelector('#rz-part'), pts: /Pontos/i.test((document.querySelector('.rz-hud') || document.querySelector('.hd-metrics')).textContent), quit: document.querySelector('[data-act="rz-quit"]').textContent.replace('←', '').trim(), tr: window.BeaterRhythm._hd().tr }));
check('jogo normal com partitura: tem pontos, botão Sair e sem modo treino', normal.part && normal.pts && normal.quit === 'Sair' && !normal.tr, JSON.stringify(normal));
await shot('4-partitura-normal');
await click('[data-act="rz-quit"]'); await sleep(300);
check('sem erros de JS', errs.length === 0, errs.slice(0, 2).join('|'));
await browser.close(); srv.close(); done();
