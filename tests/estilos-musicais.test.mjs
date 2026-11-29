// Estilos musicais do perfil: lista oficial, limite de 3, estilo próprio moderado, ícones de todos, sugestões.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/estilos-musicais.js';
import { ICONES } from '../js/estilos-icones.js';

test('lista oficial: 5 grupos e 27 estilos, nos nomes combinados', () => {
  assert.deepEqual(E.GRUPOS.map((g) => g[0]), ['Rock & alternativo', 'Música brasileira', 'Pop & urbano', 'Eletrônica & atmosférica', 'Outros universos musicais']);
  assert.deepEqual(E.GRUPOS[0][1].map((x) => x[1]), ['Rock clássico', 'Pop punk', 'Indie rock', 'Emo', 'Grunge', 'Nu metal', 'Rock nacional', 'Heavy metal']);
  assert.deepEqual(E.GRUPOS[1][1].map((x) => x[1]), ['MPB', 'Sertanejo', 'Bossa nova', 'Baião', 'Pagode']);
  assert.deepEqual(E.GRUPOS[2][1].map((x) => x[1]), ['Pop', 'K-pop', 'Trap', 'Rap', 'R&B', 'Reggaeton']);
  assert.deepEqual(E.GRUPOS[3][1].map((x) => x[1]), ['Música eletrônica', 'Lo-fi']);
  assert.deepEqual(E.GRUPOS[4][1].map((x) => x[1]), ['Reggae', 'Gospel', 'Country', 'Música clássica', 'Blues', 'Instrumental']);
  assert.equal(E.ESTILOS.length, 27); assert.equal(new Set(E.ESTILOS.map((e) => e.id)).size, 27);
});
test('todo estilo tem ícone ilustrado próprio (e o "meu estilo" também), sem emoji', () => {
  for (const e of E.ESTILOS) { assert.ok(ICONES[e.id], `ícone de ${e.id}`); assert.ok(!/\p{Extended_Pictographic}/u.test(ICONES[e.id])); }
  assert.ok(ICONES.outro); assert.equal(Object.keys(ICONES).length, 28);
});
test('no máximo 3 favoritos, sem repetir e só itens válidos', () => {
  assert.equal(E.MAX_ESTILOS, 3);
  assert.deepEqual(E.limpaLista(['rock-classico', 'rock-classico', 'mpb', 'pop', 'blues']), ['rock-classico', 'mpb', 'pop']);
  assert.deepEqual(E.limpaLista(['nao-existe', 'mpb', '', null, 'x:']), ['mpb']);
  assert.deepEqual(E.limpaLista('mpb'), []);
});
test('estilo próprio: aceita texto limpo, usa o oficial se for igual e recusa palavra bloqueada', () => {
  assert.equal(E.checarCustom('Samba rock').item, 'x:Samba rock');
  assert.equal(E.checarCustom('  samba   rock  ').item, 'x:samba rock');
  assert.equal(E.checarCustom('MPB').item, 'mpb'); assert.equal(E.checarCustom('rock clássico').item, 'rock-classico');
  assert.equal(E.checarCustom('').item, ''); assert.match(E.checarCustom('').erro, /escreva/);
  assert.equal(E.checarCustom('a'.repeat(60)).item.length, 2 + E.MAX_CUSTOM);
  assert.equal(E.checarCustom('<script>').item, 'x:script'); // só letras e números passam
  assert.equal(E.checarCustom('porra').item, ''); assert.match(E.checarCustom('porra').erro, /não pode/);
  assert.equal(E.valido('x:caralho'), '');
});
test('rótulos e ícones: oficial, próprio e o que a sala manda de volta', () => {
  assert.equal(E.rotulo('pop-punk'), 'Pop punk'); assert.equal(E.rotulo('x:Samba rock'), 'Samba rock'); assert.equal(E.iconeDe('x:Samba rock'), 'outro'); assert.equal(E.iconeDe('blues'), 'blues');
  assert.equal(E.itemDeRotulo('Música clássica'), 'classica'); assert.equal(E.itemDeRotulo('Samba rock'), 'x:Samba rock'); assert.equal(E.itemDeRotulo('porra'), '');
  assert.deepEqual(E.rotulos(['mpb', 'x:Forró']), ['MPB', 'Forró']);
});
test('sugestões: artistas, curiosidade, o que estudar, jogos e desafio; nada bloqueado', () => {
  assert.equal(E.sugestoes([]), null);
  const s = E.sugestoes(['rock-classico', 'bossa-nova'], () => 0);
  assert.ok(s.artistas.includes('Queen') && s.artistas.includes('Tom Jobim')); assert.ok(s.curiosidade.length > 20); assert.equal(s.estudar.length, 2);
  assert.ok(s.jogos.every((j) => /^#\//.test(j.rota) && j.nome)); assert.ok(s.desafio.length > 10);
  for (const e of E.ESTILOS) { const x = E.sugestaoDe(e.id); assert.ok(x.curiosidade && x.estudar && x.desafio && Array.isArray(x.jogos), e.id); }
  assert.deepEqual(E.sugestaoDe('trap').artistas, []); // estilos de letra muito variável: sem nomes de artistas
  assert.ok(E.sugestoes(['x:Forró'], () => 0).curiosidade.length > 10); // estilo próprio também recebe sugestão
});
test('linguagem das sugestões: sem palavrões', async () => {
  const { bloqueada } = await import('../js/palavras-bloqueadas.js');
  for (const e of E.ESTILOS) { const x = E.sugestaoDe(e.id); for (const t of [x.curiosidade, x.estudar, x.desafio, ...x.artistas]) assert.ok(!bloqueada(t), `${e.id}: ${t}`); }
});
