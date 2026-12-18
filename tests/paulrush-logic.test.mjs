import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/jogos/paulrush-logic.js';

const semente = (s) => { s = (Math.imul(s + 1, 2654435761) ^ 0x9e3779b9) >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; s ^= s >>> 15; return (s >>> 0) / 4294967296; }; };

test('12 fases em 4 mundos, velocidade e desafios crescem', () => {
  assert.equal(L.NFASES, 12); assert.equal(L.MUNDOS.length, 4);
  for (let n = 1; n <= 12; n++) { const f = L.fase(n); assert.equal(f.mundo, L.MUNDOS[Math.floor((n - 1) / 3)]); if (n > 1) { assert.ok(f.vel > L.fase(n - 1).vel); assert.ok(f.desafios >= L.fase(n - 1).desafios); } }
  assert.equal(L.fase(99).n, 12); assert.equal(L.fase(-3).n, 1);
});

test('toda pergunta de toda fase tem 3 opções diferentes e exatamente 1 certa', () => {
  for (let n = 1; n <= 12; n++) for (let s = 1; s <= 80; s++) {
    const q = L.desafio(n, semente(n * 1000 + s));
    assert.equal(q.opts.length, 3, q.texto); assert.ok(L.opcoesDistintas(q), q.texto);
    assert.equal(q.opts.filter((o) => o.ok).length, 1, q.texto); assert.equal(q.opts[q.certa].ok, true);
  }
});

test('"qual figura/pausa vale N tempos" não tem duas opções com o mesmo valor', () => {
  for (let s = 1; s <= 200; s++) for (const n of [1, 5, 9, 12]) {
    const q = L.desafio(n, semente(s));
    if (q.tipo === 'figTempos' || q.tipo === 'pausaTempos') { const v = q.opts.map((o) => L.FIGS.find((f) => f.id === o.id).beats); assert.equal(new Set(v).size, 3, q.texto); }
  }
});

test('NÃO existe pergunta de somar ("qual ritmo dura N tempos?") em nenhum nível', () => {
  for (const mundo of L.TIPOS_DO_MUNDO) assert.ok(!mundo.includes('seq'));
  for (let n = 1; n <= 12; n++) for (let s = 1; s <= 200; s++) { const q = L.desafio(n, semente(n * 5000 + s)); assert.notEqual(q.tipo, 'seq'); assert.ok(!/dura \d/.test(q.texto), q.texto); assert.ok(!q.opts.some((o) => o.k === 'seq')); }
});

test('percurso: sempre passável, 8 estrelas, desafios certos, nunca 3 blocos juntos', () => {
  for (let n = 1; n <= 12; n++) for (let s = 1; s <= 25; s++) {
    const { fase: f, eventos } = L.percurso(n, semente(n * 77 + s));
    assert.equal(eventos.filter((e) => e.k === 'gate').length, f.desafios);
    assert.equal(eventos.filter((e) => e.k === 'star').length, L.ESTRELAS_PERCURSO, `fase ${n} semente ${s}`);
    for (let i = 1; i < eventos.length; i++) assert.ok(eventos[i].d >= eventos[i - 1].d);
    for (const e of eventos.filter((x) => x.k === 'obst')) { assert.ok(!e.lanes.every((x) => x === 'bloco')); assert.ok(e.lanes.some((x) => x == null) || e.lanes.some((x) => x !== 'bloco')); }
    for (const g of eventos.filter((x) => x.k === 'gate')) for (const o of eventos) { if (o.k === 'obst' && o.d > g.d - 60 && o.d < g.d + 24) assert.fail(`obstáculo perto da resposta (fase ${n})`); if (o.k !== 'gate' && o.d > g.d - 40 && o.d < g.d + 16) assert.fail(`evento ${o.k} colado no desafio (fase ${n})`); }
    assert.ok(eventos.at(-1).d < f.dist);
  }
});

test('estrelas: 8 + 4 = máximo 12 por partida', () => {
  assert.equal(L.ESTRELAS_MAX_PARTIDA, 12);
  assert.equal(L.estrelasDaPartida(8, 1).total, 12); assert.equal(L.estrelasDaPartida(99, 5).total, 12);
  assert.equal(L.estrelasDaPartida(0, 0).total, 0); assert.equal(L.estrelasDaPartida(3, 0.5).total, 5); assert.equal(L.estrelasDaPartida(-4, -1).total, 0);
});

test('combo multiplica pontos até x5 e o poder dobra', () => {
  assert.equal(L.multCombo(0), 1); assert.equal(L.multCombo(3), 2); assert.equal(L.multCombo(100), 5);
  assert.equal(L.ganha(100, 0, false), 100); assert.equal(L.ganha(100, 3, true), 400);
});

test('giro especial: 1 por corrida, até 5 por dia, só com metade da fase, reinicia no dia seguinte', () => {
  let e = {}; const dia = '2026-11-28'; const ids = [];
  for (let i = 0; i < 5; i++) { const r = L.giroDoDia(e, dia, 1); assert.equal(r.ganha, true); assert.match(r.id, /^epico:[^:]+$/); ids.push(r.id); e = r.estado; }
  assert.equal(new Set(ids).size, 5); // ids únicos: nunca entrega em dobro
  const sexto = L.giroDoDia(e, dia, 1); assert.equal(sexto.ganha, false); assert.equal(sexto.motivo, 'limite');
  assert.equal(L.giroDoDia(e, '2026-11-29', 1).ganha, true);
  assert.equal(L.giroDoDia({}, dia, 0.3).motivo, 'progresso');
});

test('desbloqueio: concluir a n abre a n+1', () => {
  assert.equal(L.abertas([]), 1); assert.equal(L.abertas([1]), 2); assert.equal(L.abertas([1, 2, 3]), 4); assert.equal(L.abertas([12]), 12); assert.equal(L.abertas(null), 1);
});

test('4 músicas de fundo (uma por mundo) com 16 passos em cada linha', async () => {
  const { TRACKS } = await import('../js/jogos/musica-dados.js');
  for (const m of L.MUNDOS) { const tr = TRACKS[`rush-${m.id}`]; assert.ok(tr, m.id); assert.equal(tr.lead[2].length, 16); assert.equal(tr.bass[3].length, 16); for (const k of ['k', 's', 'h']) assert.equal(tr.dr[k].length, 16); assert.ok(tr.bpm >= 100 && tr.bpm <= 140); }
});

test('percurso traz os 3 especiais da tabela (rampa, arco musical, case bônus) sem grudar em obstáculo', () => {
  let semArco = 0; let semRampa = 0;
  for (let n = 1; n <= 12; n++) for (let sd = 1; sd <= 25; sd++) {
    const { eventos } = L.percurso(n, semente(n * 31 + sd)); const esp = eventos.filter((e) => e.k === 'esp');
    if (!esp.some((e) => e.tipo === 'arco')) semArco++; if (!esp.some((e) => e.tipo === 'rampa')) semRampa++;
    assert.ok(esp.filter((e) => e.tipo === 'arco').length <= 1); assert.ok(esp.filter((e) => e.tipo === 'bonus').length <= 1); assert.ok(esp.filter((e) => e.tipo === 'rampa').length <= 3);
    for (const e of esp) { assert.ok(e.pista >= 0 && e.pista <= 2); for (const o of eventos) if (o !== e && Math.abs(o.d - e.d) < 4.5 && o.k !== 'gate') assert.fail(`especial colado em evento (fase ${n})`); }
  }
  assert.equal(semArco, 0); assert.equal(semRampa, 0);
  assert.equal(L.ESPECIAIS.rampa.pontos, 50); assert.equal(L.ESPECIAIS.arco.pontos, 100); assert.equal(L.ESPECIAIS.bonus.pontos, 150);
});

test('escudo dura pouco (5 s) e os outros poderes seguem iguais', () => {
  assert.equal(L.DURACAO_PODER.escudo, 5); assert.equal(L.DURACAO_PODER.ima, 8); assert.equal(L.DURACAO_PODER.lenta, 6); assert.equal(L.DURACAO_PODER.dobro, 8);
});

test('maratona: estrelas pela pontuação crescem devagar, nunca passam de 60 e nunca diminuem', () => {
  let ant = 0; for (let p = 0; p <= 400000; p += 250) { const e = L.estrelasMaratona(p); assert.ok(e >= ant && e <= 15, `${p}: ${e}`); ant = e; }
  assert.equal(L.estrelasMaratona(0), 0); assert.equal(L.estrelasMaratona(-5), 0); assert.equal(L.estrelasMaratona(1600), 2); assert.equal(L.estrelasMaratona(10000), 5); assert.equal(L.estrelasMaratona(90000), 15); assert.equal(L.estrelasMaratona(1e9), 15); assert.equal(L.estrelasMaratona('abc'), 0);
});

test('maratona: os 12 primeiros trechos são as fases 1 a 12 e depois sorteia as difíceis (fases 4 a 12)', () => {
  for (let s = 0; s < 12; s++) assert.equal(L.trecho(s).n, s + 1);
  for (let s = 11; s < 80; s++) { const t = L.trecho(s); assert.ok(t.n >= 4 && t.n <= 12, `trecho ${s} fase ${t.n}`); assert.equal(t.f.vel, L.velocidade(L.xDaMaratona(s + 0.5))); }
});

test('velocidade: sobe de meio em meio (x1 → x3 nas fases, só no final; x4 só na maratona)', () => {
  const passos = new Set(); let ant = 1;
  for (let n = 1; n <= 12; n++) for (let f = 0; f <= 1; f += 0.05) { const x = L.xDaFase(n, f); assert.ok(x >= ant, `nunca desacelera (fase ${n})`); assert.ok((x * 2) % 1 === 0, `só de meio em meio: ${x}`); assert.ok(x <= 3, 'fases: no máximo x3'); passos.add(x); ant = x; }
  assert.deepEqual([...passos].sort((a, b) => a - b), [1, 1.5, 2, 2.5, 3]);
  assert.equal(L.xDaFase(1, 0), 1); assert.equal(L.xDaFase(2, 1), 1); // começa devagar
  for (let n = 1; n <= 8; n++) assert.ok(L.xDaFase(n, 1) < 3, `x3 só nas últimas fases (fase ${n})`);
  assert.equal(L.xDaFase(12, 1), 3); assert.equal(L.xDaFase(11, 0.5), 3);
  assert.equal(L.velocidade(1), 9); assert.equal(L.velocidade(3), 27); assert.equal(L.rotuloX(1.5), 'x1,5'); assert.equal(L.rotuloX(4), 'x4');
});

test('velocidade da maratona: sobe de meio em meio até x3 (trecho 12), x3,5 e por fim x4, e nunca passa de x4', () => {
  let ant = 1; const vistos = new Set();
  for (let u = 0; u <= 60; u += 0.1) { const x = L.xDaMaratona(u); assert.ok(x >= ant); assert.ok(x <= 4); ant = x; vistos.add(x); }
  assert.deepEqual([...vistos].sort((a, b) => a - b), [1, 1.5, 2, 2.5, 3, 3.5, 4]);
  assert.equal(L.xDaMaratona(0), 1); assert.equal(L.xDaMaratona(11.9), 3); assert.equal(L.xDaMaratona(13.5), 3.5); assert.equal(L.xDaMaratona(15), 4); assert.equal(L.xDaMaratona(1e6), 4);
});

test('obstáculos nunca ficam coladas demais em velocidade alta (≥ ~1 s entre fileiras) e o percurso segue passável', () => {
  for (const s of [0, 5, 11, 12, 14, 20, 40]) {
    const { eventos } = L.percursoTrecho(s, 0, semente(300 + s)); const t = L.trecho(s); const vmax = L.velocidade(L.xDaMaratona(s + 1));
    const ob = eventos.filter((e) => e.k === 'obst'); for (let i = 1; i < ob.length; i++) assert.ok((ob[i].d - ob[i - 1].d) / vmax >= 0.9, `trecho ${s}: ${(ob[i].d - ob[i - 1].d) / vmax} s`);
    assert.ok(t.f.vel <= 36);
  }
});

test('regras de fim: 1 erro de pergunta acaba · 3 batidas acabam (modo 1 vida: 1)', () => {
  assert.equal(L.REGRAS.erroPergunta, 1); assert.equal(L.REGRAS.batidas, 3); assert.equal(L.VIDAS.vidas, L.REGRAS.batidas); assert.equal(L.VIDAS.uma, 1);
});

test('maratona: trechos emendados sem buraco nem sobreposição, e cada um é passável como a fase normal', () => {
  let ini = 0; for (let s = 0; s < 20; s++) {
    const t = L.percursoTrecho(s, ini, semente(900 + s)); assert.equal(t.ini, ini); assert.ok(t.fim > t.ini);
    assert.equal(t.eventos.filter((e) => e.k === 'gate').length, L.fase(t.n).desafios);
    for (const e of t.eventos) { assert.ok(e.d >= ini && e.d < t.fim, `evento fora do trecho ${s}`); if (e.k === 'obst') assert.ok(!e.lanes.every((x) => x === 'bloco')); }
    ini = t.fim;
  }
});

test('giro épico só ao terminar os 12 níveis; fase passada dá +3 ★', () => {
  assert.equal(L.giroFinal([1, 2, 3]).ganha, false); const todas = Array.from({ length: 12 }, (_, i) => i + 1); const g = L.giroFinal(todas); assert.equal(g.ganha, true); assert.equal(g.id, 'epico:rushfim'); assert.equal(L.giroFinal(todas.slice(1)).ganha, false);
  assert.equal(L.estrelasDaPartida(8, 1, true).total, 14); assert.equal(L.estrelasDaPartida(8, 1, false).total, 12); assert.equal(L.estrelasDaPartida(0, 0.3, true).bonus, 2);
});
