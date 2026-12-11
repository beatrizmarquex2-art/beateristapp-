// Paul Rush com o pacote "game fx": contagem REAL (Paul 650 ms · 3 · 2 · 1 · PLAY), controles travados até o PLAY, reações alternadas, combo só no marco do jogo,
// vitória sem recorde inventado, derrota com incentivo, transição de fase, reduzir movimento e figuras limpas ao sair.
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve(); const { browser, ctx } = await launch(); const page = await ctx.newPage(); await page.setViewportSize({ width: 390, height: 844 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await ctx.route('**/rest/v1/rpc/aluno_acesso', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"tipo":"aluno"}' }));
await page.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); localStorage.setItem('bt-mute', '1'); localStorage.setItem('beaterista-tutorial-visto', '1'); } catch { /* ok */ } });
await page.goto(`${url}/aluno.html#/jogos/paulrush`); await sleep(2300);
const R = () => page.evaluate(() => document.querySelector('.jg-rush').__rush._estado());
const rush = (fn, ...a) => page.evaluate(([f, args]) => document.querySelector('.jg-rush').__rush[f](...args), [fn, a]);
// grava, a cada 40 ms, quais figuras estão na tela
await page.evaluate(() => { window.__vistas = []; window.__t0 = performance.now(); setInterval(() => { const n = [...document.querySelectorAll('.bfx-fig')].map((e) => [...e.classList].find((c) => c.startsWith('bfx-') && !['bfx-fig', 'bfx-grande', 'bfx-reacao', 'bfx-fixa'].includes(c))); for (const x of n) if (x && !window.__vistas.some((v) => v[0] === x && performance.now() - v[1] < 300)) window.__vistas.push([x, Math.round(performance.now() - window.__t0)]); }, 40); });
await page.click('.rs-fase[data-fase="1"]'); const tClique = Date.now();
await sleep(1000); await page.keyboard.press('ArrowLeft'); await page.click('.rs-pausa', { force: true }); await sleep(200);
let e = await R(); check('durante a contagem o jogo fica parado e os controles travados', e.pronto === false && e.z === 0 && e.lane === 1 && !(await page.locator('.rs-aviso.on').count()), JSON.stringify(e));
await page.waitForFunction(() => document.querySelector('.jg-rush').__rush._estado().pronto === true, null, { timeout: 8000 }); const lib = Date.now() - tClique;
check('liberou ~4,15 s depois (650 + 3×1000 + 500 ms)', lib > 4000 && lib < 4700, `${lib} ms`);
const ordem = (await page.evaluate(() => window.__vistas.map((v) => v[0].replace(/^bfx-/, '')))).filter((x, i, a) => i === 0 || x !== a[i - 1]);
check('sequência: Paul incentivando → 3 → 2 → 1 → PLAY', JSON.stringify(ordem.slice(0, 5)) === JSON.stringify(['paul-incentivo', 'contagem-3', 'contagem-2', 'contagem-1', 'play']), JSON.stringify(ordem));
await sleep(900); e = await R(); check('depois do PLAY o mundo anda', e.z > 3, JSON.stringify(e));
await page.keyboard.press('ArrowRight'); await sleep(150); check('depois do PLAY os controles funcionam', (await R()).lane === 2);
// corrida inteira com piloto automático
await rush('_bot', true); await rush('_acelera', 4);
await page.waitForFunction(() => document.querySelector('.jg-rush').__rush._estado().tela === 'fim', null, { timeout: 90000 });
const vistas = await page.evaluate(() => [...new Set(window.__vistas.map((v) => v[0].replace(/^bfx-/, '')))]);
check('reações do Paul/Billie apareceram nos acertos (alternando)', vistas.some((v) => v === 'paul-acerto') && vistas.some((v) => v === 'billie-acerto'), JSON.stringify(vistas));
check('figura de COMBO só no marco do jogo (x2 aos 3 acertos)', vistas.includes('combo'), JSON.stringify(vistas));
check('vitória mostra a figura de vitória e NÃO inventa recorde na 1ª vez', (await page.locator('.rs-vitoria').count()) === 1 && (await page.locator('.rs-recorde').count()) === 0);
check('pontuação e estrelas reais na tela', (await page.locator('.rs-r').count()) === 4 && /★/.test(await page.textContent('[data-k="estrelas"]')));
// próxima fase: figura de transição e a fase 2 começa
await page.click('.rs-b:has-text("próxima fase")'); await sleep(120);
check('transição de fase mostra a figura (≈450 ms)', (await page.locator('.bfx-proxima-fase').count()) === 1);
await sleep(700); e = await R(); check('depois da transição começa a fase 2 (com contagem)', e.fase === 2 && e.tela === 'jogo', JSON.stringify(e));
// reiniciar limpa tudo
await rush('_comecar', 1, true); await sleep(200); check('reiniciar limpa figuras e timers antigos', (await page.locator('.bfx-fig').count()) === 0 && (await R()).pronto === true);
// ERRAR de propósito o 1º portal: não pode travar (bug do "textoOpcao" que travava o jogo ao errar), perde o combo, mostra "era: ..." e segue correndo
await rush('_bot', false); await rush('_acelera', 3);
await page.waitForFunction(() => { const p = document.querySelector('.jg-rush').__rush._portal(); return p && p.dist < 16; }, null, { timeout: 60000 });
const portal = await page.evaluate(() => document.querySelector('.jg-rush').__rush._portal()); await rush('_lane', (portal.certa + 1) % 3);
await page.waitForFunction(() => document.querySelector('.jg-rush').__rush._estado().erradas === 1, null, { timeout: 15000 });
const dicaTxt = await page.waitForFunction(() => { const t = document.querySelector('.rs-banner').innerText; return /era: /.test(t) ? t : false; }, null, { timeout: 4000 }).then((h) => h.jsonValue()).catch(() => '');
e = await R(); const z1 = e.z; await sleep(700); const e2 = await R();
check('errar um portal: perde o combo, a corrida NÃO trava e a dica "era: ..." aparece', e.combo === 0 && e2.z > z1 + 1 && /era: /.test(dicaTxt), `${z1} -> ${e2.z} | ${dicaTxt}`);
check('errar mostra a reação de reflexão (Paul ou Billie)', (await page.evaluate(() => window.__vistas.map((v) => v[0]))).some((v) => /paul-refletindo|billie-incentivo/.test(v)));
// derrota (1 vida, sem piloto): incentivo e dois botões
await rush('_bot', false); await rush('_bater');
await page.waitForFunction(() => document.querySelector('.jg-rush').__rush._estado().tela === 'fim', null, { timeout: 10000 });
const txt = await page.textContent('.rs-card');
check('derrota: mensagem de incentivo + Tentar novamente + Voltar aos jogos', /Opa! Não foi dessa vez/.test(txt) && /Faz parte do aprendizado/.test(txt) && (await page.locator('.rs-b', { hasText: 'Tentar novamente' }).count()) === 1 && (await page.locator('.rs-b', { hasText: 'Voltar aos jogos' }).count()) === 1, txt.slice(0, 80));
check('derrota mostra Paul e Billie (não a figura de vitória)', (await page.locator('.rs-vitoria').count()) === 0 && (await page.locator('img[src*="billie-joinha"]').count()) === 1);
// reduzir movimento: só aparece e some (sem escala)
await page.emulateMedia({ reducedMotion: 'reduce' });
const anim = await page.evaluate(() => { const d = document.createElement('div'); d.className = 'bfx-fig'; document.querySelector('.rs-palco').append(d); const a = getComputedStyle(d).animationName; d.remove(); return a; });
check('prefers-reduced-motion: sem animação de escala (só aparece e some)', anim === 'bfx-fade' || anim === 'none', anim);
await page.emulateMedia({ reducedMotion: 'no-preference' });
await page.click('.rs-b.rs-sair'); await sleep(400);
check('sair deixa a tela sem figuras do pacote', (await page.locator('.bfx-fig').count()) === 0);
check('sem erros de JS', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
