// Conquistas do Ranking (kit de molduras da Bea, nov/2026): quem aparece no pódio ganha uma moldura de perfil. Só olha o que o ranking já mostra na tela e
// só ACRESCENTA a moldura (js/molduras.js); não muda pontuação, quadros nem o resto do progresso. Contas puras em `quais()` (testadas).
import * as MOLD from './molduras.js';

/** posições do aluno nos quadros vistos: { 'quadro': posição (1..10) | 0 fora } → quais molduras ganhou. */
export function quais(posicoes) {
  const v = Object.values(posicoes || {}).map(Number).filter((n) => n >= 1);
  const out = [];
  if (v.length) out.push('fone'); // apareceu entre os 10
  if (v.some((n) => n === 1)) out.push('coroa');
  if (v.filter((n) => n === 1).length >= 3) out.push('louros');
  return out;
}
const K = 'bt-rank-posicoes';
const ler = () => { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch { return {}; } };
/** Chamado pela tela do Ranking: `quadro`, `pos` (posição do aluno, 0 = fora do top 10). Devolve as molduras NOVAS ganhas agora (ids). */
export function registrar(quadro, pos) {
  const p = ler(); if (Number(pos) >= 1) p[quadro] = Number(pos); else delete p[quadro];
  try { localStorage.setItem(K, JSON.stringify(p)); } catch { /* sem armazenamento */ }
  return quais(p).filter((id) => MOLD.dar(id));
}
export const nomeDe = (id) => (MOLD.MOLDURAS.find((m) => m.id === id) || {}).nome || id;
