// Estudar com PDF + vídeo: a partitura da própria Bea (PDF/imagem guardado só neste aparelho) ao lado do vídeo do YouTube
// com loop A–B e velocidade, mais um "ouvido": mostra ao vivo a nota que ela toca. Nada daqui vai pra nuvem nem pros alunos.
import { h } from '../util.js';
import { db } from '../db.js';
import * as T from '../tools-logic.js';
import * as P from '../pitch.js';
import { corNota } from '../cores-notas.js';
import { audio } from '../audio.js';
import { getMic, micMessage } from '../mic-access.js';
import { toast } from '../ui.js';

const YT = 'https://www.youtube.com';
export const pdfKey = (id) => `bibpdf:${id}`;
export const savePdf = (id, file) => file.arrayBuffer().then((buf) => db.metaSet(pdfKey(id), { buf, type: file.type || 'application/pdf', name: file.name || 'partitura' }));
export const loadPdf = (id) => db.metaGet(pdfKey(id));
export const dropPdf = (id) => db.metaDel(pdfKey(id)).catch(() => {});

let pdfjs = null;
async function lib() {
  if (pdfjs) return pdfjs;
  const base = new URL('../vendor/pdfjs/', import.meta.url);
  pdfjs = await import(new URL('pdf.min.mjs', base).href);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', base).href;
  return pdfjs;
}

/* ---------- partitura (PDF ou imagem) ---------- */
function partitura(rec) {
  const box = h('div', { class: 'tbs-pages', tabindex: '0', 'aria-label': 'Partitura (role para ver as páginas)' }, h('p', { class: 'muted pad' }, 'abrindo a partitura…'));
  const label = h('output', { class: 'tbs-pg' }, '');
  let zoom = 1; let doc = null; let urls = []; let alive = true; let width = 0; let token = 0;
  const render = async () => {
    const my = ++token; if (!doc && !urls.length) return;
    const w = Math.max(280, (box.clientWidth || 360) - 4) * zoom; width = w; const nodes = [];
    if (doc) {
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i); if (!alive || my !== token) return;
        const v1 = page.getViewport({ scale: 1 }); const sc = w / v1.width; const dpr = Math.min(2, window.devicePixelRatio || 1);
        const vp = page.getViewport({ scale: sc * dpr }); const c = h('canvas', { class: 'tbs-cv', width: Math.floor(vp.width), height: Math.floor(vp.height), 'data-p': String(i) });
        c.style.width = `${Math.floor(w)}px`; c.style.height = `${Math.floor(vp.height / dpr)}px`; nodes.push(c);
        if (i === 1) box.replaceChildren(c); else box.append(c);
        await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; if (!alive || my !== token) return;
      }
      label.textContent = `${doc.numPages} página${doc.numPages > 1 ? 's' : ''}`;
    } else { box.replaceChildren(...urls.map((u) => h('img', { class: 'tbs-cv', src: u, alt: 'partitura', style: `width:${Math.floor(w)}px` }))); label.textContent = `${urls.length} imagem`; }
  };
  const zbtn = (t, aria, f) => h('button', { class: 'tbs-z', type: 'button', 'aria-label': aria, onclick: () => { zoom = Math.max(0.6, Math.min(3, zoom * f)); render(); } }, t);
  (async () => {
    const f = await loadPdf(rec.id);
    if (!f) { box.replaceChildren(h('p', { class: 'muted pad' }, 'a partitura não está neste aparelho. abra “editar” e anexe o PDF de novo.')); return; }
    try {
      if (/^image\//.test(f.type)) { urls = [URL.createObjectURL(new Blob([f.buf], { type: f.type }))]; }
      else { const L = await lib(); doc = await L.getDocument({ data: new Uint8Array(f.buf.slice(0)) }).promise; }
      await render();
    } catch (e) { console.error(e); box.replaceChildren(h('p', { class: 'muted pad' }, 'não consegui abrir esse PDF. tente anexar de novo ou usar uma imagem.')); }
  })();
  const el = h('section', { class: 'card pad tbs-card' }, h('div', { class: 'tbs-bar' }, h('b', {}, 'partitura'), label, zbtn('−', 'Diminuir', 1 / 1.25), zbtn('+', 'Aumentar', 1.25)), box);
  return { el, cleanup: () => { alive = false; urls.forEach((u) => URL.revokeObjectURL(u)); try { doc && doc.destroy(); } catch { /* ok */ } }, relayout: () => { if (Math.abs((box.clientWidth || 0) - width / zoom) > 40) render(); } };
}

/* ---------- vídeo com loop A–B ---------- */
function video(link) {
  const id = T.ytId(link); if (!id) return null;
  let frame = null; let info = { currentTime: 0, duration: 0, playerState: -1, playbackRate: 1 }; let infoAt = 0; let A = null; let B = null; let rate = 1; let looping = true; let guard = 0;
  const send = (func, args = []) => frame && frame.contentWindow && frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' }), YT);
  const now = () => info.currentTime + (info.playerState === 1 ? ((performance.now() - infoAt) / 1000) * (info.playbackRate || 1) : 0);
  const onMsg = (e) => {
    if (e.origin !== YT || !frame || e.source !== frame.contentWindow) return; let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
    if (m && m.event === 'onReady') send('setPlaybackRate', [rate]);
    if (m && m.event === 'infoDelivery' && m.info) { Object.assign(info, m.info); infoAt = performance.now(); paint(); }
    if (m && m.event === 'onStateChange') { info.playerState = m.info; infoAt = performance.now(); paint(); }
  };
  window.addEventListener('message', onMsg);
  const timer = setInterval(() => {
    if (!looping || A == null || B == null || B <= A || info.playerState !== 1) return;
    if (now() >= B && performance.now() > guard) { send('seekTo', [A, true]); info.currentTime = A; infoAt = performance.now(); guard = performance.now() + 400; }
  }, 50);
  const clock = h('output', { class: 'tbs-clock' }, '0:00'); const aOut = h('b', {}, '—'); const bOut = h('b', {}, '—');
  const mk = (t, aria, f, cls = '') => h('button', { class: `tbs-b ${cls}`, type: 'button', 'aria-label': aria, onclick: f }, t);
  const play = mk('▶ tocar', 'Tocar ou pausar o vídeo', () => { if (info.playerState === 1) send('pauseVideo'); else { if (A != null && now() < A - 0.5) send('seekTo', [A, true]); send('playVideo'); } }, 'big');
  const speeds = h('div', { class: 'tbs-sp', role: 'radiogroup', 'aria-label': 'Velocidade do vídeo' }, ...[0.5, 0.75, 1].map((sp) => h('button', { type: 'button', role: 'radio', 'data-r': String(sp), onclick: () => { rate = sp; send('setPlaybackRate', [sp]); paint(); } }, sp === 1 ? 'normal' : `${Math.round(sp * 100)}%`)));
  const loopB = mk('loop', 'Repetir o trecho', () => { looping = !looping; paint(); }, 'on');
  function paint() {
    clock.textContent = `${T.fmtTime(now())}${info.duration ? ` / ${T.fmtTime(info.duration)}` : ''}`; aOut.textContent = A != null ? T.fmtTime(A) : '—'; bOut.textContent = B != null ? T.fmtTime(B) : '—';
    speeds.querySelectorAll('button').forEach((b) => { const on = Number(b.dataset.r) === rate; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    loopB.classList.toggle('on', looping); loopB.setAttribute('aria-pressed', String(looping)); play.textContent = info.playerState === 1 ? '⏸ pausar' : '▶ tocar';
  }
  const clk = setInterval(paint, 500);
  frame = h('iframe', { class: 'tbs-yt', src: `${YT}/embed/${id}?enablejsapi=1&playsinline=1&rel=0&origin=${encodeURIComponent(location.origin)}`, title: 'Vídeo da música (YouTube)', allow: 'autoplay; encrypted-media; picture-in-picture', allowfullscreen: 'true', referrerpolicy: 'strict-origin-when-cross-origin' });
  frame.addEventListener('load', () => { frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT); setTimeout(() => send('setPlaybackRate', [rate]), 600); });
  paint();
  const el = h('section', { class: 'card pad tbs-card' },
    h('div', { class: 'tbs-bar' }, h('b', {}, 'vídeo original'), clock), h('div', { class: 'tbs-vid' }, frame),
    h('div', { class: 'tbs-row' }, play, mk('⟲ início', 'Voltar o vídeo pro começo do trecho', () => { send('seekTo', [A != null ? A : 0, true]); })),
    h('div', { class: 'tbs-row ab' }, mk('marcar A', 'Marcar o início do trecho aqui', () => { A = now(); if (B != null && B <= A) B = null; paint(); }), aOut, mk('marcar B', 'Marcar o fim do trecho aqui', () => { if (now() > (A || 0) + 0.5) { B = now(); paint(); } else toast('marque o B depois do A'); }), bOut, mk('limpar', 'Limpar o trecho', () => { A = null; B = null; paint(); })),
    h('div', { class: 'tbs-row' }, speeds, loopB));
  return { el, cleanup: () => { clearInterval(timer); clearInterval(clk); window.removeEventListener('message', onMsg); } };
}

/* ---------- ouvido: a nota que a Bea toca, ao vivo ---------- */
function ouvido() {
  let on = false; let raf = 0; let stream = null; let src = null; let an = null; let buf = null;
  const note = h('b', { class: 'tbs-nota' }, '—'); const hint = h('small', {}, 'toque uma corda'); const bar = h('i', { class: 'tbs-cents' }); const out = h('div', { class: 'tbs-live', 'aria-live': 'off' }, note, bar, hint);
  const btn = h('button', { class: 'tbs-b big', type: 'button' }, '🎤 ouvir o que eu toco');
  const stop = () => { on = false; cancelAnimationFrame(raf); try { src && src.disconnect(); } catch { /* ok */ } stream && stream.getTracks().forEach((t) => t.stop()); stream = null; btn.textContent = '🎤 ouvir o que eu toco'; note.textContent = '—'; note.style.color = ''; delete document.documentElement.dataset.mic; };
  const tick = () => {
    if (!on) return; an.getFloatTimeDomainData(buf); const w = buf.subarray(buf.length - 4096);
    if (P.rms(w) > 0.012) { const r = P.detectPitch(w, audio().sampleRate, { min: 60, max: 1400 }); if (r && r.clarity > 0.85) { const n = P.noteOf(r.freq); note.textContent = n.label; note.style.color = corNota(n.midi); bar.style.setProperty('--c', String(n.cents)); hint.textContent = `${n.cents > 0 ? '+' : ''}${n.cents} cents`; } }
    raf = requestAnimationFrame(tick);
  };
  btn.addEventListener('click', async () => {
    if (on) { stop(); return; }
    try { stream = await getMic(); const c = audio(); await c.resume().catch(() => {}); src = c.createMediaStreamSource(stream); an = c.createAnalyser(); an.fftSize = 8192; an.smoothingTimeConstant = 0; src.connect(an); buf = new Float32Array(an.fftSize); on = true; btn.textContent = '■ parar de ouvir'; document.documentElement.dataset.mic = 'on'; tick(); }
    catch (e) { const [t, why] = micMessage(e); toast(`${t} ${why}`.slice(0, 120)); stop(); }
  });
  return { el: h('section', { class: 'card pad tbs-card' }, h('div', { class: 'tbs-bar' }, h('b', {}, 'meu ouvido')), btn, out, h('p', { class: 'muted tbs-nota-dica' }, 'mostra a nota que você toca, na hora. pra o app dizer “acertou/errou”, a música precisa ter as notas escritas (tablatura em texto).')), cleanup: stop };
}

/** Painel de estudo: { el, cleanup }. Mostra o que existir (partitura, vídeo) + o ouvido. */
export function estudo(rec) {
  const D = rec.data; const parts = []; const hasPdf = !!D.pdfName;
  const vid = D.yt ? video(D.yt) : null; const pdf = hasPdf ? partitura(rec) : null; const ear = ouvido();
  [vid, pdf, ear].forEach((x) => x && parts.push(x));
  const onResize = () => pdf && pdf.relayout();
  window.addEventListener('resize', onResize);
  return { el: h('div', { class: 'tbs-wrap' }, ...parts.map((p) => p.el)), cleanup: () => { window.removeEventListener('resize', onResize); parts.forEach((p) => p.cleanup()); } };
}
