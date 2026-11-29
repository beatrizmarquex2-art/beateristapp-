// Tabela do ranking pra Bea (puras, testadas em tests/ranking-tabela.test.mjs).
// Junta os quadros do ranking (cada um é um top 10) numa tabela só: uma linha por aluno, uma coluna por quadro.
// "pontos" = soma de (11 − posição) em cada quadro em que o aluno aparece (1º lugar vale 10, 10º vale 1): mostra quem aparece mais e mais bem colocado.

/** `quadros` = { catId: [{ name, score }] } (cada lista já em ordem do 1º pro 10º). Devolve linhas { name, valores:{catId:score|null}, pos:{catId:n|null}, aparece, ouros, pontos }. */
export function montaTabela(quadros, catIds) {
  const por = new Map();
  for (const id of catIds) {
    const rows = (quadros && quadros[id]) || [];
    rows.slice(0, 10).forEach((r, i) => {
      const nome = String(r.name || '').trim(); if (!nome) return;
      const k = nome.toLocaleLowerCase('pt-BR');
      if (!por.has(k)) por.set(k, { name: nome, valores: {}, pos: {}, aparece: 0, ouros: 0, pontos: 0 });
      const l = por.get(k); if (l.pos[id]) return; // o mesmo nome 2x no quadro: vale o 1º
      l.valores[id] = Number(r.score) || 0; l.pos[id] = i + 1; l.aparece++; l.pontos += 11 - (i + 1); if (i === 0) l.ouros++;
    });
  }
  const linhas = [...por.values()];
  for (const l of linhas) for (const id of catIds) { if (l.valores[id] == null) { l.valores[id] = null; l.pos[id] = null; } }
  return ordena(linhas, 'pontos');
}

/** Ordena por 'pontos', 'aparece', 'ouros', 'nome' ou o id de um quadro (maior valor primeiro; quem não aparece vai pro fim). Empate: pontos, depois nome. */
export function ordena(linhas, chave) {
  const val = (l) => (chave === 'nome' ? 0 : chave === 'pontos' || chave === 'aparece' || chave === 'ouros' ? l[chave] : l.valores[chave] == null ? -1 : l.valores[chave]);
  return [...linhas].sort((a, b) => (chave === 'nome' ? 0 : val(b) - val(a)) || b.pontos - a.pontos || a.name.localeCompare(b.name, 'pt-BR'));
}
