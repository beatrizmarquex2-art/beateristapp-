// Inteligência Beaterista · regras puras (CSV, períodos, filtros, rótulos). Sem tela e sem rede: testável em Node.
export const NOME_STATUS = { recebido: 'Recebido', analise: 'Em análise', planejado: 'Planejado', desenvolvimento: 'Em desenvolvimento', implementado: 'Implementado' };
export const NOME_CATEGORIA = { 'novo-jogo': 'Novo jogo', 'novas-fases': 'Novas fases', instrumentos: 'Instrumentos virtuais', visual: 'Melhorias visuais', figurinhas: 'Novas figurinhas', bug: 'Erros e bugs', conteudo: 'Conteúdos educativos', outros: 'Outros' };
export const NOME_MODALIDADE = { aluno: 'aluno', amigo: 'amigo', marca: 'marca', outro: 'outro' };
export const NOME_APRENDE = { sim: 'sim, bastante', 'mais-ou-menos': 'mais ou menos', nao: 'ainda não' };

/** Células do CSV: ponto e vírgula (Excel em português), aspas dobradas, e protege contra "injeção de fórmula" (=, +, -, @ no começo). */
export function celulaCsv(v) {
  let s = v == null ? '' : String(v).replace(/\r?\n/g, ' ').trim();
  if (/^[=+\-@]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = `'${s}`;
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** colunas = [[chave, título]]. Devolve o texto com BOM (abre com acento certo no Excel). */
export const csv = (linhas, colunas) => `﻿${[colunas.map(([, t]) => celulaCsv(t)).join(';'), ...linhas.map((l) => colunas.map(([k]) => celulaCsv(typeof k === 'function' ? k(l) : l[k])).join(';'))].join('\r\n')}`;

/** Período → { de, ate } em ISO (ou null = sem limite). dias = 7 | 30 | 90 | 365 | 0 (tudo) | 'custom'. */
export function periodo(dias, de = '', ate = '', agora = new Date()) {
  if (dias === 'custom') return { de: de ? new Date(`${de}T00:00:00-03:00`).toISOString() : null, ate: ate ? new Date(`${ate}T23:59:59-03:00`).toISOString() : null };
  const n = Number(dias) || 0; return { de: n ? new Date(+agora - n * 864e5).toISOString() : null, ate: null };
}
/** Texto livre: acha em qualquer campo (sem acento, sem maiúscula). */
export const norm = (t) => String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const buscar = (linhas, termo, campos) => { const q = norm(termo).trim(); return q ? linhas.filter((l) => campos.some((c) => norm(typeof c === 'function' ? c(l) : l[c]).includes(q))) : linhas; };
export const pct = (parte, todo) => (todo ? Math.round((100 * parte) / todo) : 0);
/** Percepção de aprendizado = % de "sim" (e "mais ou menos" conta meio) — mostramos os 3 números, e este resumo. */
export const aprendizado = (o = {}) => { const t = (o.sim || 0) + (o['mais-ou-menos'] || 0) + (o.nao || 0); return { total: t, sim: pct(o.sim || 0, t), medio: pct(o['mais-ou-menos'] || 0, t), nao: pct(o.nao || 0, t) }; };
/** Classe do NPS: >= 50 ótimo · >= 0 bom · < 0 atenção. */
export const faixaNps = (n) => (n == null ? '' : n >= 50 ? 'otimo' : n >= 0 ? 'bom' : 'atencao');
