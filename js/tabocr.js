// Leitor de tablatura em imagem (print ou PDF do próprio aparelho): acha as linhas da tab, separa os números
// das casas, agrupa os iguais (só 1 leitura de texto por formato) e monta o texto da tab, que a Bea revisa antes de salvar.
// Puro: recebe tons de cinza { w, h, g:Uint8Array } e uma função `ler(glifo)` que devolve o texto de UM número/símbolo.
// Nada sai do aparelho. Testado em tests/tabocr.test.mjs.
const DARK = 150;

/** Linhas horizontais longas → grupos de 6 (violão/guitarra) ou 4 (baixo) com espaçamento igual. */
export function acharSistemas({ w, h, g }) {
  const dark = new Int32Array(h);
  for (let y = 0; y < h; y++) { let c = 0; const o = y * w; for (let x = 0; x < w; x++) if (g[o + x] < DARK) c++; dark[y] = c; }
  const lines = []; let y = 0;
  while (y < h) {
    if (dark[y] > w * 0.3) { let y2 = y; while (y2 + 1 < h && dark[y2 + 1] > w * 0.3) y2++; lines.push({ y: (y + y2) / 2, t: y2 - y + 1 }); y = y2 + 1; } else y++;
  }
  const out = [];
  for (let i = 0; i < lines.length;) {
    const d = lines[i + 1] ? lines[i + 1].y - lines[i].y : 0; let j = i;
    if (d >= 6 && d <= 90) while (lines[j + 1] && Math.abs(lines[j + 1].y - lines[j].y - d) <= Math.max(2, d * 0.2)) j++;
    const n = j - i + 1;
    if (n === 6 || n === 4) out.push({ ys: lines.slice(i, j + 1).map((l) => l.y), sp: d, t: Math.max(...lines.slice(i, j + 1).map((l) => l.t)) });
    i = j + 1;
  }
  return out;
}

/** Limites do sistema: x inicial/final e barras de compasso (linhas verticais que cruzam todas as cordas). */
function limites({ w, g }, s) {
  const y1 = Math.round(s.ys[0]); const y2 = Math.round(s.ys[s.ys.length - 1]);
  let x0 = 0; let x1 = w - 1; const yy = Math.round(s.ys[0]);
  while (x0 < w && g[yy * w + x0] >= DARK && g[(yy + 1) * w + x0] >= DARK && g[(yy - 1) * w + x0] >= DARK) x0++;
  while (x1 > x0 && g[yy * w + x1] >= DARK && g[(yy + 1) * w + x1] >= DARK && g[(yy - 1) * w + x1] >= DARK) x1--;
  const cols = [];
  for (let x = x0; x <= x1; x++) { let c = 0; for (let y = y1; y <= y2; y++) if (g[y * w + x] < DARK) c++; if (c >= (y2 - y1 + 1) * 0.94) cols.push(x); }
  const bars = []; // [{x0,x1}] largura de cada barra (as duplas viram uma)
  for (const x of cols) { const l = bars[bars.length - 1]; if (l && x - l.x1 <= Math.max(3, s.sp * 0.5)) l.x1 = x; else bars.push({ x0: x, x1: x }); }
  return { x0, x1, y1, y2, bars };
}

/** Componentes conexos (8 vizinhos) de uma máscara. */
function componentes(mask, w, h, box) {
  const seen = new Uint8Array(w * h); const comps = []; const st = [];
  for (let y = box.y0; y <= box.y1; y++) for (let x = box.x0; x <= box.x1; x++) {
    const i = y * w + x; if (!mask[i] || seen[i]) continue;
    let minx = x; let maxx = x; let miny = y; let maxy = y; let area = 0; const px = []; st.push(i); seen[i] = 1;
    while (st.length) {
      const k = st.pop(); const cy = (k / w) | 0; const cx = k - cy * w; area++; px.push(k);
      if (cx < minx) minx = cx; if (cx > maxx) maxx = cx; if (cy < miny) miny = cy; if (cy > maxy) maxy = cy;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx; const ny = cy + dy; if (nx < box.x0 || nx > box.x1 || ny < box.y0 || ny > box.y1) continue;
        const n = ny * w + nx; if (mask[n] && !seen[n]) { seen[n] = 1; st.push(n); }
      }
    }
    comps.push({ x0: minx, x1: maxx, y0: miny, y1: maxy, area, px });
  }
  return comps;
}

/** Recorta um glifo normalizado (tons de cinza, fundo branco) para ser lido: devolve também uma assinatura para agrupar iguais. */
function glifo(img, c, sp) {
  const gw = c.x1 - c.x0 + 1; const gh = c.y1 - c.y0 + 1; const bits = new Uint8Array(gw * gh);
  for (const k of c.px) { const y = (k / img.w) | 0; bits[(y - c.y0) * gw + (k - y * img.w - c.x0)] = 1; }
  // assinatura 10x14 (fração de tinta por célula) + proporção
  const SW = 10; const SH = 14; const sig = new Float32Array(SW * SH);
  for (let sy = 0; sy < SH; sy++) for (let sx = 0; sx < SW; sx++) {
    const xa = Math.floor((sx * gw) / SW); const xb = Math.max(xa + 1, Math.floor(((sx + 1) * gw) / SW)); const ya = Math.floor((sy * gh) / SH); const yb = Math.max(ya + 1, Math.floor(((sy + 1) * gh) / SH));
    let n = 0; let t = 0; for (let yy = ya; yy < yb; yy++) for (let xx = xa; xx < xb; xx++) { t++; if (bits[yy * gw + xx]) n++; } sig[sy * SW + sx] = t ? n / t : 0;
  }
  return { w: gw, h: gh, bits, sig, ratio: gw / gh };
}
const dist = (a, b) => { let d = 0; for (let i = 0; i < a.sig.length; i++) { const v = a.sig[i] - b.sig[i]; d += v * v; } return Math.sqrt(d / a.sig.length) + Math.abs(a.ratio - b.ratio) * 0.5; };

/**
 * Lê uma imagem de tab. Devolve { sistemas:[{ ys, bars:[{ x0,x1,cols:[{ x, notas:[{ s, fret }] }] }] }], simbolos, avisos }.
 * `ler(g)` recebe { w, h, bits } (1 = tinta) e responde o texto lido, p. ex. "7", "12", "(" ou "".
 */
export async function lerTab(img, ler) {
  const sistemas = acharSistemas(img); const avisos = []; const todos = [];
  if (!sistemas.length) return { sistemas: [], avisos: ['não achei linhas de tablatura nessa imagem'], simbolos: 0 };
  for (const s of sistemas) {
    const L = limites(img, s); const { w, h, g } = img; const nl = s.ys.length;
    const box = { x0: L.x0 + 2, x1: L.x1 - 2, y0: Math.max(1, Math.round(L.y1 - s.sp * 0.9)), y1: Math.min(h - 2, Math.round(L.y2 + s.sp * 0.9)) };
    const mask = new Uint8Array(w * h);
    for (let y = box.y0; y <= box.y1; y++) for (let x = box.x0; x <= box.x1; x++) if (g[y * w + x] < DARK) mask[y * w + x] = 1;
    // tira as linhas da tab: só as colunas em que a tinta é só a linha (se há número ali, a coluna fica inteira)
    const half = Math.ceil(s.t / 2) + 1; const win = Math.max(half + 2, Math.round(s.sp * 0.42));
    for (const yc of s.ys) {
      const yr = Math.round(yc);
      for (let x = box.x0; x <= box.x1; x++) {
        let c = 0; for (let y = yr - win; y <= yr + win; y++) c += mask[y * w + x];
        if (c <= s.t + 1) for (let y = yr - half; y <= yr + half; y++) mask[y * w + x] = 0;
      }
    }
    for (const b of L.bars) for (let x = b.x0 - 1; x <= b.x1 + 1; x++) for (let y = box.y0; y <= box.y1; y++) mask[y * w + x] = 0;
    const comps = componentes(mask, w, h, box).filter((c) => {
      const ch = c.y1 - c.y0 + 1; const cw = c.x1 - c.x0 + 1;
      return ch >= s.sp * 0.4 && ch <= s.sp * 1.35 && cw <= s.sp * 1.25 && cw / ch < 1.6 && c.area >= s.sp * 0.4;
    });
    const sis = { s, L, comps, nl };
    todos.push(sis);
  }
  // agrupa glifos parecidos (1 leitura por grupo)
  const grupos = []; let total = 0;
  for (const sis of todos) for (const c of sis.comps) {
    c.g = glifo(img, c, sis.s.sp); total++;
    let best = null; let bd = 1e9; for (const gr of grupos) { const d = dist(c.g, gr.rep); if (d < bd) { bd = d; best = gr; } }
    if (best && bd < 0.09) { best.n++; if (best.amostras.length < 3) best.amostras.push(c.g); c.gr = best; } else { const gr = { rep: c.g, amostras: [c.g], n: 1, txt: null }; grupos.push(gr); c.gr = gr; }
  }
  // cada grupo é lido em até 3 amostras e vale a leitura válida que mais se repete
  for (const gr of grupos) {
    const votos = new Map();
    for (const a of gr.amostras) { const t = String((await ler(a)) ?? '').replace(/\s+/g, ''); if (/^[0-9()xX]{1,3}$/.test(t)) votos.set(t, (votos.get(t) || 0) + 1); }
    gr.txt = [...votos].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  }
  // monta os números: glifos vizinhos na mesma corda viram "12"; parênteses envolvem notas fantasma
  const out = [];
  for (const sis of todos) {
    const { s, L, comps } = sis;
    const toks = comps.map((c) => ({ c, txt: c.gr.txt, cx: (c.x0 + c.x1) / 2, cy: (c.y0 + c.y1) / 2 })).filter((t) => t.txt);
    toks.forEach((t) => { let bi = 0; let bd = 1e9; s.ys.forEach((yy, i) => { const d = Math.abs(yy - t.cy); if (d < bd) { bd = d; bi = i; } }); t.s = bi; });
    toks.sort((a, b) => a.s - b.s || a.c.x0 - b.c.x0);
    const nums = []; let cur = null;
    for (const t of toks) {
      if (cur && cur.s === t.s && t.c.x0 - cur.x1 <= s.sp * 0.45) { cur.txt += t.txt; cur.x1 = t.c.x1; cur.cx = (cur.x0 + cur.x1) / 2; } else { cur = { s: t.s, txt: t.txt, x0: t.c.x0, x1: t.c.x1, cx: t.cx }; nums.push(cur); }
    }
    const notas = [];
    for (const n of nums) {
      const m = /^\(?\s*(\d{1,2})\s*\)?$/.exec(n.txt.replace(/[Oo]/g, '0'));
      if (m) { const f = Number(m[1]); if (f <= 24) notas.push({ s: n.s, fret: f, x: n.cx, x0: n.x0, x1: n.x1, ghost: /\(/.test(n.txt) || /\)/.test(n.txt) }); else avisos.push(`número estranho "${n.txt}" ignorado`); }
    }
    // parênteses soltos ao redor de um número (glifos separados "(" "0" ")") → nota fantasma, vira normal
    const bars = []; const edges = [L.x0, ...L.bars.filter((b) => b.x0 > L.x0 + s.sp).map((b) => (b.x0 + b.x1) / 2)]; if (edges[edges.length - 1] < L.x1 - s.sp) edges.push(L.x1);
    for (let i = 0; i + 1 < edges.length; i++) bars.push({ x0: edges[i], x1: edges[i + 1], notas: notas.filter((n) => n.x >= edges[i] && n.x < edges[i + 1]) });
    out.push({ ys: s.ys, sp: s.sp, nl: sis.nl, y: s.ys[0], bars: bars.filter((b) => b.notas.length || b.x1 - b.x0 > s.sp * 3) });
  }
  return { sistemas: out, avisos: [...new Set(avisos)], simbolos: total, grupos: grupos.map((x) => ({ txt: x.txt, n: x.n })) };
}

const LAB = { 6: ['e', 'B', 'G', 'D', 'A', 'E'], 4: ['G', 'D', 'A', 'E'] };

/**
 * Posições na barra → texto de tab. As distâncias horizontais viram tempo (layout proporcional); `grid` = colunas por batida.
 * O capotraste não muda as casas do texto: é aplicado na hora de tocar/ouvir (parseTab, opção capo).
 */
export function lerParaTexto(res, { grid = 0, compassos = 4 } = {}) {
  const nl = res.sistemas[0]?.nl || 6; const bars = [];
  for (const sis of res.sistemas) for (const b of sis.bars) bars.push({ ...b, nl: sis.nl });
  if (!bars.length) return { text: '', bars: 0, notas: 0, perBeat: 4 };
  // resolução: pelo menor intervalo entre colunas dentro das barras, em relação à largura média da batida
  const cols = (b) => { const xs = []; for (const n of b.notas.slice().sort((a, c) => a.x - c.x)) { const l = xs[xs.length - 1]; if (l && n.x - l.x < 8) l.n.push(n); else xs.push({ x: n.x, n: [n] }); } return xs; };
  let g = grid;
  if (!g) { let ratio = 1; for (const b of bars) { const cs = cols(b); const bw = (b.x1 - b.x0) / 4; for (let i = 1; i < cs.length; i++) ratio = Math.min(ratio, (cs[i].x - cs[i - 1].x) / bw); } g = ratio < 0.2 ? 4 : 2; }
  const per = 4 * g; let notas = 0; const lines = Array.from({ length: nl }, () => ''); const labs = LAB[nl] || LAB[6];
  const cell = (k) => k;
  bars.forEach((b) => {
    const bw = b.x1 - b.x0; const slots = new Map();
    for (const c of cols(b)) {
      const pos = Math.min(per - 1, Math.max(0, Math.round(((c.x - b.x0 - bw * 0.03) / (bw * 0.97)) * per)));
      let s = pos; while (slots.has(s) && s < per - 1) s++;
      slots.set(s, c.n);
    }
    for (let li = 0; li < nl; li++) {
      let seg = '';
      for (let k = 0; k < per; k++) { const n = (slots.get(cell(k)) || []).find((q) => q.s === li); if (n) notas++; seg += String(n ? n.fret : '-').padEnd(2, '-'); }
      lines[li] += seg + '|';
    }
  });
  const len = per * 2 + 1; const out = [];
  for (let i = 0; i < bars.length; i += compassos) {
    out.push(`[trecho ${i / compassos + 1}]`);
    for (let li = 0; li < nl; li++) out.push(`${labs[li]}|${lines[li].slice(i * len, (i + compassos) * len)}`);
  }
  return { text: out.join('\n'), bars: bars.length, notas, perBeat: g * 2 };
}
