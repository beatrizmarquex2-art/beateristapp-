// Pergunta "que acorde é?" do Mundo do Ouvido (js/jogos/ouvido-geral.js): o Paul toca, a pessoa escolhe a resposta.
import { toca } from './ouvido-ui.js';
import { rodadaAcorde, nomeAcorde, toqueDe } from './ouvido-logic.js';
import { acharAcorde } from '../acordes.js';

const nome = (id) => nomeAcorde(acharAcorde(id));
export const def = {
  id: 'acorde-ouvido', gera: (f) => rodadaAcorde(f), pergunta: () => 'que acorde é esse?',
  ouvir: (r) => toca(r.midis, toqueDe(r.forma)), opcoes: (r) => r.opcoes.map((id) => [id, nome(id)]), certa: (r) => r.alvo, explica: (r) => `era ${nome(r.alvo)}.`,
};
