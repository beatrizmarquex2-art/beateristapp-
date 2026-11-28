// Pacote de sons nos 4 jogos (Detetive Note, Figurix, Beat Hero, Fuga), COM som ligado: os WAVs carregam depois do 1º toque e o acerto/erro do feedback.js passa a sair do WAV só nessas telas.
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve(); const { browser, ctx } = await launch(); const page = await ctx.newPage(); await page.setViewportSize({ width: 390, height: 844 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await ctx.route('**/rest/v1/rpc/aluno_acesso', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"tipo":"aluno"}' }));
await page.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); localStorage.removeItem('bt-mute'); } catch { /* ok */ } });
const fx = (fn) => page.evaluate(async (f) => { const M = await import('./js/jogos/fx.js'); return eval(f)(M); }, fn.toString());
await page.goto(`${url}/aluno.html#/jogos/detetive`); await sleep(2200); await page.mouse.click(10, 300); await sleep(1500);
let n = await page.evaluate(async () => (await import('./js/jogos/fx.js')).estadoFx().carregados.length);
check('os WAVs principais carregam depois do 1º toque', n >= 6, `${n}`);
const tocou = (hash, kind) => page.evaluate(async ([h, k]) => { const M = await import('./js/jogos/fx.js'); await M.carregar(); location.hash = h; await new Promise((r) => setTimeout(r, 300)); const antes = window.__ac ? window.__ac.started : 0; const r = window.__bfxFB(k); await new Promise((r2) => setTimeout(r2, 80)); return { r, usou: (window.__ac ? window.__ac.started : 0) - antes }; }, [hash, kind]);
for (const [h, k] of [['#/jogos/detetive', 'win'], ['#/jogos/detetive', 'lose'], ['#/jogos/figurix', 'win'], ['#/jogos/figurix', 'lose'], ['#/jogos/figurix', 'great'], ['#/dicas/fuga', 'win'], ['#/dicas/fuga', 'lose']]) { const o = await tocou(h, k); check(`${h} · ${k}: toca o WAV do pacote`, o.r === true, JSON.stringify(o)); }
for (const h of ['#/jogos/velha', '#/jogos/stop', '#/jogos/cartas']) { const o = await tocou(h, 'win'); check(`${h} · win: NÃO muda (segue o som de sempre)`, o.r === false, JSON.stringify(o)); }
// efeitos desligados: nada do pacote toca
await page.evaluate(async () => { const B = await import('./js/jogos/base.js'); B.setSound(false); });
const mudo = await tocou('#/jogos/figurix', 'win'); check('com "efeitos" desligados nenhum som do pacote toca', mudo.r === false, JSON.stringify(mudo));
await page.evaluate(async () => { const B = await import('./js/jogos/base.js'); B.setSound(true); });
// Beat Hero: o COMBO usa o WAV (só ele; sem tap por cima da música)
const beat = await page.evaluate(async () => { const E = await import('./js/jogos/efeitos.js'); const M = await import('./js/jogos/fx.js'); await M.carregar(); const a = window.__ac ? window.__ac.started : 0; window.__bfx('beat', 'combo'); await new Promise((r) => setTimeout(r, 80)); return (window.__ac ? window.__ac.started : 0) - a; });
check('Beat Hero: o aviso de COMBO toca o WAV combo', beat >= 1, `${beat}`);
// Fuga: porta abrindo = chave + porta, com a figura da chave
const fuga = await page.evaluate(async () => { location.hash = '#/dicas/fuga'; await new Promise((r) => setTimeout(r, 400)); const F = await import('./js/jogos/fuga.js'); const a = window.__ac ? window.__ac.started : 0; F.sfx('porta'); await new Promise((r) => setTimeout(r, 120)); return { vozes: (window.__ac ? window.__ac.started : 0) - a, chave: document.querySelectorAll('.bfx-fuga-chave').length }; });
check('Fuga: porta abrindo toca chave + porta e mostra a chave', fuga.vozes >= 2 && fuga.chave === 1, JSON.stringify(fuga));
await sleep(1100); check('a chave some sozinha', (await page.locator('.bfx-fuga-chave').count()) === 0);
check('sem erros de JS', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
