import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.window = globalThis; globalThis.document = { addEventListener() {}, documentElement: { classList: { contains: () => false } } }; globalThis.addEventListener = () => {};
const { mesclaJogos } = await import('../js/progresso-nuvem.js');
test('tablet novo (fase 1, mais recente) não apaga o celular que está no mar', () => {
  const celular = { figurix: { __t: 100, mundo: 'mar', est: { 1: 3, 2: 3, 40: 2 } } };
  const tablet = { figurix: { __t: 200, mundo: 'floresta', est: { 1: 1 } } };
  const r = mesclaJogos(tablet, celular).figurix;
  assert.equal(r.est[40], 2); assert.equal(r.est[1], 3); assert.equal(r.mundo, 'floresta');
});
test('jogo só de um lado continua igual', () => {
  assert.deepEqual(mesclaJogos({ a: { __t: 1, est: { 1: 2 } } }, {}).a.est, { 1: 2 });
});
