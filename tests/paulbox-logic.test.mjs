import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/jogos/paulbox-logic.js';

test('10 instrumentos na mesma ordem do jogo e presets válidos', () => {
  assert.equal(L.IDS.length, 10); assert.equal(L.N, 10);
  assert.ok(L.PRESETS.length >= 5);
  for (const p of L.PRESETS) { assert.equal(p.estado.length, 10); assert.ok(p.estado.every((s) => s >= 0 && s <= 4)); assert.ok(p.bpm >= 70 && p.bpm <= 130); assert.ok(p.estado.some(Boolean)); }
  assert.deepEqual(L.preset('base').estado, [1, 1, 1, 1, 0, 0, 0, 0, 0, 0]); // = botão "Banda base"
  assert.equal(L.preset('xx'), null);
});

test('mixer: volume, mudo e solo', () => {
  const m = L.mixerPadrao();
  assert.equal(L.ganho(m, 0), 1);
  m.vol[0] = 50; assert.ok(L.ganho(m, 0) > 0 && L.ganho(m, 0) < 0.5);
  m.mudo[1] = true; assert.equal(L.ganho(m, 1), 0);
  m.solo[2] = true; assert.equal(L.ganho(m, 2), 1); assert.equal(L.ganho(m, 0), 0); // com solo, só os solos soam
  m.mudo[2] = true; assert.equal(L.ganho(m, 2), 0); // mudo vence solo
});

test('mixer vindo do armazenamento: lixo vira o padrão e valores ficam no limite', () => {
  assert.deepEqual(L.mixerLimpo(null), L.mixerPadrao());
  assert.deepEqual(L.mixerLimpo({ vol: 'x', mudo: [1], solo: null }), L.mixerPadrao());
  const m = L.mixerLimpo({ vol: [500, -9, 'a', 40.4, 0, 0, 0, 0, 0, 0], mudo: Array(10).fill(true), solo: Array(10).fill(false) });
  assert.deepEqual(m.vol.slice(0, 4), [100, 0, 100, 40]); assert.ok(m.mudo.every(Boolean));
});

test('espaços salvos: 3 posições, descarta lixo, mantém o bom', () => {
  assert.deepEqual(L.espacosLimpos(undefined), [null, null, null]);
  const bom = L.fotografia([1, 0, 0, 0, 0, 0, 0, 0, 0, 2], 100, L.mixerPadrao(), null);
  const e = L.espacosLimpos([bom, { estado: [1, 2] }, { estado: Array(10).fill(9) }, bom]);
  assert.equal(e.length, 3); assert.ok(e[0]); assert.equal(e[0].bpm, 100); assert.equal(e[1], null); assert.equal(e[2], null);
  assert.equal(L.salvoLimpo({ bpm: 5 }).bpm, 96); assert.equal(L.salvoLimpo({ bpm: 110 }).bpm, 110); assert.equal(L.salvoLimpo(null).espacos.length, 3);
});

test('loop: grava mudanças em 64 passos e repete na mesma posição', () => {
  const ini = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const l = L.loopNovo(ini, 60); // começou no passo 60 (a volta de 64 passos dá a volta)
  assert.equal(L.loopVazio(l), true);
  L.loopRegistra(l, 64 + 4, 2, 3); // passo absoluto 68 ≡ 4: 8 passos depois do início (60→4)
  L.loopRegistra(l, 70, 2, 1);
  L.loopRegistra(l, 70, 2, 4); // mesmo Paul no mesmo passo: a última vence
  assert.equal(l.ev.length, 2); assert.deepEqual(l.ev.find((e) => e.o === 10), { o: 10, i: 2, s: 4 });
  const ini2 = L.loopAplica(l, 60); assert.equal(ini2.length, 10); assert.deepEqual(ini2[0], { i: 0, s: 1 }); // volta ao estado inicial
  assert.deepEqual(L.loopAplica(l, 4), [{ i: 2, s: 3 }]);
  assert.deepEqual(L.loopAplica(l, 6), [{ i: 2, s: 4 }]);
  assert.deepEqual(L.loopAplica(l, 10), []);
  assert.equal(L.loopVazio(l), false);
});

test('loop salvo: sanitiza e mantém o passo de partida', () => {
  assert.equal(L.loopLimpo(null), null); assert.equal(L.loopLimpo({ ini: [1] }), null);
  const l = L.loopLimpo({ ini: Array(10).fill(0), p0: 12, ev: [{ o: 5, i: 1, s: 2 }, { o: 99, i: 1, s: 2 }, { o: 3, i: 11, s: 2 }, { o: 1, i: 0, s: 7 }, { o: 2, i: 0, s: 1 }] });
  assert.equal(l.p0, 12); assert.deepEqual(l.ev.map((e) => e.o), [2, 5]);
  assert.equal(L.loopLimpo({ ini: Array(10).fill(0), p0: 400, ev: [] }).p0, 0);
});
