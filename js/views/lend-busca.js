// Liberar lendárias por NOME (aba Códigos): digita parte do nome, marca vários alunos e libera de uma vez.
// Puro de rede: quem monta passa `liberar(code)` (RPC lendarias_liberar) e `liberadas` (códigos que já têm o combo).
import { h } from '../util.js';
const sem = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const ini = (n) => (String(n || '?').trim()[0] || '?').toUpperCase();
const ICO_OK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const ICO_BUSCA = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
const ico = (svg, cls) => { const s = h('span', { class: cls, 'aria-hidden': 'true' }); s.innerHTML = svg; return s; };

/** Filtra alunos ativos por nome (sem acento, qualquer parte). Puro, testável. */
export function filtraAlunos(list, q, max = 40) {
  const t = sem(q); if (!t) return [];
  return (list || []).filter((x) => x && x.ativo !== false && sem(x.nome).includes(t)).sort((a, b) => sem(a.nome).localeCompare(sem(b.nome))).slice(0, max);
}

export function lendBusca({ getList, getLiberadas, liberar, toast, variante = 'a' }) {
  const marcados = new Set(); let q = ''; let lib = new Set(); let ocupado = false;
  const input = h('input', { type: 'search', placeholder: 'nome do aluno', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'buscar aluno pelo nome' });
  const caixa = h('div', { class: 'lb-busca' }, ico(ICO_BUSCA, 'lb-lupa'), input);
  const lista = h('div', { class: 'lb-lista', role: 'group', 'aria-label': 'alunos encontrados' });
  const msg = h('p', { class: 'lb-msg muted', role: 'status' });
  const btn = h('button', { class: 'btn primary lb-go', type: 'button' }, 'liberar lendárias');
  const rot = () => { btn.disabled = ocupado || !marcados.size; btn.textContent = marcados.size ? `liberar lendárias (${marcados.size})` : 'liberar lendárias'; };
  function desenha() {
    const rows = filtraAlunos(getList(), q);
    if (!q.trim()) { lista.replaceChildren(); msg.textContent = 'digite o nome pra achar o aluno.'; rot(); return; }
    msg.textContent = rows.length ? `${rows.length} aluno${rows.length === 1 ? '' : 's'} · toque pra marcar` : 'não achei esse nome.';
    lista.replaceChildren(...rows.map((x) => {
      const ja = lib.has(x.code), on = marcados.has(x.code);
      const b = h('button', { type: 'button', class: `lb-it${on ? ' on' : ''}${ja ? ' ja' : ''}`, 'aria-pressed': on ? 'true' : 'false', disabled: ja ? true : null, onclick: () => { if (marcados.has(x.code)) marcados.delete(x.code); else marcados.add(x.code); desenha(); } },
        h('span', { class: 'lb-av', 'aria-hidden': 'true' }, ini(x.nome)),
        h('span', { class: 'lb-tx' }, h('b', {}, x.nome || 'sem nome'), h('small', {}, [x.code, x.categoria || x.tipo].filter(Boolean).join(' · '))),
        h('span', { class: 'lb-sel' }, ja ? 'já liberado' : ico(ICO_OK, 'lb-ok')));
      return b;
    }));
    rot();
  }
  input.addEventListener('input', () => { q = input.value; desenha(); });
  btn.addEventListener('click', async () => {
    if (ocupado || !marcados.size) return; ocupado = true; rot(); const ok = [], falhou = [];
    for (const code of [...marcados]) {
      msg.textContent = `liberando ${ok.length + falhou.length + 1} de ${marcados.size}…`;
      try { await liberar(code); ok.push(code); lib.add(code); marcados.delete(code); }
      catch (e) { falhou.push(`${code}: ${/autorizado/.test(e.message) ? 'entre na sua conta da Bea' : /desativado/.test(e.message) ? 'código desativado' : e.message}`); }
    }
    ocupado = false; desenha();
    msg.textContent = falhou.length ? `liberei ${ok.length}. não deu: ${falhou.join(' · ')}` : `liberado ✓ ${ok.length} aluno${ok.length === 1 ? '' : 's'}. as lendárias chegam sozinhas quando abrirem o app.`;
    if (ok.length && toast) toast('lendárias liberadas ✓');
  });
  const sec = h('section', { class: 'card pad cod-lend lb', 'data-v': variante },
    h('b', {}, 'liberar lendárias'),
    h('p', { class: 'muted' }, 'quem comprou o combo da Lojinha: busque pelo nome, marque os alunos e toque em liberar. as 6 lendárias chegam sozinhas no app deles.'),
    caixa, msg, lista, h('div', { class: 'row' }, btn));
  const atualiza = async () => { try { lib = new Set(await getLiberadas()); } catch { /* sem a lista, só não mostra "já liberado" */ } desenha(); };
  atualiza(); rot();
  sec.atualiza = atualiza;
  return sec;
}
