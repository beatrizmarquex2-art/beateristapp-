// Paul Rush · turbo (aperta = mais rápido, aperta de novo = normal), ÍMÃ (puxa estrelas de qualquer pista) e ESCUDO (absorve 1 batida).
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve(); const { browser, ctx } = await launch(); const page = await ctx.newPage(); await page.setViewportSize({ width: 390, height: 844 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await ctx.route('**/rest/v1/rpc/aluno_acesso', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"tipo":"aluno"}' }));
await page.addInitScript(() => { window.__rushRapido = true; try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); localStorage.setItem('bt-mute', '1'); localStorage.setItem('beaterista-tutorial-visto', '1'); } catch { /* ok */ } });
await page.goto(`${url}/aluno.html#/jogos/paulrush`); await sleep(2300);
const R = () => page.evaluate(() => document.querySelector('.jg-rush').__rush._estado());
const rush = (fn, ...a) => page.evaluate(([f, args]) => document.querySelector('.jg-rush').__rush[f](...args), [fn, a]);
await page.click('.rs-inf', { force: true }); await sleep(600);
/* ---- turbo ---- */
check('botão de turbo no HUD, começa em x1 (normal)', (await page.locator('.rs-turbo').count()) === 1 && /x1$/.test((await page.textContent('.rs-turbo')).trim()) && (await page.getAttribute('.rs-turbo', 'aria-pressed')) === 'false');
await rush('_lane', 1); let a = await R(); await sleep(1500); let b = await R(); const normal = b.z - a.z;
await page.click('.rs-turbo'); await sleep(100); check('apertou: vira x1,5 (ligado)', (await page.getAttribute('.rs-turbo', 'aria-pressed')) === 'true' && /1,5/.test(await page.textContent('.rs-turbo')));
a = await R(); await sleep(1500); b = await R(); const rapido = b.z - a.z; const razao = rapido / normal;
check('turbo corre bem mais rápido (1,5x no relógio do jogo)', razao > 1.15 && razao < 1.8, `normal=${normal.toFixed(1)} turbo=${rapido.toFixed(1)} razão=${razao.toFixed(2)}`);
await page.click('.rs-turbo'); await sleep(100); a = await R(); await sleep(1500); b = await R(); const volta = (b.z - a.z) / normal;
check('apertou de novo: volta à velocidade normal', (await page.getAttribute('.rs-turbo', 'aria-pressed')) === 'false' && volta > 0.85 && volta < 1.15, `razão=${volta.toFixed(2)}`);
await page.keyboard.press('t'); await sleep(100); check('tecla T também liga o turbo', (await page.getAttribute('.rs-turbo', 'aria-pressed')) === 'true'); await page.keyboard.press('t');
/* ---- escudo ---- */
await rush('_poder', 'escudo'); let e = await R(); const vidas0 = e.vidas; check('pegou o escudo', e.escudo === true);
await rush('_colidir'); e = await R(); check('escudo absorve a 1ª batida (vidas iguais, escudo gasto)', e.vidas === vidas0 && e.escudo === false, JSON.stringify([e.vidas, e.escudo]));
await rush('_colidir'); e = await R(); check('sem escudo, a batida tira 1 vida', e.vidas === vidas0 - 1, String(e.vidas));
/* ---- ímã: estrelas de OUTRAS pistas ---- */
await page.reload(); await sleep(2300); await page.click('.rs-inf', { force: true }); await sleep(600); await rush('_lane', 1);
let ini = await R(); await rush('_estrela', 0, 11); await sleep(2600); let fim = await R(); const sem = fim.estCol - ini.estCol;
check('SEM ímã: a estrela da pista 0 passa e o Paul (pista 1) não pega', sem === 0, `estrelas=${sem}`);
await rush('_poder', 'ima'); ini = await R(); await rush('_estrela', 0, 11); await rush('_estrela', 2, 14); await sleep(2600); fim = await R(); const com = fim.estCol - ini.estCol;
check('COM ímã: pega as estrelas das pistas 0 e 2 sem sair da pista do meio (e mais as da pista dele)', com >= 2, `estrelas=${com}`);
check('nenhum erro de script', errs.length === 0, errs.slice(0, 2).join(' | '));
await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
