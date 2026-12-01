// Show Beaterista (página /ingresso/): resumo por dia (visitas, ingressos, baixados, postados, amigos) e lista de quem gerou o ingresso.
// Lê/apaga só por funções protegidas (supabase/029 e 030); só a conta da Bea consegue.
import { h } from '../util.js';
import { toast, confirmSheet } from '../ui.js';
import { CONFIG } from '../config.js';

const dia = (t) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }).format(new Date(t));
const diaHora = (t) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(t));
async function rpc(fn, body = {}) {
  const auth = await import('../auth.js'); const t = await auth.accessToken(); if (!t) throw new Error('entre no app');
  const r = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: CONFIG.SUPABASE_ANON_KEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(r.status === 404 ? 'a função ainda não existe no banco' : String(r.status)); return r.json();
}
const csv = (rows) => ['nome;convidado por;baixou;postou;chamou amigo;data', ...rows.map((l) => [l.nome, l.convidado_por || '', l.baixou ? 'sim' : 'não', l.postou ? 'sim' : 'não', l.chamou_amigo ? 'sim' : 'não', diaHora(l.criado_em)].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(';'))].join('\n');

/** Monta o cartão dentro de `host`. */
export function montarShow(host) {
  let lista = []; let resumo = []; let carregado = false;
  const tot = h('p', { class: 'muted' }, 'toque em "carregar" pra ver os números.'); const tab = h('div', { class: 'pl-lista' }); const box = h('div', { class: 'pl-lista' });
  const soma = (k) => resumo.reduce((a, r) => a + Number(r[k] || 0), 0);
  const desenha = () => {
    tot.textContent = `${soma('visitas')} visitas (${soma('unicas')} aparelhos diferentes) · ${lista.length} ingressos gerados · ${lista.filter((l) => l.baixou).length} baixaram · ${lista.filter((l) => l.postou).length} postaram · ${lista.filter((l) => l.chamou_amigo).length} chamaram amigo`;
    tab.replaceChildren(...resumo.map((r) => h('article', { class: 'pl-item' }, h('b', {}, dia(`${r.dia}T12:00:00`)), h('span', {}, `${r.visitas} visitas (${r.unicas} diferentes) · ${r.ingressos} ingressos · ${r.baixaram} baixaram · ${r.postaram} postaram · ${r.chamaram} chamaram amigo`))));
    box.replaceChildren(...lista.map((l) => h('article', { class: 'pl-item' }, h('b', {}, l.nome, l.convidado_por ? h('span', { class: 'pl-novid' }, `convidado por ${l.convidado_por}`) : null),
      h('span', { class: 'muted' }, `${diaHora(l.criado_em)} · ${[l.baixou ? 'baixou' : '', l.postou ? 'postou' : '', l.chamou_amigo ? 'chamou amigo' : ''].filter(Boolean).join(' · ') || 'só gerou'}`),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small ghost', onclick: async () => { if (await confirmSheet('Apagar este ingresso?', `${l.nome} sai da lista.`, 'Apagar')) { try { await rpc('show_ingresso_apagar', { p_id: l.id }); toast('apagado', { ms: 2000 }); await carrega(); } catch (e) { toast(`não deu (${e.message})`, { ms: 3500 }); } } } }, 'apagar'))))); 
  };
  async function carrega() { try { [lista, resumo] = await Promise.all([rpc('show_ingressos_listar'), rpc('show_resumo')]); carregado = true; desenha(); } catch (e) { toast(e.message === 'entre no app' ? 'entre no app pra ver os números' : `não consegui ler (${e.message})`, { ms: 3500 }); } }
  host.append(h('p', { class: 'muted' }, 'página jogos.beaterista.com.br/ingresso/: quantas pessoas abriram, quem gerou o ingresso e o que fez com ele. a contagem de visitas não guarda nada pessoal.'),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', onclick: carrega }, 'carregar'),
      h('button', { type: 'button', class: 'btn small ghost', onclick: async () => { if (!carregado) return toast('carregue primeiro', { ms: 2200 }); try { await navigator.clipboard.writeText(csv(lista)); toast('lista copiada (cola numa planilha)', { ms: 2400 }); } catch { toast('não deu pra copiar', { ms: 3000 }); } } }, 'copiar lista (planilha)')),
    tot, h('p', { class: 'muted' }, 'por dia'), tab, h('p', { class: 'muted' }, 'ingressos (mais novos primeiro)'), box);
}
