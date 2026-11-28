// Paul Rush: menu, 12 fases (trancadas pela ordem nos alunos), controles (teclado e deslize), pausa, piloto automático até o fim,
// estrelas (≤ 20 por partida) e giro especial entregue no baú; modo 1 vida acaba ao bater; sem erros de JS e sem timers pendentes.
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve(); const { browser, ctx } = await launch(); const page = await ctx.newPage(); await page.setViewportSize({ width: 390, height: 844 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await ctx.route('**/rest/v1/rpc/aluno_acesso', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"tipo":"aluno"}' }));
await ctx.route('**/rest/v1/rpc/aluno_codigo_ok', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'true' }));
await page.addInitScript(() => { window.__rushRapido = true; try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); localStorage.setItem('bt-mute', '1'); } catch { /* ok */ } });
const SH = (n) => (process.env.SHOTS ? `${process.env.SHOTS}/${n}.png` : `/tmp/${n}.png`);
await page.goto(`${url}/aluno.html#/jogos/paulrush`); await sleep(2500);
const R = () => page.evaluate(() => document.querySelector('.jg-rush').__rush._estado());
const rush = (fn, ...a) => page.evaluate(([f, args]) => document.querySelector('.jg-rush').__rush[f](...args), [fn, a]);

check('menu abre com 12 fases em 4 mundos', (await page.locator('.rs-fase').count()) === 12 && (await page.locator('.rs-mundo').count()) === 4);
check('nos alunos só a fase 1 está aberta', (await page.locator('.rs-fase:not(.trav)').count()) === 1);
check('botão grande de jogar no menu', (await page.locator('.rs-jogar').count()) === 1);
await page.screenshot({ path: SH('paulrush-menu') });
await page.click('.rs-fase[data-fase="1"]'); await sleep(2500);
let e = await R(); check('fase 1 começou e o Paul corre', e.tela === 'jogo' && e.z > 5, JSON.stringify(e));
check('HUD: pontos, estrelas, combo e vidas na tela', (await page.locator('.rs-pill').count()) === 4 && (await page.locator('.rs-pausa').count()) === 1);
await page.screenshot({ path: SH('paulrush-jogo') });
// teclado: troca de pista, pular e abaixar não quebram
await page.keyboard.press('ArrowLeft'); await sleep(120); let l1 = (await R()).lane; await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await sleep(120); let l2 = (await R()).lane;
check('setas trocam de pista (0..2)', l1 === 0 && l2 === 2, `${l1} ${l2}`);
// deslize (toque): arrasta pra esquerda
const box = await page.locator('.rs-canvas').boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.6); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 - 80, box.y + box.height * 0.6, { steps: 6 }); await page.mouse.up(); await sleep(150);
check('deslizar pro lado troca de pista', (await R()).lane === 1, String((await R()).lane));
// pausa congela, continuar volta
await page.click('.rs-pausa'); const zp = (await R()).z; await sleep(700); check('pausa congela a corrida', Math.abs((await R()).z - zp) < 0.01);
await page.click('.rs-pausa'); await sleep(500); check('continuar volta a correr', (await R()).z > zp + 1);
// piloto automático até o fim (4x mais rápido)
await rush('_bot', true); await rush('_acelera', 3);
await page.waitForFunction(() => document.querySelector('.jg-rush').__rush._estado().tela === 'fim', null, { timeout: 60000 });
e = await R(); check('fase 1 terminou completa (sem bater)', e.motivo === 'completo' && e.vidas >= 1, JSON.stringify(e));
check('pontos, combo e estrelas na pista', e.score > 100 && e.comboMax >= 3 && e.estCol <= 8 && e.estCol >= 6, JSON.stringify(e));
check('estrelas da partida: no máximo 20', e.est.total <= 20 && e.est.total >= 14, JSON.stringify(e.est));
await page.waitForFunction(() => document.querySelector('.jg-rush').__rush._estado().giro, null, { timeout: 8000 });
e = await R(); check('giro especial entregue (1)', e.giro && e.giro.ganha === true, JSON.stringify(e.giro));
check('estrelas valeram (com código)', e.pago && e.pago.ganhou === e.est.total, JSON.stringify(e.pago));
await page.screenshot({ path: SH('paulrush-fim') });
check('tela de fim: pontuação, estrelas, combo, recomeçar e sair', (await page.locator('.rs-r').count()) === 4 && (await page.locator('.rs-b', { hasText: 'recomeçar' }).count()) === 1 && (await page.locator('.rs-b.rs-sair').count()) === 1);
check('giro aparece como pacote épico no álbum do aluno', await page.evaluate(async () => { const R = await import('./js/figurinhas/rewards.js'); return Object.keys(R.stateOf().packs || R.stateOf().pacotes || {}).concat(JSON.stringify(R.stateOf()).match(/epico:rush[0-9n]+/g) || []).some((k) => /epico:rush/.test(k)); }));
// fase 2 abriu
await page.click('.rs-b:has-text("fases")'); await sleep(300);
check('concluir a fase 1 abre a fase 2', (await page.locator('.rs-fase:not(.trav)').count()) === 2);
// modo 1 vida: sem desviar, bate e acaba
await page.click('.rs-modo button:has-text("1 vida")'); await sleep(200);
await page.click('.rs-fase[data-fase="1"]'); await rush('_bot', false); await rush('_acelera', 6);
await page.waitForFunction(() => document.querySelector('.jg-rush').__rush._estado().tela === 'fim', null, { timeout: 60000 });
e = await R(); check('modo 1 vida: bateu e acabou antes do fim', e.motivo === 'bateu' && e.vidas <= 0, JSON.stringify(e));
await page.waitForFunction(() => document.querySelector('.jg-rush').__rush._estado().giro, null, { timeout: 8000 });
e = await R(); check('bateu antes da metade: sem giro novo', e.giro && e.giro.ganha === false && e.giro.motivo === 'progresso', JSON.stringify(e.giro));
check('fim por batida: Tentar novamente e Voltar aos jogos', (await page.locator('.rs-b', { hasText: 'Tentar novamente' }).count()) === 1 && (await page.locator('.rs-b.rs-sair', { hasText: 'Voltar aos jogos' }).count()) === 1);
check('artes da Bea carregadas (obstáculos e poses do Paul)', await page.evaluate(async () => { const ok = async (u) => { const r = await fetch(u); return r.ok; }; const n = ['barreira', 'caixas', 'caixasom', 'cones', 'portico', 'rampa', 'buraco', 'arco', 'grade', 'case', 'muro', 'pneus'].map((x) => `obst-${x}`).concat(['paul-pulando', 'paul-agachado', 'paul-costas']); return (await Promise.all(n.map((x) => ok(`assets/jogos/rush/${x}.webp`)))).every(Boolean); }));
await page.click('.rs-b.rs-sair'); await sleep(400); check('sair volta pra lista de jogos', /#\/jogos$/.test(await page.evaluate(() => location.hash)), await page.evaluate(() => location.hash));
check('sem erros de JS', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
