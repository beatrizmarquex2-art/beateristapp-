// Paul Rush: joga "no escuro" (movimentos aleatórios, certo e errado, batidas, rampas, arcos) nas 12 fases em alta velocidade: nunca pode dar erro de JS nem travar.
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve(); const { browser, ctx } = await launch(); const page = await ctx.newPage(); await page.setViewportSize({ width: 390, height: 844 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await ctx.route('**/rest/v1/rpc/aluno_acesso', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"tipo":"aluno"}' }));
await page.addInitScript(() => { window.__rushRapido = true; try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); localStorage.setItem('bt-mute', '1'); localStorage.setItem('beaterista-tutorial-visto', '1'); } catch { /* ok */ } });
await page.goto(`${url}/aluno.html#/jogos/paulrush`); await sleep(2300);
const R = () => page.evaluate(() => document.querySelector('.jg-rush').__rush._estado());
let travou = 0; let fins = 0;
for (const n of [2, 5, 8, 11, 12]) {
  await page.evaluate((n) => { const r = document.querySelector('.jg-rush').__rush; r._bot(false); r._comecar(n, true); r._acelera(8); }, n);
  let ult = -1; let parado = 0; const t0 = Date.now();
  while (Date.now() - t0 < 22000) {
    await page.keyboard.press(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'][Math.floor(Math.random() * 4)]); await sleep(110);
    const e = await R(); if (e.tela === 'fim') { fins++; break; }
    if (Math.abs(e.z - ult) < 0.001) parado++; else parado = 0; ult = e.z; if (parado > 12) { travou++; break; }
  }
}
check('nunca travou (a corrida sempre anda até acabar)', travou === 0, `travou ${travou}x`);
check('terminou fases jogando aleatório (batendo ou vencendo)', fins >= 3, `${fins} de 5`);
check('sem erros de JS em 5 fases jogadas no escuro', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
