// Minha identidade musical (aba Perfil): 27 estilos com ícones ilustrados, até 3 favoritos, estilo próprio moderado, salvar, mostrar no cartão e guardar.
import { serve, launch, sleep, check, done } from './harness.mjs';
const { srv, url } = await serve(); const { browser, ctx } = await launch();
const errs = []; const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await ctx.route('**/rest/v1/rpc/aluno_acesso', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"tipo":"aluno"}' }));
await ctx.route('**/rest/v1/rpc/aluno_codigo_ok', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: 'true' }));
await page.addInitScript(() => { try { localStorage.setItem('beaterista-aluno-nome', 'Teste'); localStorage.setItem('beaterista-aluno-codigo', 'TESTE1'); } catch (e) {} });
const SHOTS = process.env.SHOTS || '/tmp/apo/im';
await page.goto(url + '/aluno.html#/perfil'); await page.waitForSelector('.im-card', { timeout: 15000 }); await sleep(600);
check('título, subtítulo e botão nos textos combinados', await page.evaluate(() => document.querySelector('.im-titulo').textContent === 'MINHA IDENTIDADE MUSICAL' && document.querySelector('.im-sub').textContent === 'quais estilos fazem parte da sua história?' && document.querySelector('.im-salvar').textContent === 'salvar preferências'));
check('os 5 grupos oficiais aparecem juntos em 3 blocos e os 27 estilos estão todos lá', await page.evaluate(() => document.querySelectorAll('.im-grupo').length === 3 && document.querySelectorAll('.im-op').length === 27 && [...document.querySelectorAll('.im-grupo legend')].map((l) => l.textContent).join('|') === 'Rock & alternativo|Música brasileira · Pop & urbano|Eletrônica & atmosférica · Outros universos musicais'));
check('a escolha de estilos é só texto: nenhum ícone nem emoji nas fichas', await page.evaluate(() => [...document.querySelectorAll('.im-op')].every((b) => !b.querySelector('.im-ic') && !/\p{Extended_Pictographic}/u.test(b.textContent))));
check('visual dourado (igual ao passe) e sem emoji nem símbolos de texto (✓ × ★ ♪) na seção', await page.evaluate(() => { const c = document.querySelector('.im-card'); const bg = getComputedStyle(c).backgroundImage; return /linear-gradient/.test(bg) && !/[\u2713\u2714\u00d7\u2715\u2605\u266a]|\p{Extended_Pictographic}/u.test(c.textContent) && c.querySelectorAll('.im-ic').length === 0 && getComputedStyle(c).borderTopWidth === '0px'; }));
check('alvos de toque de 44 px ou mais (a ficha é pequena, mas a área de toque tem 44 px) e rótulos acessíveis', await page.evaluate(() => [...document.querySelectorAll('.im-op')].every((b) => { const r = b.getBoundingClientRect(); const x = r.x + r.width / 2; const ps = getComputedStyle(b, '::before'); return r.height >= 30 && ps.content !== 'none' && parseFloat(ps.top) <= -7 && parseFloat(ps.bottom) <= -7; }) && [...document.querySelectorAll('.im-salvar, .im-add')].every((b) => { const r = b.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }) && [...document.querySelectorAll('.im-op')].every((b) => b.getAttribute('role') === 'checkbox' && b.getAttribute('aria-label'))));
check('o botão de salvar começa desabilitado (nada mudou)', await page.evaluate(() => document.querySelector('.im-salvar').disabled === true));
const clica = (nome) => page.evaluate((n) => [...document.querySelectorAll('.im-op')].find((b) => b.getAttribute('aria-label') === n).click(), nome);
await clica('Rock clássico'); await clica('Bossa nova'); await clica('Lo-fi');
check('escolhe até 3 e o contador acompanha', await page.evaluate(() => /3 de 3/.test(document.querySelector('.im-cont').textContent) && document.querySelectorAll('.im-op.on').length === 3 && document.querySelector('.im-escolhidos li') !== null && document.querySelector('.im-salvar').disabled === false));
await clica('Pop');
check('o 4º estilo é recusado com aviso (e não entra)', await page.evaluate(() => document.querySelectorAll('.im-op.on').length === 3 && /no máximo 3/.test(document.querySelector('.im-erro').textContent)));
await page.screenshot({ path: `${SHOTS}-390-escolhidos.png`, fullPage: true });
await page.evaluate(() => { document.querySelector('.im-campo').value = 'porra'; document.querySelector('.im-add').click(); });
check('estilo próprio: palavra proibida é recusada (moderação da plataforma)', await page.evaluate(() => /não pode/.test(document.querySelector('.im-erro').textContent) && document.querySelectorAll('.im-escolhidos li').length === 3));
await page.evaluate(() => { document.querySelector('.im-campo').value = 'Samba rock'; document.querySelector('.im-add').click(); });
check('estilo próprio: com 3 já escolhidos pede pra tirar um', await page.evaluate(() => /tire um/.test(document.querySelector('.im-erro').textContent)));
await page.evaluate(() => document.querySelector('.im-x[aria-label="tirar Lo-fi"]').click());
await page.evaluate(() => { document.querySelector('.im-campo').value = 'Samba rock'; document.querySelector('.im-add').click(); });
check('estilo próprio: tirando um, o da pessoa entra ', await page.evaluate(() => [...document.querySelectorAll('.im-escolhidos li span:not(.im-ic)')].map((s) => s.textContent).includes('Samba rock') && document.querySelectorAll('.im-op.on').length === 2));
await page.evaluate(() => document.querySelector('.im-salvar').click()); await sleep(300);
check('salvar mostra "seu universo musical está tomando forma!"', await page.evaluate(() => document.querySelector('.im-msg').textContent === 'seu universo musical está tomando forma!'));
check('os estilos aparecem no cartão de perfil', await page.evaluate(() => [...document.querySelectorAll('.pf-estilos .im-chip')].map((c) => c.textContent.trim()).join('|') === 'Rock clássico|Bossa nova|Samba rock'));
check('aparecem sugestões (artistas, curiosidade, estudar, jogos e desafio) sem fechar nada', await page.evaluate(() => { const t = document.querySelector('.im-sug').textContent; return /artistas pra conhecer/.test(t) && /você sabia/.test(t) && /pra estudar/.test(t) && /jogos pra experimentar/.test(t) && /desafio/.test(t) && /todos os estilos e artistas continuam abertos/.test(t); }));
check('salvo na conta do aluno: no aparelho e na nuvem (paraNuvem leva os 3)', await page.evaluate(async () => { const P = await import('/js/inicio-perfil.js'); const n = P.paraNuvem(); return P.estilos().join() === 'rock-classico,bossa-nova,x:Samba rock' && Array.isArray(n.s) && n.s.length === 3 && n.e === 'Rock clássico'; }));
await page.screenshot({ path: `${SHOTS}-390-salvo.png`, fullPage: true });
/* recarregar: continua lá, e dá pra alterar depois */
await page.goto('about:blank'); await page.goto(url + '/aluno.html#/perfil'); await page.waitForSelector('.im-card'); await sleep(500);
check('depois de recarregar as escolhas continuam marcadas', await page.evaluate(() => document.querySelectorAll('.im-op.on').length === 2 && document.querySelectorAll('.im-escolhidos li').length === 3 && /3 de 3/.test(document.querySelector('.im-cont').textContent)));
await page.evaluate(() => document.querySelector('.im-x[aria-label="tirar Samba rock"]').click()); await page.evaluate(() => [...document.querySelectorAll('.im-op')].find((b) => b.getAttribute('aria-label') === 'Reggae').click()); await page.evaluate(() => document.querySelector('.im-salvar').click()); await sleep(200);
check('dá pra alterar as preferências a qualquer momento', await page.evaluate(async () => { const P = await import('/js/inicio-perfil.js'); return P.estilos().join() === 'rock-classico,bossa-nova,reggae' && [...document.querySelectorAll('.pf-estilos .im-chip')].map((c) => c.textContent.trim()).join('|') === 'Rock clássico|Bossa nova|Reggae'; }));
/* compatibilidade com o "estilo" antigo do passe e limpeza do que vem de fora */
check('o estilo antigo do passe vira o 1º favorito e dados ruins da nuvem são limpos', await page.evaluate(async () => { const P = await import('/js/inicio-perfil.js'); P.gravarEstilos([]); P.gravar('e', 'pop'); const a = P.estilos().join(); P.daNuvem({ t: Date.now() + 1000, s: ['mpb', 'porra', 'x:porra', 'nao-existe', 'pop', 'blues', 'rap'] }); return a === 'pop' && P.estilos().join() === 'mpb,pop,blues'; }));
/* o cartão do perfil na sala só leva os estilos limpos */
check('cartão do perfil na sala: estilos aparecem com ícone e só os válidos passam', await page.evaluate(async () => { const PS = await import('/js/jogos/perfil-sala.js'); const p = PS.limpa({ f: [], d: '', s: { i: '', e: '', m: '', st: ['Pop punk', 'porra', 'Samba rock', 'Blues', 'Rap'] } }); return p && p.s.st.join('|') === 'Pop punk|Samba rock|Blues'; }));
for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [1280, 800]]) { await page.setViewportSize({ width: w, height: h }); await sleep(300); check(`sem rolagem horizontal em ${w}px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); }
await page.setViewportSize({ width: 1280, height: 800 }); await sleep(300); await page.screenshot({ path: `${SHOTS}-1280.png`, fullPage: true });
check('sem erros de script', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close(); done();
