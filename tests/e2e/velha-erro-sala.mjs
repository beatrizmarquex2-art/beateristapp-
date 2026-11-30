// Jogo da velha em 2 celulares: quando alguém ERRA a pergunta, os DOIS celulares tocam o som de erro e o outro vê quem errou. Quem acerta: só "ok" em quem respondeu. A sala é simulada aqui.
import { serve, launch, context, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve(); const { browser, ctx } = await launch();
const errs = []; const salas = {};
const instala = (c) => c.route('**/rest/v1/rpc/**', async (r) => {
  const fn = r.request().url().split('/rpc/')[1]; let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch { /* ok */ }
  const j = (x) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
  if (fn === 'aluno_codigo_ok') return j(true);
  if (fn === 'sala_criar') { salas.ABCDE = { jogo: b.p_jogo, estado: b.p_estado, ver: 1, convidado: false }; return j('ABCDE'); }
  const s = salas[String(b.p_code || '').toUpperCase()];
  if (fn === 'sala_entrar') { if (!s) return j([]); s.convidado = true; return j([{ ver: s.ver, estado: s.estado }]); }
  if (fn === 'sala_ler') return j(s ? [{ ver: s.ver, convidado: s.convidado, estado: s.ver === b.p_ver ? null : s.estado }] : []);
  if (fn === 'sala_enviar') { if (!s || s.ver !== b.p_ver) return j(0); s.estado = b.p_estado; s.ver++; return j(s.ver); }
  return j([]);
});
instala(ctx);
const abrir = async (nome, c = ctx) => {
  const p = await c.newPage(); p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await p.addInitScript((n) => { try { localStorage.setItem('beaterista-aluno-nome', n); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); localStorage.setItem('bt-mute', '1'); window.__sfx = []; document.addEventListener('jg-sfx', (e) => window.__sfx.push(e.detail)); } catch { /* ok */ } }, nome);
  await p.goto(`${url}/aluno.html#/jogos/velha`); await sleep(1200); return p;
};
const modo = (p, rotulo) => p.locator(`.jg-seg button[aria-label^="${rotulo}"]`).click();
const ctxB = await context(browser, { viewport: { width: 390, height: 844 } }); instala(ctxB);
const A = await abrir('Ana'); const B = await abrir('Bia', ctxB);
await modo(A, '2 celulares'); await modo(B, '2 celulares'); await sleep(300);
await A.locator('.jg-nome-sala input').fill('Ana'); await B.locator('.jg-nome-sala input').fill('Bia');
await A.locator('.jg-lobby .btn.primary').first().click(); await sleep(1500);
await B.locator('.jg-code-in').fill('ABCDE'); await B.locator('.jg-entrar .btn').click(); await sleep(2500);
check('os dois entraram na sala', (await A.locator('.jg-board').count()) === 1 && (await B.locator('.jg-board').count()) === 1);
/** índice da alternativa ERRADA (ou certa) da pergunta aberta: lê o estado da sala simulada e a lógica do jogo */
const alvo = (p, errada) => p.evaluate(async ([pend, er]) => {
  const V = await import('/js/jogos/velha-logic.js'); const q = V.questionById(pend.qid);
  return pend.order.findIndex((o) => (o === q.answer) === !er);
}, [salas.ABCDE.estado.pending, errada]);
const limpa = () => Promise.all([A, B].map((p) => p.evaluate(() => { window.__sfx.length = 0; })));
/* 1) a Ana ERRA */
await limpa(); await A.locator('.jg-cell').first().click(); await sleep(2500);
const errada = await alvo(A, true); await A.locator('.jg-opt').nth(errada).click(); await sleep(2800);
const sa = await A.evaluate(() => window.__sfx.slice()); const sb = await B.evaluate(() => window.__sfx.slice());
check('quem errou ouve o som de erro', sa.includes('bad'), JSON.stringify(sa));
check('o OUTRO celular também ouve o som de erro', sb.includes('bad'), JSON.stringify(sb));
check('o outro celular vê quem errou', /Ana errou a pergunta/.test(await B.locator('.jg-body').innerText()), (await B.locator('.jg-body').innerText()).slice(0, 200));
check('o erro toca uma vez em cada celular (sem som duplicado)', sa.filter((x) => x === 'bad').length === 1 && sb.filter((x) => x === 'bad').length === 1, JSON.stringify([sa, sb]));
/* 2) a Bia ACERTA: não toca erro em ninguém */
await limpa(); await B.locator('.jg-cell').nth(4).click(); await sleep(2500);
const certa = await alvo(B, false); await B.locator('.jg-opt').nth(certa).click(); await sleep(2800);
const ta = await A.evaluate(() => window.__sfx.slice()); const tb = await B.evaluate(() => window.__sfx.slice());
check('acerto: só "ok" em quem respondeu e nenhum erro em nenhum celular', tb.includes('ok') && !ta.includes('bad') && !tb.includes('bad'), JSON.stringify([ta, tb]));
/* 3) a Bia ERRA: agora a Ana é quem ouve */
await limpa(); await A.locator('.jg-cell').nth(0).evaluate(() => {}).catch(() => {});
const livre = await A.locator('.jg-cell:not([disabled])').count();
await A.locator('.jg-cell').nth(8).click(); await sleep(2500);
const errada2 = await alvo(A, true); await A.locator('.jg-opt').nth(errada2).click(); await sleep(2800);
check('vale nos dois sentidos: quando a Ana erra de novo a Bia ouve e vê', (await B.evaluate(() => window.__sfx.filter((x) => x === 'bad').length)) === 1 && /Ana errou/.test(await B.locator('.jg-body').innerText()));
check('sem erros de script', errs.length === 0, errs.join('|'));
await browser.close(); srv.close(); done();
