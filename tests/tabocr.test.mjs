import test from 'node:test';
import assert from 'node:assert/strict';
import { acharSistemas, lerTab, lerParaTexto } from '../js/tabocr.js';
import { parseTab } from '../js/tablatura.js';

/* imagem sintética: 6 linhas, 2 compassos, números desenhados com uma fonte de pixels 5x7 (nada de música real) */
const FONT = {
  0: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], 1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'], 3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], 5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
};
function desenha(notas, { w = 900, h = 260, sp = 24, S = 3 } = {}) {
  const g = new Uint8Array(w * h).fill(255); const ys = [40, 40 + sp, 40 + 2 * sp, 40 + 3 * sp, 40 + 4 * sp, 40 + 5 * sp];
  const px = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) g[y * w + x] = 0; };
  for (const y of ys) for (let x = 20; x <= 880; x++) { px(x, y); px(x, y + 1); }
  for (const x of [20, 450, 880]) for (let y = ys[0]; y <= ys[5] + 1; y++) { px(x, y); px(x + 1, y); }
  for (const [x, s, f] of notas) {
    const txt = String(f); let cx = x; // halo branco atrás do número (como nas tabs impressas)
    for (let yy = ys[s] - 12; yy <= ys[s] + 12; yy++) for (let xx = x - 3; xx <= x + txt.length * (5 * S + 3) + 1; xx++) if (xx >= 0 && yy >= 0) g[yy * w + xx] = 255;
    for (const ch of txt) { const bm = FONT[ch]; for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (bm[r][c] === '1') for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) px(cx + c * S + dx, ys[s] - Math.floor((7 * S) / 2) + r * S + dy); cx += 5 * S + 3; }
  }
  return { w, h, g };
}
// "leitor de texto" de mentira: reconhece o glifo comparando com a fonte
const ler = async (gl) => {
  let best = ''; let bd = 1e9;
  for (const [d, bm] of Object.entries(FONT)) {
    const S = gl.h / 7; let diff = 0;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) { const on = bm[r][c] === '1'; const x = Math.floor((c + 0.5) * S); const y = Math.floor((r + 0.5) * S); const got = x < gl.w && y < gl.h && gl.bits[y * gl.w + x]; if (on !== !!got) diff++; }
    if (diff < bd) { bd = diff; best = d; }
  }
  return bd <= 6 ? best : '';
};

const NOTAS = [[60, 2, 3], [140, 1, 0], [200, 0, 5], [260, 3, 24], [330, 4, 2], [380, 5, 0], [500, 1, 5], [600, 2, 4], [700, 0, 0], [800, 5, 3]];

test('acha o sistema de 6 linhas e a largura', () => {
  const s = acharSistemas(desenha(NOTAS)); assert.equal(s.length, 1); assert.equal(s[0].ys.length, 6); assert.equal(Math.round(s[0].sp), 24);
});
test('lê casas (inclusive 24), cordas e divide nos compassos', async () => {
  const r = await lerTab(desenha(NOTAS), ler);
  assert.equal(r.sistemas.length, 1); const bars = r.sistemas[0].bars; assert.equal(bars.length, 2);
  const got = bars.flatMap((b) => b.notas.map((n) => [Math.round(n.x), n.s, n.fret])).sort((a, b) => a[0] - b[0]);
  assert.deepEqual(got.map((n) => [n[1], n[2]]), NOTAS.map((n) => [n[1], n[2]]));
});
test('vira tab em texto que o leitor da Biblioteca entende, com as casas certas', async () => {
  const r = await lerTab(desenha(NOTAS), ler); const t = lerParaTexto(r, {});
  assert.equal(t.bars, 2); assert.equal(t.notas, NOTAS.length);
  const p = parseTab(t.text, { cat: 'violao', perBeat: t.perBeat });
  assert.deepEqual(p.events.map((e) => e.fret).sort((a, b) => a - b), NOTAS.map((n) => n[2]).sort((a, b) => a - b));
  assert.equal(p.nLines, 6);
});
test('capotraste soma semitons na hora de tocar, sem mudar as casas', async () => {
  const t = lerParaTexto(await lerTab(desenha(NOTAS), ler), {});
  const a = parseTab(t.text, { cat: 'violao', perBeat: t.perBeat }); const b = parseTab(t.text, { cat: 'violao', perBeat: t.perBeat, capo: 6 });
  assert.deepEqual(b.events.map((e) => e.fret), a.events.map((e) => e.fret)); assert.deepEqual(b.events.map((e) => e.midi), a.events.map((e) => e.midi + 6));
});
test('imagem sem tablatura não quebra', async () => {
  const r = await lerTab({ w: 200, h: 100, g: new Uint8Array(200 * 100).fill(255) }, ler); assert.equal(r.sistemas.length, 0); assert.ok(r.avisos.length);
});
