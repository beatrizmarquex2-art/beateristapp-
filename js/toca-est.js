// Toca Aqui guarda as estrelas em "setting-treinos" (pstars/pbest, por posição no caminho de 36 fases), mas o ranking e o servidor
// contam mundos a partir de games.toca.est ("ini:1".."ava:12"). Esta ponte traduz uma coisa na outra na hora de enviar (nada muda no aparelho do aluno).
import * as store from './store.js';
import { PATH } from './reading.js';

export function estDoToca(data) {
  const d = data && typeof data === 'object' ? data : {}; const ps = d.pstars || {}; const pb = d.pbest || {}; const est = {};
  PATH.forEach((x, i) => { const s = Number(ps[i] ?? ((Number(pb[i]) || 0) >= 85 ? 1 : 0)) || 0; if (s >= 1) est[`${x.tier}:${x.n}`] = s; });
  return est;
}
/** Devolve `games` com as estrelas do Toca Aqui em games.toca.est (sem mexer no original). */
export function comTocaEst(games) {
  let est = {}; try { const r = store.get('setting-treinos'); est = estDoToca(r && r.data); } catch { /* sem dados */ }
  if (!Object.keys(est).length) return games;
  const t = (games && games.toca) || {};
  return { ...games, toca: { ...t, est: { ...(t.est && typeof t.est === 'object' ? t.est : {}), ...est } } };
}
