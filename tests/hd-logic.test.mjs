import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const H = createRequire(import.meta.url)('../assets/rhythm-games/hd-logic.js');

test('nota sustentada: pontos pela duração REAL segurada, não pelo número de quadros', () => {
  // segurou a nota inteira (1 s) a 60 qps e a 30 qps: mesmo total
  const rode = (fps) => { let s = 0, pts = 0; const dt = 1 / fps; for (let k = 0; k < fps * 2; k++) { pts += H.holdPoints(H.holdSeg(0.5, 1, s, s + dt), 1); s += dt; } return pts; };
  assert.ok(Math.abs(rode(60) - 120) < 1e-6); assert.ok(Math.abs(rode(30) - 120) < 1e-6); assert.ok(Math.abs(rode(144) - 120) < 1e-6);
  // soltou na metade: metade dos pontos (o quadro depois do fim da nota não conta)
  assert.ok(Math.abs(H.holdSeg(0, 1, 0.4, 0.5) - 0.1) < 1e-9);
  assert.equal(H.holdSeg(0, 1, 1.2, 1.3), 0); // já passou do fim
  assert.ok(Math.abs(H.holdSeg(0, 1, 0.95, 1.05) - 0.05) < 1e-9); // quadro que atravessa o fim: só a parte dentro
  assert.equal(H.holdPoints(0.5, 2), 120);
});

test('diagnóstico: poucos toques não opina; atrasada/adiantada/no ponto', () => {
  assert.equal(H.diagnose([10, 12]).ok, false);
  const tarde = H.diagnose(Array.from({ length: 40 }, (_, i) => 40 + (i % 5) * 2));
  assert.equal(tarde.ok, true); assert.equal(tarde.tend, 'atrasada'); assert.ok(tarde.late >= 95); assert.equal(tarde.cons, 'muito-constante'); assert.match(tarde.tip, /depois do tempo/);
  const cedo = H.diagnose(Array.from({ length: 40 }, (_, i) => -45 + (i % 5) * 2));
  assert.equal(cedo.tend, 'adiantada'); assert.ok(cedo.early >= 95); assert.match(cedo.tip, /antes do tempo/);
  const ponto = H.diagnose(Array.from({ length: 40 }, (_, i) => (i % 5) - 2));
  assert.equal(ponto.tend, 'no-ponto'); assert.equal(ponto.on, 100);
  assert.equal(H.tendText(tarde).includes('atrasada'), true); assert.equal(H.tendText(ponto), 'no ponto');
});

test('diagnóstico: histograma tem 13 faixas e soma o total; irregular é detectado', () => {
  const d = H.diagnose([-130, -90, -50, -10, 0, 10, 50, 90, 130, 300, -300, 5]);
  assert.equal(d.bins.length, 13); assert.equal(d.bins.reduce((a, b) => a + b, 0), d.n);
  assert.equal(d.bins[0], 2); assert.equal(d.bins[12], 2); // os extremos pegam o que passou do limite
  assert.equal(d.cons, 'irregular'); assert.match(d.tip, /varia/);
});

test('diagnóstico: pé (bumbo) x mãos', () => {
  const devs = [];
  for (let i = 0; i < 12; i++) { devs.push([50, 0]); devs.push([5, 1]); }
  const d = H.diagnose(devs); assert.deepEqual(d.limbs, { pe: 50, maos: 5 }); assert.match(d.tip, /pé está mais atrasado/);
  assert.equal(H.diagnose(Array.from({ length: 12 }, () => [5, 1])).limbs, null); // sem bumbo não compara
});

test('loop de compassos: janela certa, limites e quem entra na rodada', () => {
  const st = 60 / 100 / 4, bar = 16 * st; // 100 bpm
  const w = H.loopWin(2, 3, 1, st, 8);
  assert.ok(Math.abs(w.lo - 2 * bar) < 1e-9); assert.ok(Math.abs(w.hi - 4 * bar) < 1e-9);
  assert.deepEqual([H.loopWin(0, 0, 1, st, 8).a, H.loopWin(9, 20, 1, st, 8).b, H.loopWin(5, 2, 1, st, 8).b], [1, 8, 5]); // a ≤ b dentro de 1..n
  assert.equal(H.inWin(w.lo, w), true); assert.equal(H.inWin(w.hi, w), false); assert.equal(H.inWin(w.lo - 0.01, w), false);
  assert.equal(H.barsOf(1 * bar + 8 * bar + 0.5, 1, st), 8);
  assert.equal(H.barsOf(0, 0, st), 1);
  assert.equal(H.accOf([]), 0); assert.ok(Math.abs(H.accOf([{ res: 'perfect' }, { res: 'miss' }]) - 0.5) < 1e-9);
});

test('rudimentos: 16 passos, só R/L/pausa, mãos alternam onde devem, notas no tempo', () => {
  assert.ok(H.RUDIMENTS.length >= 6);
  for (const r of H.RUDIMENTS) { assert.equal(r.pat.length, 16, r.id); assert.match(r.pat, /^[RL.]+$/); assert.ok(r.bpm >= 40 && r.bpm <= 160); }
  assert.equal(H.rudiment('nada').id, 'paradiddle');
  const pd = H.rudiment('paradiddle'); const c = H.rudChart(pd, 60, 2, 1); const st = 60 / 60 / 4;
  assert.equal(c.length, 32);
  assert.ok(Math.abs(c[0].t - 16 * st) < 1e-9); // depois de 1 compasso de contagem
  assert.deepEqual(c.slice(0, 8).map((n) => n.hand).join(''), 'RLRRLRLL');
  assert.ok(c.every((n) => (n.hand === 'R' ? n.lane === 3 : n.lane === 1)));
  assert.ok(c.every((n, i) => i === 0 || n.t > c[i - 1].t)); // sempre em ordem
  const marcha = H.rudChart(H.rudiment('marcha'), 60, 1, 0); assert.equal(marcha.length, 12);
  const cl = H.clicks(120, 4); assert.equal(cl.length, 8); assert.equal(cl[0].v, 1); assert.equal(cl[1].v, 0.6);
});

test('partitura: passos 0..15, altura por peça e mãos', () => {
  const st = 0.15; const notes = [
    { t: 0, snd: 'kick' }, { t: 4 * st, snd: 'snare' }, { t: 2 * st, snd: 'hhc' }, { t: 15 * st, snd: 'crash' },
    { t: 16 * st, snd: 'kick' }, // já é o compasso seguinte
    { t: 4 * st, snd: 'snare', cpu: true }, { t: 6 * st, snd: 'tom1', hand: 'R' },
  ];
  const s = H.barSlots(notes, 0, st);
  assert.equal(s.length, 5); assert.deepEqual(s.map((x) => x.slot).sort((a, b) => a - b), [0, 2, 4, 6, 15]);
  assert.equal(s.find((x) => x.slot === 0).pos, H.VOICE_POS.kick); assert.equal(s.find((x) => x.slot === 2).x, true); assert.equal(s.find((x) => x.slot === 6).hand, 'R');
  assert.equal(H.barSlots(notes, 1, st).length, 1);
  assert.equal(H.barSlots([{ t: 3 * st + 0.01, snd: 'ride' }], 0, st)[0].slot, 3); // pequeno desvio cai no mesmo passo
});
