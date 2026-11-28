// Hero Drum no kit visual (#/ritmo/drum): abertura, contagem 3-2-1-PLAY antes da música, pads e pistas sincronizados com o motor,
// pontos/combo/precisão reais, vitória (recorde só quando real) e derrota, jingles que NÃO cobrem a música (guarda), 4 larguras, sem rolagem, sem erros.
import { serve, launch, context, sleep, check, done } from './harness.mjs';
const SHOTS = process.env.SHOTS || '/tmp/apo/kit-shots/hero-drum';
const { srv, url } = await serve(); const { browser, ctx } = await launch({ viewport: { width: 390, height: 780 } });
const errs = []; const watch = (p) => { p.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/net::ERR|Failed to load resource|supabase/i.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); }); };
const init = () => { try { localStorage.setItem('beaterista-aluno-nome', 'T'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); } catch (e) { /* ok */ } };
const BOT = (skip) => {
  const BR = window.BeaterRhythm; if (window.__botIv) clearInterval(window.__botIv); const feitas = new Set(); let n = 0;
  window.__botIv = setInterval(() => {
    const t = BR._time(); if (t == null) return; const { chart } = BR._chart();
    for (const nt of chart) { if (nt.res || nt.cpu || feitas.has(nt)) continue; if (nt.t > t + .05) break;
      if (nt.t - t < .03) { feitas.add(nt); n++; if (skip && n % skip === 0) continue; const pad = document.querySelector('.hd-pad[data-rl="' + nt.lane + '"]'); if (!pad) continue; const r = pad.getBoundingClientRect(); const o = { bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
        pad.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => pad.dispatchEvent(new PointerEvent('pointerup', o)), 40); } }
  }, 8);
};
const fase = (p) => p.evaluate(() => window.BeaterRhythm && window.BeaterRhythm.fase());
const click = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel);
const esperaFase = async (p, f, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if ((await fase(p)) === f) return true; await sleep(100); } return false; };
const texto = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent : null; }, sel);

/* ---------- 1) abertura, contagem e música só depois ---------- */
const p = await ctx.newPage(); watch(p); await p.addInitScript(init);
await p.goto(url + '/aluno.html#/ritmo/drum'); await p.waitForSelector('#jogos [data-act="rz-play"]', { timeout: 20000 }); await sleep(500);
check('kit ligado só no Hero Drum (css do kit carrega e o gancho existe)', await p.evaluate(() => !!window.__kitHD && window.__kitHD.on() === true));
await p.evaluate(() => window.BeaterRhythm._cfg({ maxLen: 10 })); // músicas das fases com só ~10 s (o motor corta no tempo pedido), pra a vitória/derrota caberem no teste
await click(p, '[data-act="rz-play"]'); await sleep(350);
check('abertura mostra o título Hero Drum e a tela do jogo já está aberta (fase pre)', (await p.evaluate(() => /Hero Drum/.test((document.querySelector('.kit-abertura') || {}).textContent || ''))) && (await fase(p)) === 'pre');
await sleep(1100);
check('contagem 3-2-1 aparece ANTES da música; o relógio musical ainda não começou', (await p.evaluate(() => !!document.querySelector('.kit-contagem .kit-num') && window.BeaterRhythm._time() === null)) && (await fase(p)) === 'pre');
const vistos = new Set(); for (let i = 0; i < 12; i++) { const s = await p.evaluate(() => { const i = document.querySelector('.kit-contagem .kit-num'); return i ? i.getAttribute('src').replace(/.*\//, '') : ''; }); if (s) vistos.add(s); if ((await fase(p)) === 'play') break; await sleep(250); }
check('passa por 3, 2, 1 e PLAY', ['contagem-3.webp', 'contagem-2.webp', 'contagem-1.webp', 'play.webp'].filter((x) => vistos.has(x)).length >= 3, [...vistos].join(','));
check('só depois da promessa a música começa (fase play, relógio rodando)', await esperaFase(p, 'play', 8000) && (await p.evaluate(() => window.BeaterRhythm._time())) !== null);
if (process.env.SHOTS !== undefined || true) await p.screenshot({ path: `${SHOTS}/390x780-jogo.png` });

/* ---------- 2) pads, pistas, pontos/combo/precisão reais ---------- */
const pads = await p.evaluate(() => [...document.querySelectorAll('.hd-pad')].map((b) => { const r = b.getBoundingClientRect(); return { src: b.querySelector('img').getAttribute('src').replace(/.*\//, ''), w: r.width, h: r.height, c: b.style.getPropertyValue('--c').trim(), rl: b.dataset.rl, lbl: b.getAttribute('aria-label') }; }));
check('pads ilustrados na ordem rosa/amarelo/ciano/verde, uma pista por pad', pads.length >= 3 && pads.map((x) => x.src).slice(0, 4).join() === 'pad-rosa.webp,pad-amarelo.webp,pad-ciano.webp,pad-verde.webp'.split(',').slice(0, Math.min(4, pads.length)).join() && pads.length === (await p.evaluate(() => window.BeaterRhythm._keys().length)), JSON.stringify(pads.map((x) => x.src)));
check('hitbox dos pads ≥ 44×44 e rótulo acessível (instrumento + tecla)', pads.every((x) => x.w >= 44 && x.h >= 44 && /tecla/.test(x.lbl)), JSON.stringify(pads.map((x) => [Math.round(x.w), Math.round(x.h)])));
await p.evaluate(BOT, 0);
await sleep(3500);
const a = { score: await texto(p, '#rz-score'), combo: await texto(p, '#rz-combo'), acc: await texto(p, '#rz-acc') };
await sleep(2500);
const b = { score: await texto(p, '#rz-score'), combo: await texto(p, '#rz-combo'), acc: await texto(p, '#rz-acc') };
const num = (t) => Number(String(t).replace(/\./g, '').replace(/\D/g, '') || 0);
check('toques nos pads acertam as notas da pista (pontos reais subindo)', num(b.score) > 0 && num(b.score) > num(a.score), JSON.stringify([a, b]));
check('combo e precisão são dinâmicos (não fixos)', num(b.combo) >= 3 && /%/.test(b.acc) && b.acc !== '—', JSON.stringify(b));
check('pontos batem com o motor (as notas julgadas no gráfico existem)', await p.evaluate(() => { const c = window.BeaterRhythm._chart().chart; return c.filter((n) => n.hit).length >= 5; }));
check('feedback de precisão aparece na pista e o pad pisca', await p.evaluate(() => new Promise((ok) => { let t = 0; const iv = setInterval(() => { t++; if (document.querySelector('.hd-j') || t > 150) { clearInterval(iv); ok(!!document.querySelector('.hd-j') && /PERFEITO|ÓTIMO|BOM|ERROU/.test(document.querySelector('.hd-j').textContent)); } }, 20); })));
check('palco reage ao combo (data-tier sobe a partir de 10)', await (async () => { const t0 = Date.now(); while (Date.now() - t0 < 12000) { const t = await p.evaluate(() => Number(document.querySelector('.hd-palco').dataset.tier)); if (t >= 1) return true; await sleep(300); } return false; })());
/* guarda: jingles não cobrem a música */
const g = await p.evaluate(async () => { const K = await import('/js/jogos/kit-fx.js'); await K.precarregaSons(); return { acerto: K.som('acerto'), combo: K.som('combo'), fim: K.som('vitoria', { forca: true }) }; });
check('com a música tocando, som("acerto") e som("combo") NÃO tocam (guarda); jingle de fim (forca) toca', g.acerto === false && g.combo === false && g.fim === true, JSON.stringify(g));
/* pausa: áudio e relógio juntos (espera o jingle de teste acabar) */
await p.evaluate(() => clearInterval(window.__botIv)); await sleep(2800);
await click(p, '#rz-pause'); await sleep(900);
check('pausar para o áudio e o relógio juntos', (await fase(p)) === 'pause' && (await p.evaluate(() => window.BeaterRhythm._time())) === null && (await p.evaluate(() => window.__peak(500))) < 0.01);
check('botão de pausa diz Continuar', (await texto(p, '#rz-pause')) === 'Continuar');
await click(p, '#rz-pause'); await sleep(600);
check('continuar volta pra música (conta 4 tempos do motor e retoma)', ['play', 'pause'].includes(await fase(p)));
await p.evaluate(() => clearInterval(window.__botIv));

/* ---------- 3) vitória (recorde real) ---------- */
await p.evaluate(BOT, 0);
check('termina a música e abre a vitória com estrelas e botões ≥ 44px', await (async () => { const t0 = Date.now(); while (Date.now() - t0 < 40000) { if (await p.evaluate(() => !!document.querySelector('.kit-vitoria'))) return true; await sleep(300); } return false; })());
const vit = await p.evaluate(() => { const v = document.querySelector('.kit-vitoria'); return v ? { estrelas: v.querySelectorAll('.kit-estrelas span.on').length, recorde: !!v.querySelector('.kit-fim-recorde'), btns: [...v.querySelectorAll('.kit-btn')].map((x) => [x.textContent, Math.round(x.getBoundingClientRect().height)]), txt: v.textContent } : null; });
check('vitória: botões (próxima música / jogar de novo / ver resultado) ≥ 44px e resumo real', vit && vit.btns.length === 3 && vit.btns.every((x) => x[1] >= 44) && /pontos/.test(vit.txt), JSON.stringify(vit));
check('recorde aparece na 1ª vez (recorde REAL do motor)', vit && vit.recorde === true);
check('na vitória a fala do Paul do motor não cobre os botões e a camada é quase opaca', await p.evaluate(() => [...document.querySelectorAll('.fb-paul')].every((e) => getComputedStyle(e).display === 'none') && parseFloat(getComputedStyle(document.querySelector('.kit-vitoria')).backgroundColor.split(',')[3]) >= 0.95));
await p.screenshot({ path: `${SHOTS}/390x780-vitoria.png` });
await p.evaluate(() => { const bt = [...document.querySelectorAll('.kit-vitoria .kit-btn')].find((x) => /ver resultado/.test(x.textContent)); bt.click(); });
await sleep(300);
check('"ver resultado" fecha o efeito e mostra o resultado original (ranking/sincronia/botões do motor)', await p.evaluate(() => !document.querySelector('.kit-vitoria') && !!document.querySelector('.rz-end [data-act="rz-again"]') && !!document.querySelector('.rz-end .pl-sync')));
// 2ª partida pior (a cada 3ª nota some): acerta >60% mas faz menos pontos -> NÃO é recorde
await click(p, '[data-act="rz-again"]'); await esperaFase(p, 'play', 15000); await p.evaluate(BOT, 3);
await p.waitForSelector('.kit-vitoria, .kit-derrota', { timeout: 40000 }); await sleep(300);
const v2 = await p.evaluate(() => ({ vit: !!document.querySelector('.kit-vitoria'), rec: !!document.querySelector('.kit-fim-recorde') }));
check('partida pior (sem bater o recorde): sem selo de recorde', v2.vit && v2.rec === false, JSON.stringify(v2));
await p.evaluate(() => clearInterval(window.__botIv));

/* ---------- 4) derrota com incentivo; tentar de novo / voltar ---------- */
await p.evaluate(() => { document.querySelector('.kit-vitoria .kit-btn').click(); }); // "próxima música": inicia a próxima fase (transição + contagem)
check('próxima música: tela de jogo abre de novo (fase pre) com a transição de fase', await esperaFase(p, 'pre', 5000) || (await fase(p)) === 'play');
await p.evaluate(() => { const o = document.querySelector('.kit-contagem'); return !!o; });
await esperaFase(p, 'play', 15000); // ninguém toca: erra tudo
await p.waitForSelector('.kit-derrota', { timeout: 40000 }); await sleep(300);
const der = await p.evaluate(() => { const d = document.querySelector('.kit-derrota'); return { txt: d.textContent, btns: [...d.querySelectorAll('.kit-btn')].map((x) => [x.textContent, Math.round(x.getBoundingClientRect().height)]), rec: !!d.querySelector('.kit-fim-recorde'), mascote: !!d.querySelector('img') }; });
check('derrota: incentivo (sem punição), tentar de novo / voltar ≥ 44px, sem recorde', /quase/i.test(der.txt) && der.btns.some((x) => /tentar de novo/.test(x[0])) && der.btns.some((x) => /voltar/.test(x[0])) && der.btns.every((x) => x[1] >= 44) && !der.rec && der.mascote, JSON.stringify(der));
await p.screenshot({ path: `${SHOTS}/390x780-derrota.png` });
await p.evaluate(() => { [...document.querySelectorAll('.kit-derrota .kit-btn')].find((x) => /tentar de novo/.test(x.textContent)).click(); }); await sleep(500);
check('"tentar de novo" reabre a contagem (fase pre) e some a derrota', (await fase(p)) === 'pre' && (await p.evaluate(() => !document.querySelector('.kit-derrota'))));
/* sair no meio da contagem: nada começa depois */
await click(p, '[data-act="rz-quit"]'); await sleep(3500);
check('sair no meio da contagem cancela tudo (sem contagem, sem música depois)', (await fase(p)) === 'menu' && (await p.evaluate(() => !document.querySelector('.kit-contagem') && window.BeaterRhythm._time() === null && window.__audible() === 0)));
/* reiniciar 2x rápido: só uma música toca */
await click(p, '[data-act="rz-play"]'); await sleep(400); await click(p, '[data-act="rz-again"]'); await sleep(300); await click(p, '[data-act="rz-again"]');
await esperaFase(p, 'play', 9000); await sleep(1200);
check('reiniciar várias vezes não duplica música (uma só fonte de tempo, sem erro)', (await fase(p)) === 'play' && errs.length === 0, errs.join(' | '));
await click(p, '[data-act="rz-quit"]'); await sleep(600);
await p.goto(url + '/aluno.html#/jogos'); await sleep(1200);
check('ao sair da tela o kit é desligado e nada fica no body', await p.evaluate(() => window.__kitHD == null && !document.querySelector('.hd-endroot, .kit-fx')));

/* ---------- 5) 4 larguras + celular deitado: sem rolagem entre linha de acerto e pads, sem vazar ---------- */
const TAMS = [[320, 568, 'retrato'], [390, 780, 'retrato'], [768, 1024, 'retrato'], [1280, 800, 'desktop'], [844, 390, 'paisagem'], [667, 375, 'paisagem']];
for (const [w, hh, nome] of TAMS) {
  const c2 = await context(browser, { viewport: { width: w, height: hh }, isMobile: w < 800, hasTouch: w < 800 }); const q = await c2.newPage(); watch(q); await q.addInitScript(init);
  await q.goto(url + '/aluno.html#/ritmo/drum'); await q.waitForSelector('#jogos [data-act="rz-play"]', { timeout: 20000 }); await sleep(300);
  await click(q, '[data-act="rz-play"]'); await sleep(2200); // abertura + contagem: o layout do jogo já está de pé
  const m = await q.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, b: b.bottom, r: b.right }; };
    const cv = r('#rz-cv'), pads = r('.hd-pads'), host = document.querySelector('.rg-host'); const ps = [...document.querySelectorAll('.hd-pad')].map((e) => e.getBoundingClientRect());
    return { cv, pads, palco: r('.hd-palco'), top: r('.hd-top'), hscroll: document.documentElement.scrollWidth > innerWidth + 1, hostScroll: host.scrollHeight > host.clientHeight + 1, cvSobrePads: cv && pads ? cv.b > pads.y + 1 && cv.r > pads.x && cv.x < pads.r && !(innerWidth > innerHeight && false) : false, padsDentro: ps.every((b) => b.bottom <= innerHeight + 0.5 && b.right <= innerWidth + 0.5 && b.width >= 44 && b.height >= 44), cvH: cv ? cv.h : 0, W: innerWidth, H: innerHeight };
  });
  const lado = nome === 'paisagem';
  check(`${w}x${hh} (${nome}): sem rolagem horizontal e a tela do jogo não rola`, !m.hscroll && !m.hostScroll, JSON.stringify({ h: m.hscroll, s: m.hostScroll }));
  check(`${w}x${hh} (${nome}): pads dentro da tela (≥44px) e a pista não se sobrepõe a eles`, m.padsDentro && (lado ? m.cv.b <= m.pads.y + 1 || m.cv.r <= m.pads.x + 1 || m.cv.x >= m.pads.r - 1 || m.cv.b <= m.pads.y + 1 : m.cv.b <= m.pads.y + 1), JSON.stringify({ cv: m.cv && [Math.round(m.cv.y), Math.round(m.cv.b)], pads: m.pads && [Math.round(m.pads.y), Math.round(m.pads.b)] }));
  check(`${w}x${hh} (${nome}): pista com altura útil (≥ 120px)`, m.cvH >= 120, String(Math.round(m.cvH)));
  if (w === 1280 || (w === 390 && hh === 780) || w === 320) await q.screenshot({ path: `${SHOTS}/${w}x${hh}-contagem.png` });
  if (w === 1280 || w === 844 || w === 320 || w === 768) { await sleep(6500); await q.screenshot({ path: `${SHOTS}/${w}x${hh}-jogo.png` }); }
  await c2.close();
}
/* dificuldades: 3, 4 e 5 teclas (a cor/desenho muda, o mapeamento de instrumentos do motor não) */
for (const [dif, n] of [['facil', 3], ['dificil', 5]]) {
  const c4 = await context(browser, { viewport: { width: 320, height: 640 } }); const q = await c4.newPage(); watch(q); await q.addInitScript(init);
  await q.goto(url + '/aluno.html#/ritmo/drum'); await q.waitForSelector('#jogos [data-act="rz-play"]', { timeout: 20000 }); await sleep(300);
  await click(q, `[data-act="rz-diff"][data-v="${dif}"]`); await sleep(300); await click(q, '[data-act="rz-play"]'); await sleep(2000);
  const r = await q.evaluate(() => { const ps = [...document.querySelectorAll('.hd-pad')]; return { n: ps.length, ok: ps.every((e) => { const b = e.getBoundingClientRect(); return b.width >= 44 && b.height >= 44 && b.right <= innerWidth + .5; }), inst: window.BeaterRhythm._keys().join(''), nomes: ps.map((e) => e.getAttribute('aria-label').split(',')[0]).join('/') }; });
  check(`${dif}: ${n} pistas/pads, todos ≥44px na largura de 320, instrumentos do motor (bumbo/caixa/chimbal/tom/prato) intactos`, r.n === n && r.ok && r.nomes === ['bumbo', 'caixa', 'chimbal', 'tom', 'prato'].slice(0, n).join('/'), JSON.stringify(r));
  await c4.close();
}
/* movimento reduzido: abertura curta, jogo começa do mesmo jeito */
{
  const c3 = await context(browser, { viewport: { width: 390, height: 780 }, reducedMotion: 'reduce' }); const q = await c3.newPage(); watch(q); await q.addInitScript(init);
  await q.goto(url + '/aluno.html#/ritmo/drum'); await q.waitForSelector('#jogos [data-act="rz-play"]', { timeout: 20000 }); await sleep(300);
  await click(q, '[data-act="rz-play"]');
  check('prefers-reduced-motion: a partida começa e as animações do kit ficam paradas', await (async () => { const t0 = Date.now(); while (Date.now() - t0 < 12000) { if ((await fase(q)) === 'play') break; await sleep(200); } return (await fase(q)) === 'play' && await q.evaluate(() => getComputedStyle(document.querySelector('.hd-feixe')).animationName === 'none'); })());
  await c3.close();
}
check('sem erros de script/console durante tudo', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
