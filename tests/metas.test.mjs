import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIAS, MAX_METAS, limpaLista, daMetaAntiga, resumo, textoDe, idDoTexto } from '../js/metas.js';
import { bloqueada, validarTexto, MSG_LINGUAGEM } from '../js/palavras-bloqueadas.js';

test('catálogo oficial: 4 categorias e 21 metas', () => {
  assert.deepEqual(CATEGORIAS.map((c) => c.titulo), ['Aprendizado musical', 'Carreira musical', 'Evolução pessoal', 'Beaterista Play']);
  assert.equal(CATEGORIAS.reduce((n, c) => n + c.itens.length, 0), 21);
  assert.equal(textoDe('montar-banda'), 'montar minha banda');
});
test('até 3 metas, sem repetir, ids só do catálogo', () => {
  assert.deepEqual(limpaLista(['compor', 'compor', 'inventado', 'montar-banda', 'voltar-a-tocar', 'topo-ranking']), ['compor', 'montar-banda', 'voltar-a-tocar']);
  assert.equal(MAX_METAS, 3); assert.deepEqual(limpaLista(null), []); assert.deepEqual(limpaLista('compor'), []);
});
test('meta personalizada: passa pelo filtro de palavras e pelo limite de tamanho', () => {
  const filtro = (t) => (bloqueada(t) ? '' : String(t).trim());
  assert.deepEqual(limpaLista(['c:tocar na formatura', 'c:p0rra'], filtro), ['c:tocar na formatura']);
  assert.equal(limpaLista(['c:' + 'a'.repeat(100)], filtro)[0].length, 2 + 40);
  assert.deepEqual(limpaLista(['c:Tocar', 'c:tocar'], filtro), ['c:Tocar']); // mesma meta com letra diferente não repete
});
test('a meta antiga (texto único) é preservada', () => {
  assert.deepEqual(daMetaAntiga('perder a vergonha'), ['perder-vergonha']);
  assert.deepEqual(daMetaAntiga('entrar numa banda'), ['c:entrar numa banda']);
  assert.deepEqual(daMetaAntiga(''), []); assert.equal(idDoTexto('Compor músicas'), 'compor');
});
test('resumo da etiqueta', () => {
  assert.equal(resumo([]), ''); assert.equal(resumo(['compor']), 'compor músicas'); assert.equal(resumo(['compor', 'montar-banda', 'c:x']), 'compor músicas +2');
});
test('linguagem: bloqueia com número/símbolo no lugar de letra, mas deixa números e termos de música passarem', () => {
  for (const t of ['p0rra', 'p u t a', 'f.o.d.a', 'cringe', 'skibidi', 'rizz', 'sigma', '67', '6 7', '6-7', 'farmar pontos']) assert.equal(bloqueada(t), true, t);
  for (const t of ['67 bpm', 'página 67', 'compasso 6/7', 'Bateria 7 cordas', 'tocar Paranoid', 'Black Sabbath', 'Pantera', 'cavaquinho', 'Beatles', 'rock pesado', 'Led Zeppelin', 'Deep Purple', 'caixa e bumbo', 'pedal duplo']) assert.equal(bloqueada(t), false, t);
});
test('recado padrão quando não pode', () => {
  assert.deepEqual(validarTexto('cringe'), { ok: false, msg: MSG_LINGUAGEM });
  assert.equal(MSG_LINGUAGEM, 'Que tal escolher outras palavras? Queremos manter nosso universo musical agradável para todos.');
  assert.deepEqual(validarTexto('tocar mais rápido'), { ok: true, msg: '' });
});
