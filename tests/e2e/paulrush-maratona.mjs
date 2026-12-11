// Paul Rush · MARATONA (modo infinito): as fases emendadas, mundo novo com música nova, estrelas só pela pontuação, recorde, tentar de novo. + escudo curto (5 s).
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve(); const { browser, ctx } = await launch(); const page = await ctx.newPage(); await page.setViewportSize({ width: 390, height: 844 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await ctx.route('**/rest/v1/rpc/aluno_acesso', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"tipo":"aluno"}' }));
await page.addInitScript(() => { window.__rushRapido = true; try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); localStorage.setItem('bt-mute', '1'); localStorage.setItem('beaterista-tutorial-visto', '1'); } catch { /* ok */ } });
await page.goto(`${url}/aluno.html#/jogos/paulrush`); await sleep(2300);
const R = () => page.evaluate(() => document.querySelector('.jg-rush').__rush._estado());
const rush = (fn, ...a) => page.evaluate(([f, args]) => document.querySelector('.jg-rush').__rush[f](...args), [fn, a]);
check('menu tem o botão da maratona (modo infinito)', (await page.locator('.rs-inf').count()) === 1 && /∞ maratona/.test(await page.textContent('.rs-inf')));
await page.click('.rs-inf', { force: true }); await sleep(400);
let e = await R(); check('maratona começa na fase 1 em modo infinito', e.inf === true && e.fase === 1 && e.tela === 'jogo', JSON.stringify(e));
check('HUD mostra a distância "∞ N m"', /∞ \d+ m/.test(await page.textContent('.rs-poderes')));
// escudo: dura pouco (5 s)
await rush('_poder', 'escudo'); e = await R(); check('pegou o escudo', e.escudo === true);
await sleep(2500); check('escudo ainda ativo aos 2,5 s', (await R()).escudo === true);
const t0e = Date.now(); await page.waitForFunction(() => document.querySelector('.jg-rush').__rush._estado().escudo === false, null, { timeout: 12000 }); const durou = 2500 + (Date.now() - t0e);
check('escudo acabou sozinho (~5 s; o relógio do jogo desacelera se o aparelho engasga)', durou >= 4400 && durou <= 12000, `${durou} ms`);
// corre com o piloto: passa de fase em fase e muda de mundo
await rush('_bot', true); await rush('_acelera', 5);
await page.waitForFunction(() => { const s = document.querySelector('.jg-rush').__rush._estado(); return s.tela === 'fim' || s.fase >= 4; }, null, { timeout: 120000 });
e = await R(); check('emendou as fases sem parar: chegou na fase 4 (Floresta) com a música/mundo novos', e.tela === 'jogo' && e.fase >= 4 && e.mundo === 'floresta' && e.seg >= 3, JSON.stringify(e));
// termina (bate de propósito): estrelas só pela pontuação, sem recorde na 1ª vez
await rush('_bot', false); const antes = await R(); await rush('_bater');
await page.waitForFunction(() => document.querySelector('.jg-rush').__rush._estado().tela === 'fim', null, { timeout: 8000 });
const f = await R(); const txt = await page.textContent('.rs-card');
check('fim da maratona mostra pontuação, distância e fases percorridas', /maratona/i.test(txt) && (await page.locator('.rs-r').count()) === 4 && /fases percorridas/.test(txt), txt.slice(0, 90));
const esperado = await page.evaluate(async (pts) => (await import('./js/jogos/paulrush-logic.js')).estrelasMaratona(pts), f.score);
check('estrelas = pela pontuação (máx. 60), não pelas da pista', f.est.total === esperado && f.est.total <= 60, `${f.est.total} vs ${esperado} (pontos ${Math.round(f.score)})`);
check('1ª maratona não inventa recorde', (await page.locator('.rs-recorde').count()) === 0);
check('botões: Tentar novamente e Voltar aos jogos', (await page.locator('.rs-b', { hasText: 'Tentar novamente' }).count()) === 1 && (await page.locator('.rs-b.rs-sair', { hasText: 'Voltar aos jogos' }).count()) === 1);
await page.click('.rs-b:has-text("Tentar novamente")'); await sleep(500); e = await R();
check('Tentar novamente recomeça a MARATONA do zero (fase 1)', e.inf === true && e.fase === 1 && e.seg === 0 && e.z < 20, JSON.stringify(e));
await rush('_bater'); await page.waitForFunction(() => document.querySelector('.jg-rush').__rush._estado().tela === 'fim', null, { timeout: 8000 });
await page.click('.rs-b:has-text("fases")'); await sleep(300);
check('o menu guarda e mostra o recorde da maratona (o maior, não o último)', /seu recorde: \d{3,}/.test(await page.textContent('.rs-inf')), await page.textContent('.rs-inf'));
check('sem erros de JS', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
