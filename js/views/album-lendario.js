// ÁLBUM LENDÁRIO: vitrine em tela cheia só das figurinhas lendárias (preto e ouro), com carrossel, cartas em 3D com brilho holográfico,
// cor de fundo que muda com a carta, poeira de ouro e cartas trancadas em silhueta. Puro de rede: quem monta passa a lista e quem tem.
import { h } from '../util.js';

const ICO_CAD = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1.3" fill="currentColor"/></svg>';
const ICO_COROA = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>';
const RUN = (() => { let s = ''; for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, r1 = i % 6 === 0 ? 452 : 462, x1 = 500 + Math.cos(a) * r1, y1 = 500 + Math.sin(a) * r1, x2 = 500 + Math.cos(a) * 475, y2 = 500 + Math.sin(a) * 475; s += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}"/>`; } return s; })();
const ANEL = `<svg viewBox="0 0 1000 1000" fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="500" cy="500" r="480"/><circle cx="500" cy="500" r="440" stroke-dasharray="3 9"/><circle cx="500" cy="500" r="380" stroke-opacity=".5"/>${RUN}<path d="M500 90L860 710H140z" stroke-opacity=".35"/><path d="M500 910L140 290H860z" stroke-opacity=".35"/></svg>`;
const ico = (svg, cls) => { const s = h('span', { class: cls, 'aria-hidden': 'true' }); s.innerHTML = svg; return s; };
const TONS = ['#3d6bff', '#b04cff', '#ffa21c', '#18d6ff', '#5a7cff', '#ff7a2e']; // cor de cada carta (do L01 ao L06): tinge a luz do fundo

/** Quantas lendárias a pessoa tem. Puro. */
export const contaLendarias = (lista, tem) => lista.filter((c) => tem(c)).length;

export function albumLendario({ lista, tem, onVoltar, onLoja, reduzMovimento = false }) {
  const n = lista.length, tot = contaLendarias(lista, tem), completo = tot === n;
  const reduz = reduzMovimento || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let ativo = 0; let raf = 0; let fim = false;

  const nevoa = h('div', { class: 'lg-nevoa', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
  const anel = h('div', { class: 'lg-anel', 'aria-hidden': 'true' }); anel.innerHTML = ANEL;
  const poeira = h('canvas', { class: 'lg-poeira', 'aria-hidden': 'true' });
  const gemas = h('div', { class: 'lg-gemas', role: 'tablist', 'aria-label': 'cartas lendárias' });
  const trilho = h('div', { class: 'lg-trilho', tabindex: '0', 'aria-label': 'álbum lendário, passe pro lado pra ver as cartas' });

  const slides = lista.map((c, i) => {
    const mine = tem(c);
    const foil = h('i', { class: 'lg-foil', 'aria-hidden': 'true' });
    const carta = h('button', { type: 'button', class: `lg-carta${mine ? ' on' : ' off'}`, 'aria-label': `${c.nome}, ${mine ? 'lendária sua' : 'trancada'}` },
      h('img', { src: c.img, alt: '', draggable: 'false', loading: i < 2 ? 'eager' : 'lazy' }), mine ? foil : h('span', { class: 'lg-cad' }, ico(ICO_CAD, 'lg-cad-i'), h('small', {}, 'trancada')));
    const placa = h('div', { class: 'lg-placa' }, h('small', {}, `nº ${String(i + 1).padStart(2, '0')} de ${String(n).padStart(2, '0')}`), h('b', {}, mine ? c.nome : '???'), h('span', {}, mine ? 'lendária sua' : 'o combo da Lojinha libera'));
    const chao = h('div', { class: 'lg-chao', 'aria-hidden': 'true' });
    const slide = h('section', { class: 'lg-slide', 'data-i': String(i), style: `--tom:${TONS[i % TONS.length]}`, 'aria-roledescription': 'carta' }, h('div', { class: 'lg-palco' }, h('div', { class: 'lg-luz', 'aria-hidden': 'true' }), carta, chao), placa);
    if (mine) inclina(carta, foil, reduz);
    carta.addEventListener('click', () => { slide.classList.remove('lg-pulso'); void slide.offsetWidth; slide.classList.add('lg-pulso'); rajada(carta); });
    return slide;
  });
  trilho.append(...slides);
  slides.forEach((s, i) => { s.style.setProperty('--d', `${0.12 * i + 0.25}s`); gemas.append(h('button', { type: 'button', class: `lg-gema${tem(lista[i]) ? ' on' : ''}`, role: 'tab', 'aria-label': `carta ${i + 1}`, onclick: () => ir(i) }, h('i'))); });

  const prog = h('div', { class: 'lg-prog', 'aria-label': `${tot} de ${n} lendárias` }, ...lista.map((c) => h('i', { class: tem(c) ? 'on' : '' })));
  const topo = h('header', { class: 'lg-topo' },
    h('button', { type: 'button', class: 'lg-voltar', 'aria-label': 'voltar', onclick: () => onVoltar && onVoltar() }, '‹'),
    h('p', { class: 'lg-sobre' }, 'coleção exclusiva'),
    h('h1', { class: 'lg-tit' }, completo ? ico(ICO_COROA, 'lg-coroa') : null, 'álbum lendário'),
    h('div', { class: 'lg-cont' }, h('b', {}, `${tot}`), h('small', {}, `/${n}`), prog));
  const rodape = h('footer', { class: 'lg-rodape' }, gemas,
    completo ? h('p', { class: 'lg-ok' }, 'coleção completa. você é lenda.') : h('button', { type: 'button', class: 'lg-loja', onclick: () => onLoja && onLoja() }, 'ver o combo na Lojinha'));

  const raiz = h('div', { class: `lg${completo ? ' lg-completo' : ''}${reduz ? ' lg-reduz' : ''}`, style: `--tom:${TONS[0]}` }, nevoa, h('div', { class: 'lg-raios', 'aria-hidden': 'true' }), anel, poeira, h('div', { class: 'lg-grao', 'aria-hidden': 'true' }), h('div', { class: 'lg-cena' }, topo, trilho, rodape), h('div', { class: 'lg-vinheta', 'aria-hidden': 'true' }));

  function marca() {
    const w = trilho.clientWidth || 1, c = Math.round(trilho.scrollLeft / (slides[0].offsetWidth || w));
    const i = Math.max(0, Math.min(n - 1, c)); if (i !== ativo || !raiz.dataset.pronto) { ativo = i; raiz.dataset.pronto = '1'; raiz.style.setProperty('--tom', TONS[i % TONS.length]); }
    slides.forEach((s, k) => s.classList.toggle('ativo', k === ativo)); [...gemas.children].forEach((g, k) => { g.classList.toggle('atual', k === ativo); g.setAttribute('aria-selected', k === ativo ? 'true' : 'false'); });
  }
  function ir(i) { const s = slides[i]; if (s) trilho.scrollTo({ left: s.offsetLeft - (trilho.clientWidth - s.offsetWidth) / 2, behavior: reduz ? 'auto' : 'smooth' }); }
  let tick = 0; trilho.addEventListener('scroll', () => { cancelAnimationFrame(tick); tick = requestAnimationFrame(marca); }, { passive: true });
  trilho.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') ir(Math.min(n - 1, ativo + 1)); if (e.key === 'ArrowLeft') ir(Math.max(0, ativo - 1)); });

  /* poeira de ouro */
  const pc = poeira.getContext('2d'); let W = 0, H = 0;
  const pts = Array.from({ length: 56 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.7 + .4, v: Math.random() * .00006 + .00002, f: Math.random() * 6 }));
  function dim() { const r = poeira.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = poeira.width = Math.max(1, r.width * d); H = poeira.height = Math.max(1, r.height * d); }
  const faiscas = [];
  function rajada(el) { const r = el.getBoundingClientRect(), b = poeira.getBoundingClientRect(), d = W / (b.width || 1); const cx = (r.left + r.width / 2 - b.left) * d, cy = (r.top + r.height / 2 - b.top) * d; for (let k = 0; k < 34; k++) { const a = Math.random() * 6.283, v = (Math.random() * 3.2 + 1.2) * d; faiscas.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, l: 1, r: (Math.random() * 2 + 1) * d }); } }
  function quadro(t) {
    if (fim) return; if (!W) dim(); pc.clearRect(0, 0, W, H);
    for (const p of pts) { p.y -= p.v * 16; p.x += Math.sin(t / 2400 + p.f) * .00022; if (p.y < 0) p.y = 1; pc.fillStyle = `rgba(255,214,140,${.16 + .3 * Math.sin(t / 900 + p.f) ** 2})`; pc.beginPath(); pc.arc(p.x * W, p.y * H, p.r * (W / 400), 0, 7); pc.fill(); }
    for (let k = faiscas.length - 1; k >= 0; k--) { const f = faiscas[k]; f.x += f.vx; f.y += f.vy; f.vy += .05; f.l -= .018; if (f.l <= 0) { faiscas.splice(k, 1); continue; } pc.fillStyle = `rgba(255,226,150,${f.l})`; pc.beginPath(); pc.arc(f.x, f.y, f.r * f.l, 0, 7); pc.fill(); }
    raf = reduz ? 0 : requestAnimationFrame(quadro);
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { W = 0; if (reduz) quadro(0); }) : null; if (ro) ro.observe(poeira);
  raf = requestAnimationFrame((t) => { quadro(t); marca(); });
  setTimeout(() => { marca(); const p = tem(lista[0]) ? 0 : Math.max(0, lista.findIndex((c) => tem(c))); if (p > 0) ir(p); }, 60);

  raiz.cleanup = () => { fim = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); };
  return raiz;
}

/** Inclina a carta seguindo o dedo/mouse e move o brilho holográfico (--mx/--my); sozinha balança de leve quando ninguém toca. */
function inclina(carta, foil, reduz) {
  if (reduz) return;
  const set = (x, y) => { carta.style.setProperty('--rx', `${((0.5 - y) * 16).toFixed(2)}deg`); carta.style.setProperty('--ry', `${((x - 0.5) * 18).toFixed(2)}deg`); foil.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`); foil.style.setProperty('--my', `${(y * 100).toFixed(1)}%`); };
  const mov = (e) => { const r = carta.getBoundingClientRect(); set(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))); carta.classList.add('lg-toque'); };
  const solta = () => { carta.classList.remove('lg-toque'); carta.style.removeProperty('--rx'); carta.style.removeProperty('--ry'); foil.style.removeProperty('--mx'); foil.style.removeProperty('--my'); };
  carta.addEventListener('pointermove', mov); carta.addEventListener('pointerdown', mov); carta.addEventListener('pointerleave', solta); carta.addEventListener('pointerup', solta); carta.addEventListener('pointercancel', solta);
}
