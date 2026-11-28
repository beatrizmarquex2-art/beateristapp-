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

test('"qual ritmo dura N tempos?": a certa soma N, as outras não', () => {
  let vistas = 0;
  for (let s = 1; s <= 300; s++) { const q = L.desafio(10, semente(s)); if (q.tipo !== 'seq') continue; vistas++; const N = Number(/dura (\d)/.exec(q.texto)[1]);
    const soma = (o) => o.ids.reduce((a, id) => a + L.FIGS.find((f) => f.id === id).beats, 0);
    q.opts.forEach((o) => assert.equal(soma(o) === N, o.ok, q.texto)); }
  assert.ok(vistas > 5);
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

test('estrelas: 8 + 12 = máximo 20 por partida', () => {
  assert.equal(L.ESTRELAS_MAX_PARTIDA, 20);
  assert.equal(L.estrelasDaPartida(8, 1).total, 20); assert.equal(L.estrelasDaPartida(99, 5).total, 20);
  assert.equal(L.estrelasDaPartida(0, 0).total, 0); assert.equal(L.estrelasDaPartida(3, 0.5).total, 9); assert.equal(L.estrelasDaPartida(-4, -1).total, 0);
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
