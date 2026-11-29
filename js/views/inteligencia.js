// INTELIGÊNCIA BEATERISTA (só a Bea): o que os alunos do Play estão dizendo. Lê só pelas funções protegidas cp_admin_* (supabase/025_central_participacao.sql); só a conta da Bea consegue.
// Resumo (satisfação, NPS, aprendizado, jogos e instrumentos, artistas, giros) · Pesquisas · Depoimentos (publicar/retirar) · Pedidos (status) · Artistas (adicionar/juntar). Exporta CSV.
import { h } from '../util.js';
import { banner, toast, confirmSheet } from '../ui.js';
import { CONFIG } from '../config.js';
import { csv, periodo, buscar, aprendizado, faixaNps, pct, NOME_STATUS, NOME_CATEGORIA, NOME_APRENDE } from '../inteligencia-logic.js';

async function token() { const auth = await import('../auth.js'); const t = await auth.accessToken(); if (!t) throw new Error('entre no app'); return t; }
async function rpc(fn, body = {}) {
  const t = await token(); const r = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: CONFIG.SUPABASE_ANON_KEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(r.status === 404 ? 'a função ainda não existe no banco' : r.status === 400 || r.status === 403 ? 'sem permissão (só a conta da Bea)' : String(r.status)); return r.json();
}
async function linkArquivo(path) { // link temporário (10 min) do arquivo privado
  const t = await token(); const r = await fetch(`${CONFIG.SUPABASE_URL}/storage/v1/object/sign/depoimentos/${path.split('/').map(encodeURIComponent).join('/')}`, { method: 'POST', headers: { apikey: CONFIG.SUPABASE_ANON_KEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 600 }) });
  if (!r.ok) throw new Error('não consegui abrir o arquivo'); const j = await r.json(); return `${CONFIG.SUPABASE_URL}/storage/v1${j.signedURL}`;
}
async function apagarArquivo(path) { const t = await token(); const r = await fetch(`${CONFIG.SUPABASE_URL}/storage/v1/object/depoimentos/${path.split('/').map(encodeURIComponent).join('/')}`, { method: 'DELETE', headers: { apikey: CONFIG.SUPABASE_ANON_KEY, Authorization: `Bearer ${t}` } }); if (!r.ok) throw new Error('não consegui apagar o arquivo'); }
const dia = (t) => (t ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(t)) : '');
function baixar(nome, texto) { const a = h('a', { href: URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' })), download: nome }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

export function mount(host) {
  let gone = false; let aba = 'resumo'; const F = { dias: '30', de: '', ate: '', cat: '', curso: '', q: '' }; const D = { resumo: null, pesquisas: [], deps: [], pedidos: [], artistas: [] };
  const corpo = h('div', { class: 'pad-x in-corpo', style: 'display:grid;gap:12px' });
  const seletor = (opts, atual, on, rot) => { const s = h('select', { class: 'field', 'aria-label': rot, onchange: () => on(s.value) }, ...opts.map(([v, t]) => h('option', { value: v }, t))); s.value = atual; return s; };
  const msg = (t) => corpo.replaceChildren(h('section', { class: 'card pad' }, h('p', { class: 'muted' }, t)));
  const rangeArgs = () => { const p = periodo(F.dias, F.de, F.ate); return { p_de: p.de, p_ate: p.ate, p_categoria: F.cat || null, p_curso: F.curso || null }; };

  const kpi = (rot, val, sub, cls = '') => h('div', { class: `in-kpi ${cls}` }, h('small', {}, rot), h('b', {}, val), sub ? h('span', {}, sub) : null);
  const barras = (titulo, lista, vazio) => h('section', { class: 'card pad' }, h('b', {}, titulo), ...(lista.length ? (() => { const max = Math.max(...lista.map((x) => x.q)); return lista.map((x) => h('div', { class: 'in-barra' }, h('span', {}, x.nome), h('i', { style: `width:${Math.max(4, Math.round((100 * x.q) / max))}%` }), h('em', {}, String(x.q)))); })() : [h('p', { class: 'muted' }, vazio)]));

  function resumo() {
    const r = D.resumo; if (!r) return msg('carregando…'); const a = aprendizado(r.aprendizado);
    corpo.replaceChildren(
      h('div', { class: 'in-kpis' }, kpi('satisfação média', r.satisfacao_media == null ? '—' : `${String(r.satisfacao_media).replace('.', ',')} / 5`, `${r.respostas} resposta${r.respostas === 1 ? '' : 's'}`), kpi('NPS', r.nps == null ? '—' : String(r.nps), 'de −100 a 100', faixaNps(r.nps)), kpi('total de respostas', String(r.respostas), 'pesquisas no período'),
        kpi('aprendendo música', a.total ? `${a.sim}% sim` : '—', a.total ? `${a.medio}% mais ou menos · ${a.nao}% ainda não` : 'sem respostas'),
        kpi('depoimentos', String(r.depoimentos.total), `${r.depoimentos.autorizados} autorizados · ${r.depoimentos.publicados} publicados`), kpi('giros distribuídos', String(r.giros.pesquisa + r.giros.depoimento), `${r.giros.pesquisa} pesquisa · ${r.giros.depoimento} depoimento · ${r.giros.abertos} abertos · ${r.giros.figurinhas} figurinhas`)),
      barras('jogos favoritos', r.jogos_favoritos || [], 'ninguém respondeu ainda.'), barras('instrumentos mais desejados', r.instrumentos || [], 'sem respostas ainda.'),
      barras('artistas e bandas mais pedidos', (r.artistas || []).map((x) => ({ nome: `${x.nome}${x.status === 'adicionado' ? ' ✓' : ''}`, q: x.q })), 'nenhum pedido ainda.'),
      h('section', { class: 'card pad' }, h('b', {}, 'pedidos de atualização'), h('p', { class: 'muted' }, Object.keys(NOME_STATUS).map((k) => `${NOME_STATUS[k]}: ${(r.pedidos || {})[k] || 0}`).join(' · '))));
  }

  function pesquisas() {
    const v = buscar(D.pesquisas, F.q, ['code', 'jogo_favorito', 'instrumento', 'melhorar', 'conteudo']); const COLS = [['criado_em', 'data'], ['code', 'código'], ['categoria', 'modalidade'], ['nota', 'nota 1-5'], ['jogo_favorito', 'jogo favorito'], [(l) => NOME_APRENDE[l.aprendendo] || l.aprendendo, 'aprendendo'], ['instrumento', 'instrumento'], ['nps', 'recomendaria 0-10'], ['melhorar', 'o que melhorar'], ['conteudo', 'conteúdo novo']];
    corpo.replaceChildren(h('div', { class: 'row', style: 'flex-wrap:wrap;gap:8px' }, h('button', { type: 'button', class: 'btn small', onclick: () => baixar('pesquisas-play.csv', csv(v, COLS)) }, 'exportar CSV')), h('p', { class: 'muted' }, `${v.length} de ${D.pesquisas.length} respostas`),
      ...v.map((l) => h('article', { class: 'card pad in-item' }, h('b', {}, `nota ${l.nota}/5 · recomendaria ${l.nps}/10 · ${NOME_APRENDE[l.aprendendo] || ''}`), h('span', { class: 'muted' }, `${dia(l.criado_em)} · código ${l.code}${l.categoria ? ` · ${l.categoria}` : ''}${l.jogo_favorito ? ` · jogo: ${l.jogo_favorito}` : ''}${l.instrumento ? ` · ${l.instrumento}` : ''}`), l.melhorar ? h('p', {}, `melhorar: ${l.melhorar}`) : null, l.conteudo ? h('p', {}, `conteúdo novo: ${l.conteudo}`) : null)));
  }
  const acao = async (fn, ok) => { try { const r = await fn(); if (r && r.ok === false) { toast(r.motivo === 'responsavel' ? 'confirme com o responsável antes (botão "responsável verificado")' : r.motivo === 'sem_autorizacao' ? 'o aluno ainda não autorizou a divulgação' : `não deu (${r.motivo || ''})`, { ms: 4200 }); return; } toast(ok, { ms: 2200 }); await carrega(true); } catch (e) { toast(`não deu (${e.message})`, { ms: 3500 }); } };
  function depoimentos() {
    const v = buscar(D.deps.filter((d) => !d.excluido_em || d.arquivo_apagar), F.q, ['code', 'texto', 'responsavel_nome', 'nome_exibicao']); const COLS = [['criado_em', 'data'], ['code', 'código'], ['tipo', 'tipo'], ['texto', 'texto'], [(l) => (l.menor ? 'sim' : 'não'), 'menor'], ['responsavel_nome', 'responsável'], ['responsavel_contato', 'contato do responsável'], [(l) => (l.autoriza ? 'sim' : 'não'), 'autoriza divulgar'], ['status', 'status']];
    corpo.replaceChildren(h('div', { class: 'row', style: 'flex-wrap:wrap;gap:8px' }, h('button', { type: 'button', class: 'btn small', onclick: () => baixar('depoimentos-play.csv', csv(v, COLS)) }, 'exportar CSV')),
      h('p', { class: 'muted' }, 'só publique o que está com "autoriza divulgar". menor de idade: confirme com o responsável e marque "responsável verificado" antes.'),
      ...v.map((d) => { const nome = h('input', { class: 'field', type: 'text', maxlength: 40, placeholder: 'nome que aparece (ex.: só o 1º nome)', value: d.nome_exibicao || '', 'aria-label': 'nome exibido' });
        const resp = d.respostas && Object.keys(d.respostas).length ? Object.entries(d.respostas).map(([k, x]) => `${k}: ${x}`).join(' · ') : '';
        return h('article', { class: `card pad in-item${d.status === 'publicado' ? ' in-pub' : ''}` },
          h('b', {}, `${d.tipo} · ${dia(d.criado_em)} · código ${d.code}`), h('span', { class: 'muted' }, `${d.autoriza ? 'autoriza divulgar' : 'NÃO autorizou divulgar'}${d.autoriza_retirada_em ? ' (retirou)' : ''} · ${d.status}${d.menor ? ` · MENOR · responsável: ${d.responsavel_nome || '—'} (${d.responsavel_contato || 'sem contato'}) ${d.responsavel_verificado_em ? '✓ verificado' : '✗ não verificado'}` : ''}${d.excluido_em ? ' · APAGADO pelo aluno' : ''}`),
          d.texto ? h('p', {}, d.texto) : null, resp ? h('p', { class: 'muted' }, resp) : null,
          d.arquivo_path ? h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small ghost', onclick: async () => { try { window.open(await linkArquivo(d.arquivo_path), '_blank', 'noopener'); } catch (e) { toast(e.message, { ms: 3000 }); } } }, `abrir ${d.tipo} (link de 10 min)`)) : null,
          d.arquivo_apagar ? h('div', { class: 'row' }, h('span', { class: 'muted' }, 'o aluno pediu pra apagar: '), h('button', { type: 'button', class: 'btn small', onclick: () => acao(async () => { await apagarArquivo(d.arquivo_path); return rpc('cp_admin_dep_arquivo_apagado', { p_id: d.id }); }, 'arquivo apagado') }, 'apagar o arquivo agora')) : null,
          !d.excluido_em ? h('div', { class: 'row', style: 'flex-wrap:wrap;gap:8px' }, nome,
            d.menor ? h('button', { type: 'button', class: 'btn small ghost', onclick: () => acao(() => rpc('cp_admin_dep_verificar_responsavel', { p_id: d.id, p_ok: !d.responsavel_verificado_em }), d.responsavel_verificado_em ? 'verificação removida' : 'responsável verificado') }, d.responsavel_verificado_em ? 'tirar verificação' : 'responsável verificado') : null,
            d.status === 'publicado' ? h('button', { type: 'button', class: 'btn small ghost', onclick: () => acao(() => rpc('cp_admin_dep_publicar', { p_id: d.id, p_publicar: false }), 'retirado do ar') }, 'retirar do ar') : h('button', { type: 'button', class: 'btn small primary', disabled: d.autoriza ? null : true, onclick: () => acao(() => rpc('cp_admin_dep_publicar', { p_id: d.id, p_publicar: true, p_nome: nome.value }), 'publicado!') }, 'publicar')) : null);
      }));
  }
  function pedidos() {
    const v = buscar(D.pedidos, F.q, ['titulo', 'descricao', 'code']); const COLS = [['criado_em', 'data'], [(l) => NOME_CATEGORIA[l.categoria] || l.categoria, 'categoria'], ['titulo', 'pedido'], ['descricao', 'descrição'], ['votos', 'votos'], [(l) => NOME_STATUS[l.status] || l.status, 'status'], ['code', 'código de quem pediu']];
    corpo.replaceChildren(h('div', { class: 'row', style: 'flex-wrap:wrap;gap:8px' }, h('button', { type: 'button', class: 'btn small', onclick: () => baixar('pedidos-play.csv', csv(v, COLS)) }, 'exportar CSV')),
      ...v.map((p) => h('article', { class: `card pad in-item${p.oculto ? ' in-oculto' : ''}` }, h('b', {}, `${p.titulo} · ${p.votos} voto${Number(p.votos) === 1 ? '' : 's'}`), h('span', { class: 'muted' }, `${NOME_CATEGORIA[p.categoria] || p.categoria} · ${dia(p.criado_em)} · código ${p.code}${p.oculto ? ' · ESCONDIDO' : ''}`), p.descricao ? h('p', {}, p.descricao) : null,
        h('div', { class: 'row', style: 'flex-wrap:wrap;gap:8px' }, seletor(Object.entries(NOME_STATUS), p.status, (s) => acao(() => rpc('cp_admin_pedido_status', { p_id: p.id, p_status: s }), 'status atualizado'), 'status do pedido'),
          h('button', { type: 'button', class: 'btn small ghost', onclick: () => acao(() => rpc('cp_admin_pedido_status', { p_id: p.id, p_oculto: !p.oculto }), p.oculto ? 'voltou pra lista' : 'escondido da lista') }, p.oculto ? 'mostrar' : 'esconder')))));
  }
  function artistas() {
    const v = buscar(D.artistas, F.q, ['nome']); const COLS = [['nome', 'artista/banda'], ['pedidos', 'pedidos'], ['status', 'status'], ['adicionado_em', 'adicionado em']];
    corpo.replaceChildren(h('div', { class: 'row', style: 'flex-wrap:wrap;gap:8px' }, h('button', { type: 'button', class: 'btn small', onclick: () => baixar('artistas-play.csv', csv(v, COLS)) }, 'exportar CSV')),
      h('p', { class: 'muted' }, 'nomes parecidos já entram juntos ("The Beatles" = "beatles"). se algum ficou separado, use "juntar em…".'),
      ...v.map((a) => { const alvo = seletor([['', 'juntar em…'], ...D.artistas.filter((x) => x.id !== a.id).map((x) => [String(x.id), x.nome])], '', async (id) => { if (!id) return; if (await confirmSheet('juntar os artistas?', `"${a.nome}" vira "${D.artistas.find((x) => String(x.id) === id).nome}" e os pedidos somam.`, 'juntar')) acao(() => rpc('cp_admin_artista_juntar', { p_de: a.id, p_para: Number(id) }), 'juntados'); else alvo.value = ''; }, 'juntar com outro artista');
        return h('article', { class: 'card pad in-item' }, h('b', {}, `${a.nome} · ${a.pedidos} pedido${Number(a.pedidos) === 1 ? '' : 's'}`), h('span', { class: 'muted' }, `${{ votacao: 'em votação', adicionado: 'adicionado ao Play', recusado: 'recusado' }[a.status]}`),
          h('div', { class: 'row', style: 'flex-wrap:wrap;gap:8px' }, a.status !== 'adicionado' ? h('button', { type: 'button', class: 'btn small primary', onclick: () => acao(() => rpc('cp_admin_artista_status', { p_id: a.id, p_status: 'adicionado' }), 'adicionado! os alunos veem em "chegaram ao Play"') }, 'marcar como adicionado') : h('button', { type: 'button', class: 'btn small ghost', onclick: () => acao(() => rpc('cp_admin_artista_status', { p_id: a.id, p_status: 'votacao' }), 'voltou pra votação') }, 'voltar pra votação'),
            a.status !== 'recusado' ? h('button', { type: 'button', class: 'btn small ghost', onclick: () => acao(() => rpc('cp_admin_artista_status', { p_id: a.id, p_status: 'recusado' }), 'recusado') }, 'recusar') : null, alvo)); }));
  }
  const TELAS = { resumo, pesquisas, depoimentos, pedidos, artistas }; const ROT = { resumo: 'Resumo', pesquisas: 'Pesquisas', depoimentos: 'Depoimentos', pedidos: 'Pedidos', artistas: 'Artistas' };
  const campoBusca = h('input', { class: 'field', type: 'search', placeholder: 'buscar nesta lista…', 'aria-label': 'buscar', hidden: true, oninput: (e) => { F.q = e.target.value; TELAS[aba](); } });
  const abas = h('div', { class: 'in-abas', role: 'tablist' }); const desenhaAbas = () => abas.replaceChildren(...Object.keys(TELAS).map((k) => h('button', { type: 'button', role: 'tab', class: `in-aba${aba === k ? ' on' : ''}`, 'aria-selected': String(aba === k), onclick: () => { aba = k; F.q = ''; campoBusca.value = ''; campoBusca.hidden = k === 'resumo'; desenhaAbas(); TELAS[aba](); } }, ROT[k])));
  const filtros = h('div', { class: 'row in-filtros', style: 'flex-wrap:wrap;gap:8px' },
    seletor([['7', 'últimos 7 dias'], ['30', 'últimos 30 dias'], ['90', 'últimos 90 dias'], ['365', 'último ano'], ['0', 'todo o período'], ['custom', 'datas…']], F.dias, (v) => { F.dias = v; datas.hidden = v !== 'custom'; carrega(); }, 'período'),
    seletor([['', 'todas as modalidades'], ['aluno', 'aluno'], ['amigo', 'amigo'], ['marca', 'marca'], ['outro', 'outro']], F.cat, (v) => { F.cat = v; carrega(); }, 'modalidade de acesso'));
  const cursoSel = seletor([['', 'todos os cursos'], ['bateria', 'bateria'], ['teclado', 'teclado'], ['violao', 'violão'], ['guitarra', 'guitarra']], F.curso, (v) => { F.curso = v; carrega(); }, 'curso'); filtros.append(cursoSel);
  const datas = h('div', { class: 'row', hidden: true, style: 'gap:8px' }, h('input', { class: 'field', type: 'date', 'aria-label': 'de', onchange: (e) => { F.de = e.target.value; carrega(); } }), h('input', { class: 'field', type: 'date', 'aria-label': 'até', onchange: (e) => { F.ate = e.target.value; carrega(); } }));
  async function carrega(silencioso) {
    if (!silencioso) msg('carregando…');
    try {
      const [res, pes, deps, ped, art] = await Promise.all([rpc('cp_admin_resumo', rangeArgs()), rpc('cp_admin_pesquisas', rangeArgs()), rpc('cp_admin_depoimentos'), rpc('cp_admin_pedidos'), rpc('cp_admin_artistas')]);
      if (gone) return; Object.assign(D, { resumo: res, pesquisas: pes, deps, pedidos: ped, artistas: art }); TELAS[aba]();
    } catch (e) { if (!gone) msg(e.message === 'entre no app' ? 'entre no app pra ver a Inteligência Beaterista.' : `não consegui carregar (${e.message}). a migração 025 já foi aplicada no banco?`); }
  }
  host.append(banner('Inteligência Beaterista', 'o que os alunos do Play estão dizendo'), h('div', { class: 'pad-x', style: 'display:grid;gap:10px' }, filtros, datas, abas, campoBusca), corpo); desenhaAbas(); carrega();
  return () => { gone = true; };
}
