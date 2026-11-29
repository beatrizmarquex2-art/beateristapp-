import test from 'node:test';
import assert from 'node:assert/strict';
import { montaTabela, ordena } from '../js/ranking-tabela-logic.js';

const ids = ['mundos', 'estrelas', 'figurinhas'];
const q = {
  mundos: [{ name: 'Ana', score: 5 }, { name: 'Bia', score: 3 }],
  estrelas: [{ name: 'Bia', score: 90 }, { name: 'Ana', score: 80 }, { name: 'Caio', score: 10 }],
  figurinhas: [{ name: 'caio', score: 40 }],
};
test('junta os quadros por nome (sem diferenciar maiúscula) e soma pontos 11 − posição', () => {
  const t = montaTabela(q, ids); const por = Object.fromEntries(t.map((l) => [l.name, l]));
  assert.equal(t.length, 3);
  assert.equal(por.Ana.pontos, 10 + 9); assert.equal(por.Bia.pontos, 9 + 10); assert.equal(por.Caio.pontos, 8 + 10);
  assert.equal(por.Caio.ouros, 1); assert.equal(por.Ana.aparece, 2); assert.equal(por.Ana.valores.figurinhas, null);
});
test('ordena por quadro: maior valor primeiro, quem não aparece vai pro fim', () => {
  const t = montaTabela(q, ids);
  assert.deepEqual(ordena(t, 'estrelas').map((l) => l.name), ['Bia', 'Ana', 'Caio']);
  assert.deepEqual(ordena(t, 'figurinhas').map((l) => l.name)[0], 'Caio');
  assert.deepEqual(ordena(t, 'nome').map((l) => l.name), ['Ana', 'Bia', 'Caio']);
});
test('sem dados: tabela vazia e só o top 10 de cada quadro conta', () => {
  assert.deepEqual(montaTabela({}, ids), []);
  const onze = Array.from({ length: 12 }, (_, i) => ({ name: `A${i}`, score: 100 - i }));
  assert.equal(montaTabela({ mundos: onze }, ['mundos']).length, 10);
});
