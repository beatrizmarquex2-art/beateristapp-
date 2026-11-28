// Pergunta "3ª ou 5ª?" do Mundo do Ouvido (js/jogos/ouvido-geral.js): o Paul toca, a pessoa escolhe a resposta.
import { toca } from './ouvido-ui.js';
import { rodadaGrau } from './ouvido-logic.js';
import { nomeEm } from './ouvido-logic.js';

export const def = {
  id: 'terca', gera: (f) => rodadaGrau(f),
  pergunta: (r, f) => (f.dica ? `a nota base é ${nomeEm(r.raiz, r.pc, r.modo)} (escala ${r.modo}). a segunda nota é a…` : 'qual grau da escala é a segunda nota?'),
  ouvir: (r) => toca([r.raiz, r.alvo], { passo: 0.9, dur: 0.85 }),
  opcoes: (r, f) => f.graus.map((g) => [g, `${g}ª`]), certa: (r) => r.grau,
  explica: (r) => `era a ${r.grau}ª: ${nomeEm(r.raiz, r.pc, r.modo)} → ${nomeEm(r.alvo, r.pc, r.modo)}.${r.grau === 3 ? ' a 3ª é a nota que dá a cor (alegre ou triste).' : r.grau === 5 ? ' a 5ª soa firme, é o "chão" do acorde.' : ''}`,
};
