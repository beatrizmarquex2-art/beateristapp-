import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map(); globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.window = { dispatchEvent() {} }; globalThis.CustomEvent = class { constructor(t) { this.type = t; } };
const { quais } = await import('../js/ranking-conquistas.js');
test('molduras do ranking: top 10, coroa (1º) e lenda (1º em 3 quadros)', () => {
  assert.deepEqual(quais({}), []); assert.deepEqual(quais(null), []);
  assert.deepEqual(quais({ a: 7 }), ['fone']); assert.deepEqual(quais({ a: 1, b: 4 }), ['fone', 'coroa']);
  assert.deepEqual(quais({ a: 1, b: 1, c: 1 }), ['fone', 'coroa', 'louros']); assert.deepEqual(quais({ a: 1, b: 1, c: 2 }), ['fone', 'coroa']); assert.deepEqual(quais({ a: 0 }), []);
});
