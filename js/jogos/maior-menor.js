// Pergunta "maior ou menor?" do Mundo do Ouvido (js/jogos/ouvido-geral.js): o Paul toca, a pessoa escolhe a resposta.
import { toca } from './ouvido-ui.js';
import { rodadaMaiorMenor, toqueDe } from './ouvido-logic.js';

export const def = {
  id: 'maior-menor', gera: (f) => rodadaMaiorMenor(f), pergunta: (r) => (r.forma.startsWith('escala5') ? 'essa escala é…' : 'esse acorde é…'),
  ouvir: (r) => toca(r.midis, toqueDe(r.forma)), opcoes: () => [['maior', 'maior 😄'], ['menor', 'menor 😢']], certa: (r) => r.tipo,
  explica: (r) => `era ${r.nome} ${r.tipo}. ${r.tipo === 'maior' ? 'a terça maior deixa o som aberto e alegre' : 'a terça menor deixa o som mais fechado e triste'}.`,
};
