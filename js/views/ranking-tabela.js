// Tela da Bea: tabela do ranking dos alunos (quem aparece mais e quem lidera cada quadro). Mesmos quadros da tela de ranking dos alunos (ranking-dados.js).
import { h } from '../util.js';
import { banner } from '../ui.js';
import * as RK from '../ranking.js';
import { CATEGORIAS, quadro } from '../ranking-dados.js';
import { montaTabela, ordena } from '../ranking-tabela-logic.js';

const MEDALHA = { 1: '🥇', 2: '🥈', 3: '🥉' };
export function mount(host) {
  let gone = false; let periodo = 'geral'; let chave = 'pontos'; let linhas = [];
  const info = h('p', { class: 'muted rkt-info' }); const caixa = h('div', { class: 'rkt-scroll' });
  const chips = h('div', { class: 'chips', role: 'tablist', 'aria-label': 'período' });
  host.append(banner('Ranking dos alunos', 'quem aparece mais nos quadros e quem lidera cada um'), h('div', { class: 'pad-x' }, chips, info, caixa));
  const pinta = () => {
    chips.replaceChildren(...[['geral', 'de sempre'], ['mes', 'este mês']].map(([id, t]) => h('button', { type: 'button', role: 'tab', class: `chip${periodo === id ? ' on' : ''}`, 'aria-selected': String(periodo === id), onclick: () => { periodo = id; carrega(); } }, t)));
    const cols = CATEGORIAS.filter((c) => c.id !== 'arrancada'); const ord = ordena(linhas, chave);
    const th = (id, t, cls = '') => h('th', { scope: 'col', class: `${cls}${chave === id ? ' on' : ''}`, 'aria-sort': chave === id ? 'descending' : 'none' }, h('button', { type: 'button', onclick: () => { chave = id; pinta(); } }, t));
    if (!ord.length) { caixa.replaceChildren(h('p', { class: 'muted' }, 'ninguém no ranking ainda (ou está sem internet).')); return; }
    caixa.replaceChildren(h('table', { class: 'rkt' },
      h('thead', {}, h('tr', {}, th('nome', 'aluno', 'rkt-nome'), th('pontos', 'pontos'), ...cols.map((c) => th(c.id, `${c.emoji || '⭐'} ${c.titulo}`)), th('ouros', '🥇'))),
      h('tbody', {}, ord.map((l, i) => h('tr', {}, h('th', { scope: 'row', class: 'rkt-nome' }, h('span', { class: 'rkt-pos' }, String(i + 1)), l.name),
        h('td', { class: 'rkt-pts' }, String(l.pontos)),
        ...cols.map((c) => { const v = l.valores[c.id]; const p = l.pos[c.id]; return h('td', { class: p ? `rkt-v p${Math.min(p, 4)}` : 'rkt-v vazio' }, v == null ? '·' : h('span', {}, `${MEDALHA[p] || `${p}º`} `, h('b', {}, String(v)))); }),
        h('td', { class: 'rkt-ouros' }, l.ouros ? String(l.ouros) : '·'))))));
  };
  async function carrega() {
    info.textContent = 'carregando…'; pinta();
    const q = {};
    await Promise.all(CATEGORIAS.map(async (c) => { q[c.id] = await RK.top(quadro(c.id, c.mensal ? periodo : 'geral'), { fresh: true }); }));
    if (gone) return;
    linhas = montaTabela(q, CATEGORIAS.map((c) => c.id));
    info.textContent = `${linhas.length} aluno${linhas.length === 1 ? '' : 's'} nos quadros · cada quadro mostra só o top 10 · pontos = 10 pro 1º, 9 pro 2º… 1 pro 10º, somando os quadros${periodo === 'mes' ? ' · quadros sem versão mensal mostram o geral' : ''}`;
    pinta();
  }
  carrega();
  return () => { gone = true; };
}
