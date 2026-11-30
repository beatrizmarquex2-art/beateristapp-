// Quem já tem o passe continua vendo a aba "Passe" (adquirir) e o botão compartilhar pra mandar a um amigo.
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve();
async function abrir(codigo, hash) {
  const { browser, ctx } = await launch({ codigo }); const page = await ctx.newPage(); await page.setViewportSize({ width: 390, height: 844 });
  await ctx.route('**/*.supabase.co/**', (r) => r.fallback());
  await page.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('bt-mute', '1'); window.__comp = []; navigator.share = async (d) => { window.__comp.push(d); }; } catch { /* ok */ } });
  await page.goto(`${url}/aluno.html#/${hash}`); await sleep(2200); return { browser, page };
}
{ const { browser, page } = await abrir(true, 'lojinha');
  check('com o passe: 4 abas e uma delas é "Passe"', (await page.locator('.ljv-aba').count()) === 4 && (await page.locator('.ljv-aba[data-aba="passe"]').count()) === 1);
  await page.locator('.ljv-aba[data-aba="passe"]').click(); await sleep(300);
  check('aba Passe mostra o passe pra adquirir (Pix e cartão)', await page.locator('#lj-aba-passe [data-id="passe-pix"]').isVisible() && await page.locator('#lj-aba-passe [data-id="passe-cartao"]').isVisible());
  await page.locator('[data-id="passe-compartilhar"]').click(); await sleep(300);
  const d = await page.evaluate(() => window.__comp[0]);
  check('compartilhar abre a folha com o link do passe', !!d && /jogos\.beaterista\.com\.br\/#\/lojinha\/passe/.test(d.url));
  await page.evaluate(() => { location.hash = '#/lojinha/passe'; }); await sleep(600);
  check('o link #/lojinha/passe abre direto na aba Passe', await page.locator('#lj-aba-passe').isVisible());
  await browser.close(); }
{ const { browser, page } = await abrir(false, 'lojinha');
  check('sem o passe: continua como antes (2 abas, passe à venda embaixo)', (await page.locator('.ljv-aba').count()) === 2 && (await page.locator('#lj-acesso').count()) === 1);
  await browser.close(); }
srv.close(); done();
