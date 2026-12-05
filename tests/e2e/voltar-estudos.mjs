// Área dos alunos: dentro de uma aula, dica ou erro da aba Estudos aparece o botão fixo "‹ estudos" (igual ao "‹ jogos" dos jogos); na lista de Estudos ele some.
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve(); const { browser, ctx } = await launch({ codigo: false }); const page = await ctx.newPage(); await page.setViewportSize({ width: 390, height: 844 });
const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await ctx.route('**/rest/v1/rpc/aluno_codigo_ok', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'false' }));
await ctx.route('**/*.supabase.co/**', (r) => r.fallback());
await page.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('bt-mute', '1'); } catch { /* ok */ } });
const go = async (h) => { await page.goto(url + '/aluno.html' + h); await sleep(1500); };
const botao = () => page.evaluate(() => { const b = document.getElementById('voltar-jogos'); if (!b) return null; const r = b.getBoundingClientRect(); return { txt: b.textContent.trim(), href: b.getAttribute('href'), visivel: !b.hidden && r.width > 0 && getComputedStyle(b).display !== 'none', emJogo: document.documentElement.classList.contains('em-jogo') }; });
await go('#/estudos'); const lista = await botao();
check('lista de Estudos: sem botão de voltar (a barra de baixo fica)', !lista || !lista.visivel);
for (const rota of ['#/estudos/ritmos', '#/estudos/curiosidades', '#/erros']) {
  await go(rota); const b = await botao();
  check(`${rota}: botão "‹ estudos" aparece e leva pra #/estudos`, !!b && b.visivel && b.txt === '‹ estudos' && b.href === '#/estudos', JSON.stringify(b));
}
await go('#/estudos/ritmos'); await page.click('#voltar-jogos'); await sleep(800);
check('tocar no botão volta pra lista de Estudos', (await page.evaluate(() => location.hash)).replace(/\?.*/, '') === '#/estudos');
await go('#/jogos/memoria'); const j = await botao();
check('dentro de um jogo continua "‹ jogos" apontando pra #/jogos', !!j && j.txt === '‹ jogos' && j.href === '#/jogos', JSON.stringify(j));
// de outra aba: Palco -> jogo e Palco -> aula de Estudos mostram também "‹ Palco" (volta pra onde estava)
const origem = () => page.evaluate(() => { const b = document.getElementById('voltar-origem'); if (!b) return null; return { txt: b.textContent.trim(), href: b.getAttribute('href'), visivel: !b.hidden && b.getBoundingClientRect().width > 0 && getComputedStyle(b).display !== 'none' }; });
await go('#/tocar'); await page.evaluate(() => { location.hash = '#/jogos/memoria'; }); await sleep(1500); const o1 = await origem(); const j1 = await botao();
check('Palco -> jogo: aparece "‹ Palco" (volta pro Palco) além do "‹ jogos"', !!o1 && o1.visivel && /Palco/i.test(o1.txt) && /tocar/.test(o1.href) && !!j1 && j1.txt === '‹ jogos', JSON.stringify([o1, j1]));
await go('#/tocar'); await page.evaluate(() => { location.hash = '#/estudos/ritmos'; }); await sleep(1500); const o2 = await origem(); const j2 = await botao();
check('Palco -> aula de Estudos: "‹ Palco" e "‹ estudos"', !!o2 && o2.visivel && /Palco/i.test(o2.txt) && !!j2 && j2.txt === '‹ estudos', JSON.stringify([o2, j2]));
await page.click('#voltar-origem'); await sleep(1000);
check('tocar em "‹ Palco" volta pro Palco e o botão some', /#\/tocar/.test(await page.evaluate(() => location.hash)) && !(await origem() || {}).visivel);
await page.goto('about:blank'); await go('#/jogos/memoria'); check('abrindo o jogo direto (sem vir de outra aba) não aparece o botão de origem', !(await origem() || {}).visivel);
check('sem erros de página', errs.length === 0, errs.join(' | ')); await browser.close(); srv.close(); done();
