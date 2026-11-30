// Meu álbum: criar figurinha lá dentro (foto por selfie/câmera/galeria, momento, legenda e data), escolher onde colar, mudar de lugar,
// pôr na capa (até 3 favoritas) e compartilhar/salvar. A legenda e a data ficam só no álbum. Tudo só neste aparelho.
import { serve, launch, sleep, check, done } from './harness.mjs';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const { srv, url } = await serve(); const { browser, ctx } = await launch();
const page = await ctx.newPage(); await page.setViewportSize({ width: 390, height: 844 }); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await ctx.route('**/rest/v1/rpc/aluno_acesso', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"tipo":"aluno"}' }));
await ctx.route('**/rest/v1/rpc/aluno_codigo_ok', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'true' }));
await page.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); localStorage.setItem('bt-mute', '1'); } catch (e) {} });
// uma foto de verdade (PNG 600x800 colorido) pra escolher na galeria
const png = path.join(os.tmpdir(), `foto-album-${process.pid}.png`);
await (async () => { const p2 = await ctx.newPage(); await p2.goto('about:blank'); const b64 = await p2.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 600, 800); gr.addColorStop(0, '#d6102b'); gr.addColorStop(1, '#17365b'); g.fillStyle = gr; g.fillRect(0, 0, 600, 800); g.fillStyle = '#ffd166'; g.beginPath(); g.arc(300, 330, 150, 0, 7); g.fill(); return c.toDataURL('image/png').split(',')[1]; }); fs.writeFileSync(png, Buffer.from(b64, 'base64')); await p2.close(); })();
await page.goto(url + '/aluno.html#/album/Minhas'); await page.waitForSelector('.ma', { timeout: 20000 }); await sleep(900);

check('o botão "criar figurinha" mora no Meu álbum', (await page.locator('.ma [data-acao=criar-figurinha]').count()) === 1);
await page.locator('.ma [data-acao=criar-figurinha]').click(); await page.waitForSelector('.ca', { timeout: 8000 });
check('a folha de criar tem foto, momentos, legenda e data', await page.evaluate(() => !!document.querySelector('.ca [data-acao=escolher-foto]') && document.querySelectorAll('.ca-chips button').length >= 4 && !!document.querySelector('.ca input[aria-label=legenda]') && !!document.querySelector('.ca input[type=date]')));
await page.locator('.ca [data-acao=escolher-foto]').click(); await sleep(300);
check('escolher foto abre selfie, câmera e galeria', (await page.locator('.fo-op').evaluateAll((l) => l.map((b) => b.dataset.origem).join(','))) === 'selfie,camera,galeria');
const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.fo-op[data-origem=galeria]').click()]); await fc.setFiles(png);
await page.waitForSelector('.ca .pf-canvas:not(.sem)', { timeout: 15000 }); await sleep(600);
await page.locator('.ca-chips button', { hasText: 'baqueta quebrada' }).click();
check('tocar num momento preenche a legenda', (await page.inputValue('.ca input[aria-label=legenda]')) === 'baqueta quebrada');
await page.fill('.ca input[type=date]', '2026-11-12');
await page.fill('.ca input[aria-label="nome na cartinha"]', 'Teste'); await sleep(400);
check('nesta folha não tem botão de baixar/postar (isso fica na figurinha já criada)', (await page.locator('.ca .fig-share').count()) === 0);
await page.locator('.ca button', { hasText: 'criar e guardar' }).click(); await page.waitForSelector('.ma-solta', { timeout: 15000 }); await sleep(500);
check('a figurinha criada fica "pra colar" e já vem escolhida (é só tocar no espaço)', (await page.locator('.ma-solta.on').count()) === 1 && /toque num espaço vazio/i.test(await page.textContent('.ma-mao-top')));
await page.locator('.lv-slot.hand').nth(2).click(); await sleep(900);
const legenda1 = await page.evaluate(() => [...document.querySelectorAll('.lv-slot.got .lv-cap')].map((e) => e.textContent.trim()).join('|'));
check('colou no espaço que a pessoa escolheu (3º da página 1)', await page.evaluate(() => document.querySelector('.lv-slot.got')?.dataset.slot === '3'), legenda1);
check('embaixo do espaço aparecem a legenda e a data', /baqueta quebrada · 12 nov/.test(legenda1), legenda1);
// abrir, favorita e mudar de lugar
await page.locator('.lv-slot.got').first().click(); await page.waitForSelector('.fig-detail', { timeout: 8000 }); await sleep(600);
check('na folha da figurinha: legenda e data, e os botões compartilhar e salvar', /baqueta quebrada · 12 nov/.test(await page.textContent('.fig-detail .ma-info')) && (await page.locator('.fig-detail [data-acao=compartilhar]').count()) === 1 && (await page.locator('.fig-detail [data-acao=salvar]').count()) === 1);
await page.locator('.fig-detail [data-acao=favorita]').click(); await sleep(900);
check('a favorita aparece na capa do álbum', await page.evaluate(() => !!document.querySelector('.cv-meu image[href^="blob:"]')));
await page.locator('.lv-slot.got').first().click(); await page.waitForSelector('.fig-detail'); await sleep(400);
await page.locator('.fig-detail [data-acao=mudar-de-lugar]').click(); await sleep(900);
check('"mudar de lugar" solta a figurinha e deixa escolher outro espaço', (await page.locator('.ma-solta.on').count()) === 1 && (await page.locator('.lv-slot.got').count()) === 0);
await page.locator('.lv-slot.hand').nth(0).click(); await sleep(900);
check('colou no outro espaço (o 1º)', await page.evaluate(() => document.querySelector('.lv-slot.got')?.dataset.slot === '1'));
check('a legenda e a data foram junto', /baqueta quebrada · 12 nov/.test(await page.evaluate(() => document.querySelector('.lv-slot.got .lv-cap').textContent)));
// salvar = baixa a imagem (sem abrir o menu de compartilhar)
await page.locator('.lv-slot.got').first().click(); await page.waitForSelector('.fig-detail .fig-prev[src^="data:"]', { timeout: 15000 });
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), page.locator('.fig-detail [data-acao=salvar]').click()]); const b = fs.readFileSync(await dl.path());
check('salvar baixa um PNG (formato escolhido na própria folha)', b.readUInt32BE(16) > 500 && /\.png$/.test(dl.suggestedFilename()), dl.suggestedFilename());
check('sem erros de página', errs.length === 0, errs.join(' | '));
fs.rmSync(png, { force: true }); await browser.close(); srv.close(); process.exit(done() ? 1 : 0);
