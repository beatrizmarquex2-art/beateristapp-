import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoDoPasse } from '../js/passe-estado.js';

test('sem acesso: passe inativo, com o motivo quando há', () => {
  const e = estadoDoPasse({ liberado: false, info: null }); assert.equal(e.ativo, false); assert.match(e.texto, /não está ativo/);
  assert.equal(estadoDoPasse({ liberado: false, falha: 'sua matrícula terminou.' }).texto, 'sua matrícula terminou.');
});
test('matrícula da escola: ativo, gratuito enquanto a matrícula valer', () => {
  const e = estadoDoPasse({ liberado: true, info: { tipo: 'turma' } }); assert.equal(e.ativo, true); assert.match(e.texto, /Escola de Música Beaterista/); assert.match(e.rodape, /matrícula/);
});
test('passe anual: ativo com a data de validade', () => {
  const e = estadoDoPasse({ liberado: true, info: { tipo: 'passe', expira_em: '2027-11-30T15:00:00Z' } }); assert.equal(e.ativo, true); assert.match(e.rodape, /Válido até 30\/11\/2027/);
  assert.match(estadoDoPasse({ liberado: true, info: { tipo: 'passe' } }).rodape, /Acesso completo/);
});
test('professora e tipo desconhecido', () => {
  assert.match(estadoDoPasse({ liberado: true, info: { tipo: 'prof' } }).texto, /professora/);
  assert.match(estadoDoPasse({ liberado: true, info: { tipo: 'aluno' } }).texto, /acesso está ativo/);
});
