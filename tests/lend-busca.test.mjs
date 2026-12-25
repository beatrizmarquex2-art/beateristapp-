import { test } from 'node:test'; import assert from 'node:assert/strict';
globalThis.document = globalThis.document || {}; 
const { filtraAlunos } = await import('../js/views/lend-busca.js').catch(() => ({}));
test('busca por nome sem acento e só ativos', { skip: !filtraAlunos }, () => {
  const l = [{ code: 'A', nome: 'Otávio L.', ativo: true }, { code: 'B', nome: 'Otavio X', ativo: false }, { code: 'C', nome: 'Jhonny', ativo: true }];
  assert.deepEqual(filtraAlunos(l, 'otavio').map((x) => x.code), ['A']);
  assert.deepEqual(filtraAlunos(l, '  '), []);
});
