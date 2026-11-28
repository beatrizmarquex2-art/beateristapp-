// PaulBox 2.0: mixer (volume/mudo/solo), presets, espaços salvos (sobrevivem a recarregar), loop de ações e endereço novo no vídeo.
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve();
const { browser, ctx } = await launch();
const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); } catch (e) {} });
const shot = (n) => page.screenshot({ path: `${process.env.SHOTS || '/tmp'}/paulbox2-${n}.png` });
const btn = (txt) => page.evaluate((t) => { const b = [...document.querySelectorAll('.pbx-act')].find((x) => x.textContent === t); if (!b) throw new Error('sem botão ' + t); b.click(); }, txt);
const st = () => page.evaluate(() => window.__paulbox.state.join(''));

await page.goto(url + '/aluno.html#/jogos/paulbox'); await sleep(1500);
check('presets, espaços, loop e mixer aparecem', await page.evaluate(() => ['Banda base', 'Samba', 'Rock', 'Pista', 'Calmo', 'salvar', '● loop', 'mixer'].every((t) => [...document.querySelectorAll('.pbx-act')].some((b) => b.textContent === t)) && document.querySelectorAll('.pbx-mini').length >= 9));
check('mixer começa fechado', await page.evaluate(() => document.querySelector('.pbx-mix').hidden));

await btn('Samba'); await sleep(700);
check('preset Samba liga os Pauls certos e muda o andamento', (await st()) === '3200304201' && (await page.evaluate(() => window.__paulbox.bpm)) === 100, await st());
check('sai som com o preset', (await page.evaluate(() => window.__peak(1500))) > 0.01);

await btn('mixer'); await sleep(200);
check('mixer abre com 10 linhas', await page.evaluate(() => !document.querySelector('.pbx-mix').hidden && document.querySelectorAll('.pbx-mrow').length === 10));
await shot('1-mixer');
// mudo na bateria
await page.click('.pbx-mrow[data-id="bateria"] [aria-label="mudo Bateria"]'); await sleep(300);
check('mudo zera o ganho só da bateria', await page.evaluate(() => { const g = window.__paulbox.ganhos; return g[0] < 0.01 && g[1] > 0.5; }));
await page.click('.pbx-mrow[data-id="bateria"] [aria-label="mudo Bateria"]'); await sleep(300);
// volume do baixo ao meio
await page.evaluate(() => { const r = document.querySelector('.pbx-mrow[data-id="baixo"] input'); r.value = '50'; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(300);
check('volume do baixo a 50% abaixa o ganho (curva suave)', await page.evaluate(() => { const g = window.__paulbox.ganhos[1]; return g > 0.15 && g < 0.4; }));
// solo num Paul que está fora: tudo cala
await page.click('.pbx-mrow[data-id="dj"] [aria-label="solo DJ"]'); await sleep(900);
check('solo num Paul que está fora deixa a banda muda', (await page.evaluate(() => window.__peak(700))) < 0.01);
await page.click('.pbx-mrow[data-id="dj"] [aria-label="solo DJ"]'); await sleep(900);
check('tirar o solo devolve o som', (await page.evaluate(() => window.__peak(1500))) > 0.01);
check('mixer fica salvo no aparelho', await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('beaterista-jogos:teste') || localStorage.getItem('beaterista-jogos') || '{}'); const m = o.games && o.games.paulbox && o.games.paulbox.mixer; return !!m && m.vol[1] === 50; }));

// espaços salvos
await btn('Rock'); await sleep(400);
const rock = await st();
await btn('salvar'); await page.click('.pbx-act[aria-label*="espaço 1"]'); await sleep(200);
await btn('Calmo'); await sleep(400);
check('Calmo mudou o palco', (await st()) !== rock);
await page.click('.pbx-act[aria-label^="espaço 1"]'); await sleep(500);
check('espaço 1 devolve a banda salva (estado, andamento e mixer)', (await st()) === rock && (await page.evaluate(() => window.__paulbox.bpm)) === 118 && (await page.evaluate(() => window.__paulbox.mixer.vol[1])) === 50);
await page.reload(); await sleep(1500);
await page.click('.pbx-act[aria-label^="espaço 1"]'); await sleep(600);
check('o espaço sobrevive a recarregar a página', (await st()) === rock);
check('espaço vazio só avisa, não muda nada', await (async () => { const a = await st(); await page.click('.pbx-act[aria-label^="espaço 3"]'); await sleep(200); return (await st()) === a; })());

// loop de ações (4 compassos; Pista = 124 bpm ≈ 7,7 s)
await btn('Pista'); await sleep(500);
await btn('● loop'); await sleep(300);
check('gravando o loop', await page.evaluate(() => window.__paulbox.loop === 'gravando'));
await sleep(1200); await page.click('.pbx-slot[data-id="trompete"]'); // liga o trompete no meio da volta
await sleep(8200);
check('depois de 4 compassos o loop passa a tocar', await page.evaluate(() => window.__paulbox.loop === 'tocando'));
await shot('2-loop');
await page.click('.pbx-slot[data-id="trompete"]'); await page.click('.pbx-slot[data-id="trompete"]'); await page.click('.pbx-slot[data-id="trompete"]'); await page.click('.pbx-slot[data-id="trompete"]'); await sleep(200);
check('trompete saiu na mão (5 toques)', await page.evaluate(() => window.__paulbox.state[6] === 0));
let voltou = false; for (let k = 0; k < 24 && !voltou; k++) { await sleep(500); voltou = await page.evaluate(() => window.__paulbox.state[6] !== 0); }
check('o loop religa o trompete sozinho na volta seguinte', voltou);
await btn('↻ loop · apagar'); await sleep(200);
check('apagar o loop volta ao normal', await page.evaluate(() => window.__paulbox.loop === 'off'));

// vídeo: endereço novo
await page.evaluate(() => { window.__pbxSeg = 2; document.querySelector('.pbx-rec').click(); });
await page.waitForSelector('.pbx-fim video', { timeout: 15000 });
check('o vídeo cita play.beaterista.com.br e não o endereço antigo', await page.evaluate(() => { const t = document.querySelector('.pbx-fim').textContent; return t.includes('play.beaterista.com.br') && !t.includes('jogos.beaterista'); }));
await shot('3-video');
check('sem erro de página', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close(); done();
