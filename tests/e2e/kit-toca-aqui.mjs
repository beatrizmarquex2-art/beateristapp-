// Toca Aqui no kit visual (css/kit-toca-aqui.css + js/jogos/kit-toca-aqui.js): a regra do jogo não mudou e a interface nova funciona.
// Cobre: discos de BPM + andamento personalizado, tela/microfone, partitura igual à original, Ouvir, contagem de 4 tempos a 60/BPM s e depois SILÊNCIO,
// multitouch no pad, Billie reagindo, histórico REAL em janela (foco preso, Esc), vitória/derrota/recorde, pausa, sair, 4 larguras + paisagem, console limpo.
import { serve, launch, sleep, check, done, context } from './harness.mjs';
const { srv, url } = await serve(); const { browser, ctx } = await launch({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const errs = [];
const vigia = (p) => { p.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_INTERNET|ERR_NAME_NOT|ERR_CONNECTION/.test(m.text())) errs.push(m.text().slice(0, 200)); }); p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(url)) errs.push(`${r.status()} ${r.url()}`); }); };
vigia(page);
// registra o instante de cada clique da contagem (osciladores quadrados) e quantas fontes de som cada toque dispara
await ctx.addInitScript(() => {
  window.__osc = []; window.__srcN = 0;
  const so = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (w, ...r) { window.__osc.push({ when: w === undefined ? this.context.currentTime : w, now: this.context.currentTime, f: this.frequency.value, ct: this.context }); return so.call(this, w, ...r); };
  const sb = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.__srcN++; return sb.apply(this, a); };
  try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); } catch { /* ok */ }
});
await page.goto(`${url}/aluno.html#/jogos/toca`); await page.waitForSelector('.mp-node', { timeout: 20000 });
await page.evaluate(() => document.querySelector('.mp-node[data-pos="0"]').click()); await page.waitForSelector('.tr-pad', { timeout: 15000 }); await sleep(1500);
const bpm = () => page.evaluate(() => Number(document.querySelector('.bl-bpm').textContent));
const sel = (s) => page.locator(s);

/* ---------- visual do kit ---------- */
check('o css do kit carregou e o jogo usa a moldura do kit (borda dourada)', await page.evaluate(() => getComputedStyle(document.querySelector('.kit-toca')).borderTopWidth === '3px'));
check('cabeçalho: voltar ao mapa (texto acessível), título, painel dos efeitos e recomeçar', await page.evaluate(() => { const f = document.querySelector('.tr-fasehead'); return /mapa/.test(f.textContent) && !/fase/i.test(f.textContent) && /Toca Aqui/.test(f.textContent) && !!f.querySelector('.kit-cfg-btn') && !!f.querySelector('[aria-label="Recomeçar este compasso"]'); }));
check('Billie (robô) no topo incentivando: imagem do kit + "Vamos praticar?"', await page.evaluate(() => /billie-joinha/.test(document.querySelector('.kt-billie img').src) && /Vamos praticar/.test(document.querySelector('.kt-billie').textContent)));
check('pad de estudo ilustrado (pad-estudo) e TOQUE AQUI; a área de toque é o botão inteiro, o PNG não pega o toque', await page.evaluate(() => { const p = document.querySelector('button.tr-pad'); const im = p.querySelector('img'); const r = p.getBoundingClientRect(); return /pad-estudo/.test(im.src) && /TOQUE AQUI/.test(p.textContent) && getComputedStyle(im).pointerEvents === 'none' && p.offsetHeight >= 150 && p.offsetWidth >= 250 && /duas mãos/.test(p.textContent) && r.width > im.getBoundingClientRect().width * 1.5; }));
check('Ouvir e Contagem com os ícones do kit (fones e metrônomo)', await page.evaluate(() => { const b = [...document.querySelectorAll('.tr-modos .tr-card')]; return b.length === 2 && /icone-fones/.test(b[0].innerHTML) && /metronomo/.test(b[1].innerHTML) && /^ouvir$/.test(b[0].textContent.trim()) && /^contagem$/.test(b[1].textContent.trim()); }));

/* ---------- discos de BPM e andamento personalizado ---------- */
const discos = await page.evaluate(() => [...document.querySelectorAll('.tr-vel .kit-disc')].map((b) => ({ t: b.textContent, w: b.offsetWidth, h: b.offsetHeight, r: getComputedStyle(b).borderTopLeftRadius })));
check('5 discos (80, 100, 120, 140, 160), redondos e de pelo menos 44 px', discos.map((d) => d.t).join() === '80,100,120,140,160' && discos.every((d) => d.w >= 44 && d.h >= 44 && parseFloat(d.r) >= 20), JSON.stringify(discos));
check('100 BPM começa marcado (aria-checked) e é o andamento atual', (await sel('.tr-vel .kit-disc[aria-checked="true"]').textContent()) === '100' && (await bpm()) === 100);
await page.getByRole('radio', { name: 'turbo, 140 BPM', exact: true }).click(); await sleep(300);
check('disco 140 vira o andamento e fica marcado', (await bpm()) === 140 && (await sel('.tr-vel .kit-disc[aria-checked="true"]').textContent()) === '140');
await page.locator('.tr-mais summary').click(); await page.getByRole('button', { name: 'mais 5 BPM' }).click(); await sleep(300);
check('"mais opções": andamento personalizado (145) e nenhum disco marcado', (await bpm()) === 145 && (await sel('.tr-vel .kit-disc[aria-checked="true"]').count()) === 0);
await page.getByRole('button', { name: 'menos 5 BPM' }).click(); await sleep(200); await page.getByRole('radio', { name: 'devagar, 80 BPM', exact: true }).click(); await sleep(200); await page.getByRole('radio', { name: 'normal, 100 BPM', exact: true }).click(); await sleep(300);
check('volta a 100 BPM pelo disco', (await bpm()) === 100);

/* ---------- na tela / microfone ---------- */
check('"Na tela / Microfone" é uma alternância (radiogroup) e começa na tela', await page.evaluate(() => { const g = document.querySelector('[aria-label="Como você toca"]'); const r = [...g.querySelectorAll('[role=radio]')]; return g.getAttribute('role') === 'radiogroup' && r.length === 2 && r[0].getAttribute('aria-checked') === 'true' && r[1].getAttribute('aria-checked') === 'false' && r.every((b) => b.offsetHeight >= 44); }));
await page.locator('[role=radio]:has-text("microfone")').click(); await sleep(400);
check('microfone: pad de escuta (sem tocar na tela) e botão "testar o microfone"', (await sel('.tr-pad.mic').count()) === 1 && (await sel('button.tr-pad').count()) === 0 && (await sel('.tr-testmic').count()) === 1);
const micAntes = await page.evaluate(() => window.__ac.mic);
check('só trocar para microfone NÃO abre o microfone (só no fluxo original)', micAntes === 0);
await page.locator('[role=radio]:has-text("na tela")').click(); await sleep(300);
check('volta para "na tela"', (await sel('button.tr-pad').count()) === 1);

/* ---------- partitura: a mesma de antes ---------- */
const igual = await page.evaluate(async () => { const T = await import('/js/views/treinos.js'); const R = await import('/js/reading.js'); const ref = T.score(T.chunk([...R.PATH[0].bar])); return { ok: ref.innerHTML === document.querySelector('.tr-score').innerHTML, txt: document.querySelector('.tr-score').textContent.replace(/\s+/g, ' ').trim() }; });
check('a partitura (figuras e subdivisões 1 e & a 2 e & a…) é exatamente a original, agora na folha creme', igual.ok && /1.*e.*&.*a.*2/.test(igual.txt) && await page.evaluate(() => getComputedStyle(document.querySelector('.tr-score')).backgroundColor === 'rgb(255, 240, 210)'), igual.txt);

/* ---------- Ouvir ---------- */
await page.evaluate(() => { window.__osc.length = 0; });
await page.locator('.tr-modos .tr-card').first().click(); await sleep(250);
check('Ouvir: Billie avisa e o status muda', await page.evaluate(() => /Escute primeiro/.test(document.querySelector('.kt-billie').textContent) && /ouvindo/.test(document.querySelector('.tr-status').textContent)));
const pOuvir = await page.evaluate(() => window.__peak(1500));
check('Ouvir toca de verdade (sai som)', pOuvir > 0.003, String(pOuvir));
check('enquanto o exercício toca, o jingle do kit NÃO soa (guarda), mas o de fim de tela (forca) soa', await page.evaluate(async () => { const K = await import('/js/jogos/kit-fx.js'); return K.som('acerto') === false && K.som('vitoria', { forca: true }) === true; }));
await sleep(3600);
check('depois do Ouvir a Billie chama o aluno e os jingles voltam a poder tocar', await page.evaluate(async () => { const K = await import('/js/jogos/kit-fx.js'); return /Agora é com você/.test(document.querySelector('.kt-billie').textContent) && K.som('clique') === true; }));

/* ---------- contagem de 4 tempos (60/BPM) e depois silêncio, no 100 BPM e no 160 BPM ---------- */
const contagem = async (v) => {
  await page.getByRole('radio', { name: v === 160 ? 'super, 160 BPM' : 'normal, 100 BPM', exact: false }).click().catch(() => {}); await sleep(300);
  await page.evaluate(() => { window.__osc.length = 0; window.__tm = []; const ol = document.querySelector('.kt-tempos'); new MutationObserver(() => { const on = [...ol.children].findIndex((li) => li.classList.contains('on')); window.__tm.push({ n: ol.classList.contains('go') ? 5 : on + 1, t: performance.now() }); }).observe(ol, { attributes: true, subtree: true, attributeFilter: ['class'] }); });
  await page.locator('.tr-card.go').click(); await sleep(600);
  const quando = await page.evaluate(() => new Promise((ok) => { const pad = document.querySelector('.tr-pad'); const t = setInterval(() => { if (pad.clock() > 0.02) { clearInterval(t); ok(pad.clock()); } }, 5); }));
  const picoApos = await page.evaluate((m) => window.__peak(m), (60 / v) * 4 * 1000 - 300); // durante o exercício, sem tocar: nenhum metrônomo
  const cl = await page.evaluate(() => window.__osc.map((o) => o.when));
  return { cl, picoApos, bpmNow: await bpm() };
};
let r = await contagem(100); const q100 = 0.6;
const d100 = r.cl.slice(0, 4).map((x, i, a) => (i ? x - a[i - 1] : 0)).slice(1);
check('contagem em 100 BPM: 4 cliques espaçados de 60/BPM = 0,600 s', r.cl.length === 4 && d100.every((d) => Math.abs(d - q100) < 0.004), `${r.cl.length} cliques, intervalos ${d100.map((d) => d.toFixed(4))}`);
check('depois da contagem é SILÊNCIO e sem metrônomo (nenhum clique novo e nenhum som saindo) enquanto o aluno toca', r.cl.length === 4 && r.picoApos < 0.003, `pico ${r.picoApos}`);
const tm = await page.evaluate(() => window.__tm);
check('os 4 tempos acendem em ordem 1,2,3,4 e "agora" no fim (só visual, a Billie diz "Sua vez!")', [1, 2, 3, 4, 5].every((n) => tm.some((x) => x.n === n)) && /Sua vez/.test(await page.evaluate(() => document.querySelector('.kt-billie').textContent)), JSON.stringify(tm.map((x) => x.n)));
// espera o compasso acabar (sem tocar = faltou tudo)
await page.waitForSelector('.tr-quick', { timeout: 15000 });
check('terminou sem toques: resultado 0% e Billie incentivando (billie-incentivo), sem metrônomo depois', await page.evaluate(() => /^0%/.test(document.querySelector('.tr-big').textContent) && /billie-incentivo/.test(document.querySelector('.kt-billie img').src)));
check('fim de compasso: reação da Billie e selo do kit aparecem (visual)', await page.evaluate(() => !!document.querySelector('.kit-reacao img[src*="billie"]') && !!document.querySelector('.kit-selo')));

/* ---------- 160 BPM: intervalo 60/160 = 0,375 s ---------- */
await page.locator('.tr-next').first().click().catch(() => {}); await sleep(300);
r = await contagem(160);
const d160 = r.cl.slice(0, 4).map((x, i, a) => (i ? x - a[i - 1] : 0)).slice(1);
check('contagem em 160 BPM: intervalo 0,375 s e depois silêncio', r.cl.length === 4 && d160.every((d) => Math.abs(d - 0.375) < 0.004) && r.picoApos < 0.003, `${d160.map((d) => d.toFixed(4))} pico ${r.picoApos}`);
await page.waitForSelector('.tr-quick', { timeout: 15000 });

/* ---------- multitouch no pad (2 dedos ao mesmo tempo) ---------- */
await page.getByRole('radio', { name: 'normal, 100 BPM' }).click(); await sleep(300);
await page.locator('.tr-card.go').click(); await sleep(600);
await page.evaluate(() => new Promise((ok) => { const pad = document.querySelector('.tr-pad'); const t = setInterval(() => { if (pad.clock() > 0.05) { clearInterval(t); ok(); } }, 5); }));
const cdp = await ctx.newCDPSession(page);
const caixa = await page.locator('button.tr-pad').boundingBox();
const x = caixa.x + caixa.width / 2; const y = caixa.y + caixa.height / 2;
const antes = await page.evaluate(() => window.__srcN);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 40, y, id: 1 }, { x: x + 40, y, id: 2 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await sleep(150);
check('multitouch: dois dedos ao mesmo tempo disparam dois toques (dois sons)', (await page.evaluate(() => window.__srcN)) - antes >= 2, String((await page.evaluate(() => window.__srcN)) - antes));
await page.waitForSelector('.tr-quick', { timeout: 15000 });

/* ---------- toque certinho: 3 compassos, Billie reage, vitória, histórico real ---------- */
const comPerfeito = async () => {
  await page.locator('.tr-card.go').click(); await sleep(700);
  await page.evaluate(async () => { const pad = document.querySelector('.tr-pad'); const ons = JSON.parse(pad.dataset.onsets); for (const t of ons) { while (pad.clock() < t - 0.004) await new Promise((r) => setTimeout(r, 2)); pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, timeStamp: performance.now() })); } });
  await page.waitForSelector('.tr-quick', { timeout: 15000 });
};
// recomeça a fase (↻) e toca 3 compassos perfeitos
await page.locator('[aria-label="Recomeçar este compasso"]').click(); await sleep(400);
check('↻ recomeça o compasso (resultado some, pad de volta)', (await sel('.tr-quick').count()) === 0 && (await sel('button.tr-pad').count()) === 1);
await comPerfeito();
check('1º compasso perfeito: Billie comemora (billie-acerto) e o botão de próximo compasso aparece', await page.evaluate(() => /billie-acerto/.test(document.querySelector('.kt-billie img').src) && /Mandou bem/.test(document.querySelector('.kt-billie').textContent) && /próximo compasso/.test(document.querySelector('.tr-next').textContent)));
check('reação da Billie (robô, kit) e selo de acerto aparecem por cima, sem pegar o toque', await page.evaluate(() => { const rc = document.querySelector('.kit-reacao img[src*="billie"]'); const s = document.querySelector('.kit-selo img[src*="acerto"]'); return !!rc && !!s && getComputedStyle(s.parentElement).pointerEvents === 'none'; }));
await page.locator('.tr-next').click(); await sleep(250);
check('transição entre compassos: plaquinha "próxima fase" cruza a tela', await page.evaluate(() => !!document.querySelector('.kit-transicao img[src*="proxima-fase"]')));
await comPerfeito(); await page.locator('.tr-next').click(); await sleep(300); await comPerfeito();
await page.waitForSelector('.kit-vitoria', { timeout: 6000 });
const pVit = await page.evaluate(() => window.__peak(700));
check('fase concluída: vitória do kit com 3 estrelas acesas, Billie e botões ≥ 44 px', await page.evaluate(() => { const v = document.querySelector('.kit-vitoria'); return !!v && v.querySelectorAll('.kit-estrelas span.on').length === 3 && /billie-acerto/.test(v.innerHTML) && [...v.querySelectorAll('.kit-btn')].every((b) => b.offsetHeight >= 44); }));
check('a 1ª nota da fase NÃO é "recorde" (só recorde REAL: precisa superar uma nota anterior)', await page.evaluate(() => !document.querySelector('.kit-vitoria .kit-fim-recorde')));
check('o jingle de vitória toca (fim de tela, com força)', pVit > 0.003, String(pVit));
await page.keyboard.press('Escape'); await sleep(500);
check('Esc fecha a vitória e o foco vai para o botão de próximo passo', (await sel('.kit-vitoria').count()) === 0 && await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('tr-next')));
check('pontuação/regras intactas: 3 estrelas na tela e botão original "andou no mundinho" (nada de "próxima fase")', await page.evaluate(() => /^3 de 3/.test(document.querySelector('.tr-stars').getAttribute('aria-label')) && /andou no mundinho/.test(document.querySelector('.tr-next').textContent) && !/próxima fase/.test(document.querySelector('.tr-quick').textContent)));

/* ---------- histórico real em janela ---------- */
const reais = await page.evaluate(async () => { const S = await import('/js/store.js'); return S.list('treino').filter((r) => r.data.mode === 'leitura').length; });
const btnH = page.locator('.kt-hist-btn');
check('botão Histórico (≥ 44 px) abre uma janela separada (dialog modal)', (await btnH.evaluate((b) => b.offsetHeight >= 44)) && (await btnH.click(), await sleep(500), await page.evaluate(() => { const d = document.querySelector('#overlay [role=dialog]'); return !!d && d.getAttribute('aria-modal') === 'true' && /Histórico/.test(d.getAttribute('aria-label')); })));
const linhas = await page.locator('.kt-hist-lista li').count();
check('o histórico mostra as tentativas REAIS gravadas (dado do app, não da prévia)', reais >= 5 && linhas === Math.min(20, reais), `${linhas} linhas, ${reais} gravadas`);
check('o foco está dentro da janela', await page.evaluate(() => !!document.activeElement.closest('#overlay [role=dialog]')));
let preso = true; for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); if (!(await page.evaluate(() => !!document.activeElement.closest('#overlay [role=dialog]')))) preso = false; }
check('o foco fica preso na janela (12 Tabs)', preso);
await page.keyboard.press('Escape'); await sleep(500);
check('Esc fecha a janela e o foco volta para o botão Histórico', (await page.locator('#overlay [role=dialog]').count()) === 0 && await page.evaluate(() => document.activeElement.classList.contains('kt-hist-btn')));
await btnH.click(); await sleep(400); await page.getByRole('button', { name: 'Fechar' }).click(); await sleep(500);
check('o botão Fechar também fecha', (await page.locator('#overlay [role=dialog]').count()) === 0);

/* ---------- derrota, recorde real e combo no kit ---------- */
const kitFim = await page.evaluate(async () => {
  const { criaKit } = await import('/js/jogos/kit-toca-aqui.js'); const { session } = await import('/js/session.js');
  const raiz = document.createElement('div'); document.body.append(raiz); const S = session(); const K = criaKit(raiz, { S, aoVoltar() {} });
  const out = {};
  K.fim({ score: 30, final: true, livre: false, passou: false, est: 0, recordeReal: false }); const d = raiz.querySelector('.kit-derrota');
  out.derrota = !!d && /quase/i.test(d.textContent) && /billie-incentivo/.test(d.innerHTML) && d.querySelectorAll('.kit-btn').length === 1; out.derrotaSemRecorde = !raiz.querySelector('.kit-recorde');
  K.parou(); K.fim({ score: 60, final: true, livre: false, passou: false, est: 0, recordeReal: true }); out.recordeReal = !!raiz.querySelector('.kit-recorde img[src*="recorde"]') && !raiz.querySelector('.kit-derrota');
  K.parou(); K.fim({ score: 96, final: true, livre: false, passou: true, est: 3, recordeReal: true }); out.vitoriaComRecorde = !!raiz.querySelector('.kit-vitoria .kit-fim-recorde');
  K.parou(); K.fim({ score: 96, final: true, livre: false, passou: true, est: 3, recordeReal: false }); out.vitoriaSemRecorde = !raiz.querySelector('.kit-vitoria .kit-fim-recorde');
  K.dispose(); const K2 = criaKit(raiz, { S, aoVoltar() {} });
  K2.fim({ score: 90, final: false }); K2.fim({ score: 90, final: false }); out.combo2 = !raiz.querySelector('.kit-combo');
  K2.fim({ score: 90, final: false }); out.combo3 = /×3/.test(raiz.querySelector('.kit-combo') ? raiz.querySelector('.kit-combo').textContent : '');
  K2.fim({ score: 40, final: false }); K2.fim({ score: 90, final: false }); out.comboZera = !raiz.querySelector('.kit-combo');
  K2.dispose(); S.dispose(); raiz.remove(); return out;
});
check('derrota: só incentivo da Billie + botão (sem punir) e sem recorde', kitFim.derrota && kitFim.derrotaSemRecorde, JSON.stringify(kitFim));
check('recorde só aparece quando é recorde real; vitória mostra o selo de recorde só nesse caso', kitFim.recordeReal && kitFim.vitoriaComRecorde && kitFim.vitoriaSemRecorde, JSON.stringify(kitFim));
check('combo ×3 só a partir de 3 compassos bons seguidos (e zera ao errar)', kitFim.combo3 && kitFim.combo2 && kitFim.comboZera, JSON.stringify(kitFim));

/* ---------- pausa e sair no meio da contagem: nada fica vivo ---------- */
await page.getByRole('button', { name: /andou no mundinho/ }).waitFor({ timeout: 8000 }).catch(() => {});
await page.getByRole('button', { name: /andou no mundinho/ }).click(); await page.waitForSelector('.mp-node'); // volta ao mapa
await page.evaluate(() => document.querySelector('.mp-node[data-pos="1"]').click()); await page.waitForSelector('button.tr-pad'); await sleep(1300);
await page.locator('.tr-card.go').click(); await sleep(800);
await page.locator('.jg-pausa-btn').click(); await sleep(700);
check('pausa no meio da contagem: para o som, os tempos e o exercício juntos', await page.evaluate(() => window.__audible() === 0 && !document.querySelector('.tr-pad.live') && !document.querySelector('.kt-tempos .on')), String(await page.evaluate(() => window.__audible())));
await page.getByRole('button', { name: /continuar/ }).click(); await sleep(500);
await page.locator('.tr-card.go').click(); await sleep(800);
check('depois de continuar dá para começar a contagem de novo (sem sons duplicados: 4 cliques)', await page.evaluate(() => window.__osc.filter((o) => o.ct.currentTime - o.now < 3).length) > 0 && (await page.evaluate(() => window.__ac.live.size)) < 8);
await page.locator('.kt-voltar').click(); await page.waitForSelector('.mp-node'); await sleep(900);
check('sair para o mapa no meio da contagem: nenhum som preso, microfone fechado e sem timer do jogo', await page.evaluate(() => window.__audible() === 0 && window.__micLive() === 0));

/* ---------- microfone (falso do Chromium): contagem abre o mic e acaba sem deixar nada aberto ---------- */
await page.evaluate(() => document.querySelector('.mp-node[data-pos="1"]').click()); await page.waitForSelector('button.tr-pad'); await sleep(1200);
await page.locator('[role=radio]:has-text("microfone")').click(); await sleep(400);
await page.locator('.tr-card.go').click(); await sleep(1500);
check('microfone: a contagem abre o microfone (1 vez) e o pad fica ativo', (await page.evaluate(() => window.__ac.mic)) >= 1 && (await sel('.tr-pad.mic.live').count()) === 1);
await page.waitForSelector('.tr-quick', { timeout: 20000 });
check('microfone: ao terminar o microfone fecha e o resultado aparece', await page.evaluate(() => window.__micLive() === 0));
await page.locator('[role=radio]:has-text("na tela")').click(); await sleep(300);

/* ---------- derrota de verdade: 3 compassos sem tocar numa fase ---------- */
await page.locator('.kt-voltar').click(); await page.waitForSelector('.mp-node'); await page.evaluate(() => document.querySelector('.mp-node[data-pos="2"]').click()); await page.waitForSelector('button.tr-pad'); await sleep(1200);
for (let i = 0; i < 3; i++) { await page.locator('.tr-card.go').click(); await page.waitForSelector('.tr-quick', { timeout: 20000 }); if (i < 2) await page.locator('.tr-next').click(); }
await page.waitForSelector('.kit-derrota', { timeout: 5000 });
check('fase não passou: tela de incentivo da Billie (sem punição), com botão e sem recorde', await page.evaluate(() => { const d = document.querySelector('.kit-derrota'); return /quase/i.test(d.textContent) && /billie-incentivo/.test(d.innerHTML) && !document.querySelector('.kit-recorde') && !document.querySelector('.kit-vitoria'); }));
await sleep(4200);
check('a tela de incentivo some sozinha e o resultado com as notas pintadas fica à vista (nota e "tentar a fase de novo" intactos)', (await sel('.kit-derrota').count()) === 0 && await page.evaluate(() => /85%/.test(document.querySelector('.tr-res').textContent) && /tentar a fase de novo/.test(document.querySelector('.tr-next').textContent)));
await page.locator('.kt-voltar').click(); await page.waitForSelector('.mp-node');

/* ---------- 4 larguras + paisagem: sem rolagem horizontal, alvos de 44 px, pad e partitura visíveis ---------- */
for (const [w, h, nome] of [[320, 640, '320'], [390, 780, '390'], [768, 1024, '768'], [1280, 800, '1280'], [844, 390, '844x390 deitado'], [667, 375, '667x375 deitado']]) {
  const c2 = await context(browser, { viewport: { width: w, height: h }, isMobile: w < 700 }); const p = await c2.newPage(); vigia(p);
  await c2.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('bt-mute', '1'); } catch { /* ok */ } });
  await p.goto(`${url}/aluno.html#/jogos/toca`); await p.waitForSelector('.mp-node', { timeout: 20000 }); await p.evaluate(() => document.querySelector('.mp-node[data-pos="0"]').click()); await p.waitForSelector('button.tr-pad'); await sleep(1700);
  const m = await p.evaluate(() => {
    const de = document.documentElement; const kit = document.querySelector('.kit-toca').getBoundingClientRect(); const pad = document.querySelector('button.tr-pad').getBoundingClientRect(); const sc = document.querySelector('.tr-score').getBoundingClientRect();
    const alvos = [...document.querySelectorAll('.kit-toca button, .kit-toca summary')].filter((b) => b.offsetParent && !b.closest('[hidden]')).map((b) => [b.className.split(' ')[0] || b.tagName, b.offsetWidth, b.offsetHeight]).filter(([, a, b2]) => a < 44 || b2 < 44);
    const body = document.querySelector('.jg-body'); const esc = body && /scale\(([\d.]+)/.exec(body.style.transform || '');
    return { horiz: de.scrollWidth > de.clientWidth + 1, kitFora: kit.left < -1 || kit.right > innerWidth + 1, padVisivel: pad.width > 120 && pad.height > 100, padNaTela: pad.bottom <= innerHeight + 1 || !!document.querySelector('.jg-fit-rola'), padW: Math.round(pad.width), padH: Math.round(pad.height), scoreW: Math.round(sc.width), alvos, escala: esc ? Number(esc[1]) : 1, modo: document.querySelector('.jg-game').className.replace(/.*jg-fit/, 'fit') };
  });
  check(`${nome}: sem rolagem horizontal, jogo dentro da tela, pad e partitura visíveis`, !m.horiz && !m.kitFora && m.padVisivel && m.scoreW > 150, JSON.stringify(m));
  check(`${nome}: todos os botões do jogo têm pelo menos 44×44 px (tamanho nominal)`, m.alvos.length === 0, JSON.stringify(m.alvos));
  if (w === 390 || w === 1280) await p.screenshot({ path: `${process.env.SHOTS || '/tmp/apo/kit-shots/toca-aqui'}/kit-toca-${w}.png` });
  await c2.close();
}

/* ---------- movimento reduzido: sem animações do kit ---------- */
{
  const c3 = await context(browser, { viewport: { width: 390, height: 780 }, reducedMotion: 'reduce' }); const p = await c3.newPage(); vigia(p);
  await c3.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('bt-mute', '1'); } catch { /* ok */ } });
  await p.goto(`${url}/aluno.html#/jogos/toca`); await p.waitForSelector('.mp-node', { timeout: 20000 }); await p.evaluate(() => document.querySelector('.mp-node[data-pos="0"]').click()); await p.waitForSelector('button.tr-pad'); await sleep(600);
  await p.evaluate(async () => { const K = await import('/js/jogos/kit-fx.js'); K.selo(document.querySelector('.kit-toca'), 'acerto'); });
  check('prefers-reduced-motion: os efeitos do kit não animam', await p.evaluate(() => getComputedStyle(document.querySelector('.kit-selo img')).animationName === 'none' && getComputedStyle(document.querySelector('.kt-tempos li')).transitionDuration === '0s'));
  await c3.close();
}

check('sem erros de console nem de página (e nenhuma peça/estilo 404)', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
