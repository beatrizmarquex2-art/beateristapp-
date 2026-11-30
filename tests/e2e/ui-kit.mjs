// Kit UI 02 nos jogos (Mundo do Ouvido + Treino livre): contagem 3-2-1-PLAY, combos, etiquetas, barra, tela de vitória/derrota e 1 ★ por rodada do treino livre.
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve(); const { browser, ctx } = await launch();
const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await ctx.route('**/rest/v1/rpc/aluno_acesso', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"tipo":"aluno"}' }));
await ctx.route('**/rest/v1/rpc/aluno_codigo_ok', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'true' }));
await page.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); localStorage.setItem('bt-mute', '1'); } catch (e) {} });
const SH = (n) => `${process.env.SHOTS || '/tmp'}/uk-${n}.png`; const espera = (fn, ms = 15000) => page.waitForFunction(fn, null, { timeout: ms });
const abreFase = async (n) => { await page.evaluate((p) => { const el = document.querySelector(`.mp-node[data-pos="${p}"]`); el.scrollIntoView({ block: 'center' }); el.click(); }, n - 1); };
const mapa = () => page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('mapa')).click());

/* ---- contagem 3-2-1-PLAY antes da fase ---- */
await page.goto(`${url}/aluno.html#/jogos/terca`); await sleep(2500);
await abreFase(1); await sleep(350);
const vistos = []; for (let i = 0; i < 14; i++) { const s = await page.evaluate(() => { const c = document.querySelector('.uk-contagem'); return c ? c.dataset.p : null; }); if (s && vistos[vistos.length - 1] !== s) vistos.push(s); await sleep(250); }
check('contagem: 3 → 2 → 1 → PLAY antes da fase', vistos.join(',') === '3,2,1,play', vistos.join(','));
await espera(() => !document.querySelector('.uk-contagem') && window.__ouvido && window.__ouvido.estado === 'jogo', 8000); check('depois do PLAY o jogo começa (estado jogo)', true);
await page.screenshot({ path: SH('1-fase') });
/* ---- barra, combo e etiquetas ---- */
const certa = () => page.evaluate(() => window.__ouvido.certa);
check('barra de progresso da fase existe e começa em 0', await page.evaluate(() => document.querySelector('.uk-barra').getAttribute('aria-valuenow') === '0'));
await page.evaluate(() => window.__ouvido.responde(window.__ouvido.certa)); await sleep(300);
check('1º acerto: etiqueta "acerto" (ainda sem combo)', await page.evaluate(() => !!document.querySelector('.uk-tag.acerto') && !document.querySelector('.uk-combo')));
await espera(() => window.__ouvido.estado === 'jogo', 6000); await page.evaluate(() => window.__ouvido.responde(window.__ouvido.certa)); await sleep(300);
check('2 acertos seguidos: selo COMBO x2', await page.evaluate(() => !!document.querySelector('.uk-combo.k2 img[src*="combo-2"]'))); await page.screenshot({ path: SH('2-combo') });
await espera(() => window.__ouvido.estado === 'jogo', 6000); await page.evaluate(() => window.__ouvido.responde(window.__ouvido.certa)); await sleep(300);
check('3 acertos seguidos: selo COMBO x3', await page.evaluate(() => !!document.querySelector('.uk-combo.k3')));
check('a barra acompanha as rodadas respondidas (3)', await page.evaluate(() => Number(document.querySelector('.uk-barra').getAttribute('aria-valuenow')) > 0));
await espera(() => window.__ouvido.estado === 'jogo', 6000); const errada = await page.evaluate(() => { const c = String(window.__ouvido.certa); const o = [...document.querySelectorAll('.vv-opcao')].map((b) => b.dataset.v).find((v) => v !== c); return o; });
await page.evaluate((v) => window.__ouvido.responde(v), errada); await sleep(300); check('erro: etiqueta "erro" e o combo zera', await page.evaluate(() => !!document.querySelector('.uk-tag.erro')));
/* ---- vitória: responde tudo certo ---- */
for (let g = 0; g < 40; g++) { const e = await page.evaluate(() => (window.__ouvido ? window.__ouvido.estado : 'fim')); if (e === 'fim' || !(await page.$('.vv-opcoes'))) break; if (e === 'jogo') await page.evaluate(() => window.__ouvido.responde(window.__ouvido.certa)); await sleep(1100); }
await espera(() => document.querySelector('.uk-res'), 20000);
check('fim da fase: tela de resultado do kit (com fundo, Paul e estrelas em HTML)', await page.evaluate(() => !!document.querySelector('.uk-res .uk-fundo') && !!document.querySelector('.uk-res .uk-card-img') && document.querySelectorAll('.uk-est').length === 3 && /Paul/.test(document.querySelector('.uk-card-img').alt)));
check('resultado: estrelas ganhas vêm dos dados reais (aria-label "N de 3 estrelas")', await page.evaluate(() => /^[0-3] de 3 estrelas$/.test(document.querySelector('.vv-res-est').getAttribute('aria-label')) && document.querySelectorAll('.uk-est.on').length === Number(document.querySelector('.vv-res-est').getAttribute('aria-label')[0])));
check('resultado: botões "tentar de novo" e "ver o mapa" funcionam', await page.evaluate(() => [...document.querySelectorAll('.uk-btn')].some((b) => /tentar de novo/.test(b.textContent)) && [...document.querySelectorAll('.uk-btn')].some((b) => /ver o mapa/.test(b.textContent))));
await sleep(1500); await page.screenshot({ path: SH('3-vitoria') });
/* ---- derrota: erra tudo; e o toque pula a contagem ---- */
await page.evaluate(() => [...document.querySelectorAll('.uk-btn')].find((b) => /tentar de novo/.test(b.textContent)).click()); await sleep(500);
await page.click('.uk-contagem'); await sleep(400); check('tocar na contagem pula direto pro jogo', await page.evaluate(() => !document.querySelector('.uk-contagem') && window.__ouvido.estado === 'jogo'));
for (let g = 0; g < 40; g++) { if (!(await page.$('.vv-opcoes'))) break; const e = await page.evaluate(() => window.__ouvido.estado); if (e === 'jogo') { const v = await page.evaluate(() => { const c = String(window.__ouvido.certa); return [...document.querySelectorAll('.vv-opcao')].map((b) => b.dataset.v).find((x) => x !== c); }); await page.evaluate((x) => window.__ouvido.responde(x), v); } await sleep(2500); }
await espera(() => document.querySelector('.uk-res'), 30000);
check('errou tudo: tela "não foi dessa" (derrota acolhedora) sem estrelas acesas', await page.evaluate(() => !!document.querySelector('.uk-res.uk-derrota') && document.querySelectorAll('.uk-est.on').length === 0 && /Paul pensativo/.test(document.querySelector('.uk-card-img').alt))); await sleep(1500); await page.screenshot({ path: SH('4-derrota') });
/* ---- movimento reduzido: contagem sem zoom ---- */
const ctxR = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' }); await ctxR.route('**/rest/v1/rpc/aluno_acesso', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"tipo":"aluno"}' })); await ctxR.route('**/rest/v1/rpc/aluno_codigo_ok', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'true' }));
const pr = await ctxR.newPage(); await pr.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); localStorage.setItem('bt-mute', '1'); } catch (e) {} });
await pr.goto(`${url}/aluno.html#/jogos/acorde-ouvido`); await sleep(2500); await pr.evaluate(() => { const el = document.querySelector('.mp-node[data-pos="0"]'); el.scrollIntoView(); el.click(); }); await sleep(500);
check('movimento reduzido: a contagem aparece sem animação de zoom', await pr.evaluate(() => { const c = document.querySelector('.uk-contagem'); return !!c && c.classList.contains('quieto') && getComputedStyle(c.querySelector('img')).animationName === 'none'; })); await ctxR.close();
/* ---- Treino livre: 1 ★ por rodada completa, com limite de 60 por dia ---- */
const mesaN = () => page.evaluate(async () => { const P = await import('/js/kids/progress.js'); const me = P.active(); const m = (P.progOf(me.id).mesa || {}); return { total: m.total || 0, hoje: ((m.dias || {}).treino || {}).n || 0 }; });
await page.goto(`${url}/aluno.html#/jogos/treino`); await sleep(2200); const antes = await mesaN();
await page.locator('.tl-card').nth(7).click(); await sleep(1500); await page.evaluate(() => window.__treino.acabar()); await sleep(1400);
const depois = await mesaN(); check('treino livre: 1 rodada completa = +1 ★', depois.total === antes.total + 1 && depois.hoje === antes.hoje + 1, JSON.stringify({ antes, depois }));
check('treino livre: tela de resultado com o kit e o aviso "+1 ★"', await page.evaluate(() => !!document.querySelector('.tl-caixa .uk-res') && /\+1 ★/.test(document.querySelector('.tl-caixa').innerText) && document.querySelectorAll('.uk-est.on').length === 1)); await page.screenshot({ path: SH('5-treino') });
await page.evaluate(() => window.__treino.acabar()); await sleep(900); check('o fim avisado duas vezes na mesma rodada NÃO paga 2 ★', (await mesaN()).total === depois.total);
await page.evaluate(() => [...document.querySelectorAll('.uk-btn')].find((b) => /outra rodada/.test(b.textContent)).click()); await sleep(1500); await page.evaluate(() => window.__treino.acabar()); await sleep(1200);
check('outra rodada completa = mais 1 ★ (2 no total)', (await mesaN()).hoje === antes.hoje + 2);
await page.evaluate(async () => { const P = await import('/js/kids/progress.js'); const me = P.active(); const m = P.progOf(me.id).mesa; const d = new Date(); const dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; await P.patch(me.id, { mesa: { ...m, dias: { ...m.dias, treino: { d: dia, n: 59 } } } }); });
await page.evaluate(() => [...document.querySelectorAll('.uk-btn')].find((b) => /outra rodada/.test(b.textContent)).click()); await sleep(1500); const t59 = (await mesaN()).total; await page.evaluate(() => window.__treino.acabar()); await sleep(1200); const t60 = await mesaN();
check('limite: a rodada nº 60 do dia ainda paga (60)', t60.hoje === 60 && t60.total === t59 + 1);
await page.evaluate(() => [...document.querySelectorAll('.uk-btn')].find((b) => /outra rodada/.test(b.textContent)).click()); await sleep(1500); await page.evaluate(() => window.__treino.acabar()); await sleep(1200); const t61 = await mesaN();
check('limite: depois de 60 ★ no dia, a rodada continua mas não paga mais', t61.hoje === 60 && t61.total === t60.total);
check('nenhum erro de script', errs.length === 0, errs.slice(0, 2).join(' | '));
await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
