// Mundo do Ouvido (pedido da Bea): "3ª ou 5ª?", "que acorde é?" e "maior ou menor?" num jogo só. As perguntas se revezam a cada rodada,
// e cada fase soma as três na mesma dificuldade. 2 níveis de 12 fases (fácil e médio · difícil), mesmo mapa dos outros mundos.
import { jogaQuiz } from './ouvido-quiz.js';
import { montaMundo } from './ouvido-mundo.js';
import { rodadasMistas } from './ouvido-logic.js';
import { def as terca } from './terca.js';
import { def as acorde } from './acorde-ouvido.js';
import { def as maiorMenor } from './maior-menor.js';

const SUB = { terca, acorde, mm: maiorMenor };
const def = {
  id: 'ouvido', gera: (f) => rodadasMistas(f),
  pergunta: (x, f) => SUB[x.tipo].pergunta(x.r, f.cfg[x.tipo]), ouvir: (x, f) => SUB[x.tipo].ouvir(x.r, f.cfg[x.tipo]),
  opcoes: (x, f) => SUB[x.tipo].opcoes(x.r, f.cfg[x.tipo]), certa: (x) => SUB[x.tipo].certa(x.r), explica: (x, f) => SUB[x.tipo].explica(x.r, f.cfg[x.tipo]),
};
export const mundo = { id: 'ouvido', skin: 'mo', nome: 'Mundo do Ouvido', sub: 'grau, acorde, maior ou menor: as perguntas se revezam', tema: 'noite', regioes: [['clareira', 'Clareira do ouvido', 'um som de cada vez'], ['palco', 'Palco do ouvido', 'agora tudo misturado']], jogar: (host, f, fim) => jogaQuiz(host, def, f, fim) };
export const mount = (host) => montaMundo(host, mundo);
