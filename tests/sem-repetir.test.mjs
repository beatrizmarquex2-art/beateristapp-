// Pedido da Bea: em todos os jogos, nunca a mesma pergunta/peça/figura/pausa/som duas vezes seguidas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { semRepetir, assinatura } from '../js/sem-repetir.js';
import { pieceQ, figureQ, bumboQ } from '../js/kids/quiz.js';
import { proximaNota } from '../js/jogos/genius-logic.js';
import { sequenciaGenius } from '../js/jogos/fuga-mini-logic.js';
import { rodadaGrau, rodadaMaiorMenor, rodadaAcorde } from '../js/jogos/ouvido-logic.js';

const seguidas = (arr, f = assinatura) => arr.some((x, i) => i && f(x) === f(arr[i - 1]));

test('semRepetir troca a pergunta quando sai igual à anterior', () => {
  const q = semRepetir(() => ({ ans: String(Math.floor(Math.random() * 3)) })); const out = Array.from({ length: 200 }, () => q());
  assert.equal(seguidas(out), false);
});
test('Kids: peça, figura e pausa nunca repetem em sequência (todas as fases)', () => {
  for (let d = 0; d <= 10; d++) for (const [nome, f] of [['peça', pieceQ], ['figura', figureQ], ['bumbo', bumboQ]]) {
    const out = Array.from({ length: 60 }, () => f(Math.random, d)); assert.equal(seguidas(out), false, `${nome} fase ${d}`);
  }
});
test('Eco do Paul e Fuga: nunca a mesma peça duas vezes seguidas', () => {
  for (let i = 0; i < 300; i++) { let s = []; for (let k = 0; k < 30; k++) s = proximaNota(s, 4 + (i % 5)); assert.equal(seguidas(s, String), false); assert.equal(seguidas(sequenciaGenius(15, 4), String), false); }
});
test('Ouvido: nunca a mesma pergunta duas vezes seguidas', () => {
  for (let i = 0; i < 300; i++) {
    for (const r of [rodadaGrau({ n: 12, graus: [3, 5] }), rodadaMaiorMenor({ n: 12 }), rodadaAcorde({ n: 12 })]) assert.equal(seguidas(r, (x) => JSON.stringify({ ...x, opcoes: 0 })), false);
  }
});
