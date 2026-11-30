import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/inteligencia-logic.js';

test('CSV: BOM, ponto e vírgula, aspas dobradas e linhas sem quebra', () => {
  const t = L.csv([{ a: 'um', b: 'diz "oi"; tchau' }, { a: 'dois\nlinhas', b: 3 }], [['a', 'coluna A'], ['b', 'B']]);
  assert.ok(t.startsWith('﻿coluna A;B\r\n'));
  assert.ok(t.includes('um;"diz ""oi""; tchau"')); assert.ok(t.includes('dois linhas;3'));
});
test('CSV: protege contra injeção de fórmula (=, +, -, @) mas deixa números negativos', () => {
  assert.equal(L.celulaCsv('=SOMA(A1)'), "'=SOMA(A1)"); assert.equal(L.celulaCsv('+55 18 9'), "'+55 18 9"); assert.equal(L.celulaCsv('@x'), "'@x"); assert.equal(L.celulaCsv('-3'), '-3'); assert.equal(L.celulaCsv(null), '');
});
test('período: dias, tudo e datas livres (fuso de Brasília)', () => {
  const agora = new Date('2026-11-29T12:00:00Z');
  assert.equal(L.periodo('30', '', '', agora).de, '2026-10-30T12:00:00.000Z'); assert.equal(L.periodo('0', '', '', agora).de, null);
  const c = L.periodo('custom', '2026-11-01', '2026-11-30'); assert.equal(c.de, '2026-11-01T03:00:00.000Z'); assert.equal(c.ate, '2026-12-01T02:59:59.000Z');
});
test('busca sem acento e sem maiúscula, em vários campos', () => {
  const l = [{ n: 'Música do Queen', c: 'ANA001' }, { n: 'outra', c: 'BIA002' }];
  assert.equal(L.buscar(l, 'MUSICA', ['n']).length, 1); assert.equal(L.buscar(l, 'bia', ['c']).length, 1); assert.equal(L.buscar(l, '', ['n']).length, 2);
});
test('aprendizado e NPS', () => {
  assert.deepEqual(L.aprendizado({ sim: 2, 'mais-ou-menos': 1 }), { total: 3, sim: 67, medio: 33, nao: 0 }); assert.deepEqual(L.aprendizado({}), { total: 0, sim: 0, medio: 0, nao: 0 });
  assert.equal(L.faixaNps(60), 'otimo'); assert.equal(L.faixaNps(10), 'bom'); assert.equal(L.faixaNps(-5), 'atencao'); assert.equal(L.faixaNps(null), '');
});
