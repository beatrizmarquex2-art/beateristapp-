// Cola do leitor de tablatura em imagem com o navegador: abre o PDF/imagem da Bea, desenha as páginas, lê os números
// (OCR local: biblioteca de leitura de texto guardada no app, baixada só na 1ª vez que usar) e devolve o texto da tab.
// Nada sai do aparelho. A parte de análise é pura e fica em tabocr.js.
import { lerTab, lerParaTexto } from './tabocr.js';

const BASE = new URL('./vendor/tesseract/', import.meta.url);
let engine = null; let pdfjs = null;

async function pdf() {
  if (pdfjs) return pdfjs;
  const base = new URL('./vendor/pdfjs/', import.meta.url);
  pdfjs = await import(new URL('pdf.min.mjs', base).href);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', base).href;
  return pdfjs;
}

async function motor(onStatus) {
  if (engine) return engine;
  onStatus?.('baixando o leitor de texto (só na 1ª vez, uns 8 MB)…');
  const T = await import(new URL('tesseract.esm.min.js', BASE).href);
  const create = T.createWorker || (T.default && T.default.createWorker);
  const worker = await create('eng', 1, { workerPath: new URL('worker.min.js', BASE).href, corePath: new URL('core', BASE).href.replace(/\/?$/, ''), langPath: new URL('lang', BASE).href, gzip: true, workerBlobURL: false });
  engine = worker; return worker;
}
export async function fechar() { if (engine) { try { await engine.terminate(); } catch (e) { /* já fechado */ } engine = null; } }

const canvasPng = (gl, S, pad) => {
  const gw = (gl.w + pad * 2) * S; const gh = (gl.h + pad * 2) * S; const c = document.createElement('canvas'); c.width = gw; c.height = gh;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, gw, gh); ctx.fillStyle = '#000';
  for (let y = 0; y < gl.h; y++) { let x = 0; while (x < gl.w) { if (!gl.bits[y * gl.w + x]) { x++; continue; } let x2 = x; while (x2 < gl.w && gl.bits[y * gl.w + x2]) x2++; ctx.fillRect((x + pad) * S, (y + pad) * S, (x2 - x) * S, S); x = x2; } }
  return c;
};

/** Páginas do arquivo como tons de cinza { w, h, g }. PDF: renderiza a ~2000 px de largura. */
async function paginas(file, onStatus) {
  const out = [];
  const gray = (cv) => { const ctx = cv.getContext('2d'); const d = ctx.getImageData(0, 0, cv.width, cv.height).data; const g = new Uint8Array(cv.width * cv.height); for (let i = 0, k = 0; i < d.length; i += 4, k++) g[k] = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) | 0; return { w: cv.width, h: cv.height, g }; };
  if (/pdf/i.test(file.type) || /\.pdf$/i.test(file.name)) {
    const lib = await pdf(); const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; const n = Math.min(doc.numPages, 12);
    for (let i = 1; i <= n; i++) {
      onStatus?.(`abrindo a página ${i} de ${n}…`); const pg = await doc.getPage(i); const v0 = pg.getViewport({ scale: 1 }); const sc = Math.max(1.5, Math.min(4, 2000 / v0.width));
      const v = pg.getViewport({ scale: sc }); const cv = document.createElement('canvas'); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
      const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); await pg.render({ canvasContext: ctx, viewport: v }).promise; out.push(gray(cv));
    }
    return out;
  }
  const bmp = await createImageBitmap(file); const sc = bmp.width < 1600 ? Math.min(3, 2000 / bmp.width) : 1;
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * sc); cv.height = Math.round(bmp.height * sc); const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
  return [gray(cv)];
}

/**
 * Lê a tablatura de um PDF ou imagem. onStatus(texto) conta o que está fazendo.
 * Devolve { text, bars, notas, perBeat, avisos } (text = formato de sempre, com [trecho N]).
 */
export async function lerArquivo(file, { onStatus, grid = 0 } = {}) {
  const pgs = await paginas(file, onStatus); const worker = await motor(onStatus);
  const ler = async (gl) => {
    for (const [S, pad, psm] of [[3, 10, '10'], [4, 16, '8'], [2, 20, '13']]) {
      await worker.setParameters({ tessedit_char_whitelist: '0123456789()x', tessedit_pageseg_mode: psm });
      const r = await worker.recognize(canvasPng(gl, S, pad)); const t = (r.data.text || '').trim(); if (t) return t;
    }
    return '';
  };
  const all = { sistemas: [], avisos: [] };
  for (let i = 0; i < pgs.length; i++) {
    onStatus?.(`lendo a página ${i + 1} de ${pgs.length}…`);
    const r = await lerTab(pgs[i], ler); all.sistemas.push(...r.sistemas); all.avisos.push(...r.avisos);
    await new Promise((res) => setTimeout(res, 0));
  }
  if (!all.sistemas.length) throw new Error('não achei linhas de tablatura nesse arquivo');
  const r = lerParaTexto(all, { grid }); return { ...r, avisos: [...new Set(all.avisos)] };
}
