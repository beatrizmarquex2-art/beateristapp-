import test from 'node:test'; import assert from 'node:assert/strict';
import { estDoToca } from '../js/toca-est.js'; import { progressoDeJogos } from '../js/ranking-dados.js';
test('12 fases do mundo ini com estrela viram 1 mundo no ranking', () => {
  const pstars = {}; for (let i = 0; i < 12; i++) pstars[i] = 3;
  const est = estDoToca({ pstars, pbest: {} });
  assert.equal(est['ini:1'], 3); assert.equal(est['ini:12'], 3); assert.equal(est['int:1'], undefined);
  assert.deepEqual(progressoDeJogos({ toca: { est } }), { fases: 12, mundos: 1 });
});
test('11 fases não fecham o mundo; pbest >= 85 conta 1 estrela', () => {
  const pstars = {}; for (let i = 0; i < 11; i++) pstars[i] = 2;
  assert.equal(progressoDeJogos({ toca: { est: estDoToca({ pstars, pbest: {} }) } }).mundos, 0);
  assert.equal(estDoToca({ pstars: {}, pbest: { 0: 90 } })['ini:1'], 1);
});
