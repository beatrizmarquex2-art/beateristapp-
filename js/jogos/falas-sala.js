// Reações na sala por código (pedido da Bea): uma faixa fixa no pé da tela com os Pauls que ela escolheu; 1 toque manda. Sem texto livre nem frases escritas (tem criança na sala).
// O envio e a chegada moram na conexão (js/jogos/online.js: conn.falar(k) e o evento 'bt-fala-sala'); aqui é só a tela.
import { h } from '../util.js';
import { salaAtual, REACOES, FRASES, falaRotulo } from './online.js';

const MUDO = 'bt-falas-mudo';
const lerMudo = () => { try { return localStorage.getItem(MUDO) === '1'; } catch { return false; } };
const gravaMudo = (v) => { try { localStorage.setItem(MUDO, v ? '1' : '0'); } catch { /* sem armazenamento */ } };
export const imgPaul = (id) => `assets/paul/emojis/paul-${id}.webp`;
const SVG = 'http://www.w3.org/2000/svg';
const iconeSom = (cortado) => { const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '20'); s.setAttribute('height', '20'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', 'M4 9v6h4l5 4V5L8 9H4z'); s.append(p); const q = document.createElementNS(SVG, 'path'); q.setAttribute('d', cortado ? 'M17 9l5 6M22 9l-5 6' : 'M16.5 8.5a5 5 0 010 7'); s.append(q); return s; };

/** Monta a faixa de reações e os avisos que chegam. Devolve { el, off }: `el` vai dentro da moldura do jogo, `off` solta os ouvintes. */
export function montarFalas() {
  let mudo = lerMudo(); let timer = 0; let espera = 0;
  const aviso = h('div', { class: 'fl-aviso', role: 'status', 'aria-live': 'polite', hidden: true });
  const botoes = REACOES.map(([id, rot]) => h('button', { type: 'button', 'aria-label': `mandar ${rot}`, onclick: () => envia(id, botoes[REACOES.findIndex((r) => r[0] === id)]) }, h('img', { src: imgPaul(id), alt: '', draggable: 'false' })));
  const somBtn = h('button', { type: 'button', class: 'fl-som', 'aria-pressed': String(mudo), 'aria-label': mudo ? 'ver o que os outros mandam' : 'esconder o que os outros mandam', onclick: () => { mudo = !mudo; gravaMudo(mudo); somBtn.setAttribute('aria-pressed', String(mudo)); somBtn.setAttribute('aria-label', mudo ? 'ver o que os outros mandam' : 'esconder o que os outros mandam'); somBtn.replaceChildren(iconeSom(mudo)); if (mudo) aviso.hidden = true; } }, iconeSom(mudo));
  const faixa = h('div', { class: 'fl-faixa', role: 'group', 'aria-label': 'reações pra sala', hidden: true }, ...botoes, somBtn);
  const mostra = (d) => {
    const s = salaAtual(); if (!s || mudo) return; const c = s.conn;
    const reacao = d.k.startsWith('r:'); const quem = c.nomeDe(d.seat, 'o outro');
    aviso.replaceChildren(reacao ? h('img', { src: imgPaul(d.k.slice(2)), alt: falaRotulo(d.k), draggable: 'false' }) : null, h('span', {}, h('b', {}, quem), reacao ? '' : `: ${falaRotulo(d.k)}`));
    aviso.hidden = false; clearTimeout(timer); timer = setTimeout(() => { aviso.hidden = true; }, 3800);
  };
  const envia = (id, el) => {
    const s = salaAtual(); if (!s || faixa.classList.contains('esp')) return;
    s.conn.falar(`r:${id}`).then((ok) => { if (ok) { el.classList.add('foi'); faixa.classList.add('esp'); clearTimeout(espera); espera = setTimeout(() => { faixa.classList.remove('esp'); el.classList.remove('foi'); }, 1500); } });
  };
  const atualiza = () => { const s = salaAtual(); faixa.hidden = !s; if (!s) aviso.hidden = true; };
  const onFala = (e) => { if (!e.detail.eu) mostra(e.detail); };
  document.addEventListener('bt-fala-sala', onFala); document.addEventListener('bt-pausa-sala', atualiza); document.addEventListener('bt-perfis-sala', atualiza);
  atualiza();
  return { el: h('div', { class: 'fl-caixa' }, aviso, faixa), off() { clearTimeout(timer); clearTimeout(espera); document.removeEventListener('bt-fala-sala', onFala); document.removeEventListener('bt-pausa-sala', atualiza); document.removeEventListener('bt-perfis-sala', atualiza); } };
}
void FRASES;
