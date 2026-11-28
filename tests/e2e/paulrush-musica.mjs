// Paul Rush: música de fundo (uma faixa por mundo), troca ao mudar de mundo, pausa/fim calam, sair devolve a música da tela.
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve(); const { browser, ctx } = await launch(); const page = await ctx.newPage(); await page.setViewportSize({ width: 390, height: 844 });
await ctx.route('**/rest/v1/rpc/aluno_acesso', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"tipo":"aluno"}' }));
await page.addInitScript(() => { window.__rushRapido = true; try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); localStorage.setItem('beaterista-musica-off', '0'); localStorage.removeItem('bt-mute'); } catch { /* ok */ } });
await page.goto(`${url}/aluno.html#/jogos/paulrush`); await sleep(2200);
const faixa = () => page.evaluate(async () => (await import('./js/jogos/musica.js')).estadoMusica());
const rush = (fn, ...a) => page.evaluate(([f, args]) => document.querySelector('.jg-rush').__rush[f](...args), [fn, a]);
await page.click('.rs-jogar', { force: true }); await sleep(1200);
let e = await faixa(); check('fase 1: toca a música da Cidade do Ritmo', e.faixa === 'rush-cidade', JSON.stringify(e));
await rush('_comecar', 4); await sleep(500); e = await faixa(); check('fase 4 (Floresta): troca a música', e.faixa === 'rush-floresta', JSON.stringify(e));
await rush('_comecar', 7); await sleep(500); e = await faixa(); check('fase 7 (Galáxia): troca a música', e.faixa === 'rush-galaxia', JSON.stringify(e));
await rush('_comecar', 10); await sleep(500); e = await faixa(); check('fase 10 (Castelo): troca a música', e.faixa === 'rush-castelo', JSON.stringify(e));
await page.click('.rs-pausa'); await sleep(300); e = await faixa(); check('pausa: a música silencia', e.pausada === true, JSON.stringify(e));
await page.click('.rs-pausa-card .rs-b.rs-sair'); await sleep(600); e = await faixa(); check('sair da pausa leva pra lista de jogos', /#\/jogos$/.test(await page.evaluate(() => location.hash)));
check('fora do Paul Rush a faixa do jogo some', !/^rush-/.test(e.faixa), JSON.stringify(e));
await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
