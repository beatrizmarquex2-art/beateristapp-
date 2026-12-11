import test from 'node:test';
import assert from 'node:assert/strict';
import { viesDe } from '../js/kids/atraso.js';

const esperado = [0, 0.5, 1, 1.5, 2, 2.5];
test('viesDe: todas as batidas 90 ms atrasadas -> mediana 90 ms', () => {
  const v = viesDe(esperado.map((t) => t + 0.09), esperado);
  assert.ok(v); assert.ok(Math.abs(v.med - 0.09) < 1e-9);
});
test('viesDe: atraso fixo grande (150 ms, fora da janela) ainda é achado', () => {
  const v = viesDe(esperado.map((t) => t + 0.15), esperado); assert.ok(v && Math.abs(v.med - 0.15) < 1e-9);
});
test('viesDe: toques espalhados (imprecisão do aluno) não viram atraso', () => {
  const on = esperado.map((t, i) => t + [0.1, -0.1, 0.12, -0.09, 0.11, -0.12][i]);
  assert.equal(viesDe(on, esperado), null);
});
test('viesDe: poucos toques -> null', () => { assert.equal(viesDe([0.05, 0.55], esperado), null); });
