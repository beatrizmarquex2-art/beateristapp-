// Tablatura em texto → notas com tempo. Lê o formato ASCII de sempre (e|--0--3--|), de violão, guitarra, baixo e bateria (HH|x-x-|).
// Funções puras, sem tela; testadas em tests/tablatura.test.mjs. O tempo é por "traço": cada coluna do texto vale 1/perBeat de batida.

export const CATS = [['bateria', 'ritmos / solos (bateria)'], ['violao', 'violão'], ['guitarra', 'guitarra'], ['baixo', 'baixo'], ['completa', 'completas']];
export const catLabel = (id) => (CATS.find((c) => c[0] === id) || [])[1] || id;
/** Afinação padrão, da linha de cima (corda mais aguda) para a de baixo. */
export const TUNING = { violao: [64, 59, 55, 50, 45, 40], guitarra: [64, 59, 55, 50, 45, 40], baixo: [43, 38, 33, 28], completa: [64, 59, 55, 50, 45, 40] };
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const DRUM = { HH: 'hh', H: 'hh', CH: 'hh', HAT: 'hh', OH: 'ho', SD: 'sn', S: 'sn', SN: 'sn', CX: 'sn', BD: 'bd', B: 'bd', K: 'bd', KD: 'bd', BUM: 'bd', T1: 'tt', T: 'tt', HT: 'tt', T2: 'mt', MT: 'mt', T3: 'ft', FT: 'ft', LT: 'ft', SU: 'ft', CC: 'cr', C: 'cr', CR: 'cr', CY: 'cr', RD: 'rd', R: 'rd', RC: 'rd', HF: 'hf', PD: 'hf' };
const TABLINE = /^\s*[A-Za-z#♯♭0-9]{0,3}\s*[|:]?[-\dxXoO*hHpPbBrRsS/\\~^()<>=+.\s|vV_]*$/;

function split(line) { // { label, body } a partir do primeiro "|" (ou do primeiro traço)
  const bar = line.indexOf('|'); const dash = line.indexOf('-');
  const c0 = bar >= 0 && (dash < 0 || bar < dash) ? bar : -1;
  if (c0 >= 0) return { label: line.slice(0, c0).trim(), body: line.slice(c0 + 1) };
  const m = /^\s*([A-Za-z#♯♭0-9]{0,3})\s*(.*)$/.exec(line); return { label: m[1], body: m[2] };
}
const isTab = (l) => { const d = (l.match(/-/g) || []).length; return TABLINE.test(l) && ((l.includes('|') && d >= 1 && /^\s*[A-Za-z#♯♭0-9]{0,3}\s*\|/.test(l)) || d >= 4); };
const drumVoice = (label) => DRUM[label.toUpperCase().replace(/[^A-Z0-9]/g, '')] || null;
function openMidi(label, def) { // corda solta pelo nome na linha (e B G D A E, D# etc.), na oitava mais perto da padrão
  const m = /^([A-Ga-g])([#♯b♭]?)/.exec(label); if (!m) return def;
  let pc = PC[m[1].toUpperCase()] + (/[#♯]/.test(m[2]) ? 1 : /[b♭]/.test(m[2]) ? -1 : 0); pc = ((pc % 12) + 12) % 12;
  let best = def; for (let d = -6; d <= 6; d++) if ((((def + d) % 12) + 12) % 12 === pc && Math.abs(d) < Math.abs(best - def) + (best === def ? 99 : 0)) best = def + d;
  return best;
}

/**
 * Lê o texto. Devolve { kind: 'str'|'drum', labels, nLines, slots, bars, events, sections, perBeat }.
 * events: { slot, line, fret?, midi?, voice?, accent? } (slot = coluna de tempo, contando só colunas que não são barra).
 */
export function parseTab(text, { cat = 'violao', perBeat = 0, capo = 0 } = {}) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const blocks = []; let cur = null; const pending = [];
  for (const raw of lines) {
    if (isTab(raw)) { (cur = cur || []).push(raw); continue; }
    if (cur) { blocks.push({ lines: cur, sections: pending.splice(0) }); cur = null; }
    const t = raw.trim(); const sec = /^\[([^\]]{1,40})\]$/.exec(t) || /^([A-Za-zÀ-ú0-9 ]{2,30}):$/.exec(t);
    if (sec) pending.push(sec[1].trim());
  }
  if (cur) blocks.push({ lines: cur, sections: pending.splice(0) });
  const events = []; const bars = []; const sections = []; let slot = 0; let kind = cat === 'bateria' ? 'drum' : 'str'; let labels = []; let barLens = [];
  for (const blk of blocks) {
    const rows = blk.lines.map(split); if (rows.length < 2) continue;
    if (rows.every((r) => drumVoice(r.label))) kind = 'drum';
    const w = Math.max(...rows.map((r) => r.body.length));
    const isBar = (j) => rows.filter((r) => r.body[j] === '|').length >= Math.ceil(rows.length * 0.6);
    const map = []; let s = slot; let lastBar = slot;
    for (let j = 0; j < w; j++) { if (isBar(j)) { if (s > lastBar) barLens.push(s - lastBar); lastBar = s; bars.push(s); map[j] = -1; } else map[j] = s++; }
    if (s > lastBar) barLens.push(s - lastBar);
    if (!labels.length) labels = rows.map((r) => r.label || '');
    if (blk.sections.length) sections.push({ label: blk.sections[blk.sections.length - 1], slot });
    const tun = TUNING[cat] || TUNING.violao; const def = rows.length === tun.length ? tun : (rows.length === 4 ? TUNING.baixo : TUNING.violao.slice(0, rows.length));
    rows.forEach((r, li) => {
      const v = kind === 'drum' ? drumVoice(r.label) : null; const open = kind === 'str' ? openMidi(r.label, def[li] ?? 40) : 0;
      for (let j = 0; j < r.body.length; j++) {
        if (map[j] < 0) continue; const ch = r.body[j];
        if (kind === 'drum') { if (/[xXoO*]/.test(ch)) events.push({ slot: map[j], line: li, voice: v === 'hh' && ch === 'o' ? 'ho' : v, accent: ch === 'X' || ch === 'O' }); continue; }
        if (/\d/.test(ch) && !(j > 0 && /\d/.test(r.body[j - 1]) && map[j - 1] >= 0)) { let k = j; while (/\d/.test(r.body[k + 1] || '')) k++; const fret = Number(r.body.slice(j, k + 1)); if (fret <= 30) events.push({ slot: map[j], line: li, fret, midi: open + fret + capo }); }
        else if (/[xX]/.test(ch)) events.push({ slot: map[j], line: li, fret: 'x', muted: true });
      }
    });
    slot = s;
  }
  const med = barLens.length ? [...barLens].sort((a, b) => a - b)[barLens.length >> 1] : 16;
  const auto = Math.max(1, Math.min(8, Math.round(med / 4)));
  events.sort((a, b) => a.slot - b.slot || a.line - b.line);
  return { kind, labels, nLines: labels.length, slots: slot, bars, events, sections, perBeat: perBeat || auto };
}

/** Tempo (s) de cada coluna. */
/* Divide a tablatura em seções de N compassos, inserindo marcadores [trecho 1], [trecho 2]…
 * Refaz sempre do zero (tira os [trecho N] antigos); marcadores seus ([Intro], [Solo]) ficam. */
export function autoSections(text, n = 4) {
  n = Math.max(1, Math.floor(n) || 4);
  const items = []; let run = []; let joinNext = false;
  const endRun = () => { // um bloco de linhas seguidas pode ter vários sistemas (a primeira corda se repete)
    if (!run.length) return; const rows = run.map(split); const groups = []; let g = [];
    rows.forEach((r, idx) => { if (idx > 0 && r.label === rows[0].label && g.length > 1) { groups.push(g); g = []; } g.push(r); }); groups.push(g);
    groups.forEach((rs, gi) => { const prev = items[items.length - 1]; if (gi === 0 && joinNext && prev && prev.rows && prev.rows.length === rs.length) prev.rows.forEach((r, x) => { r.body += rs[x].body; }); else items.push({ rows: rs }); });
    run = []; joinNext = false;
  };
  for (const l of String(text || '').replace(/\r/g, '').split('\n')) {
    if (/^\s*\[trecho \d+\]\s*$/i.test(l)) { endRun(); joinNext = true; continue; }
    if (isTab(l)) { run.push(l); continue; } endRun(); joinNext = false; items.push({ line: l });
  }
  endRun();
  const out = []; let k = 0;
  for (const it of items) {
    if (!it.rows) { out.push(it.line); continue; }
    const rows = it.rows; const w = Math.max(...rows.map((r) => r.body.length));
    const cols = []; for (let j = 0; j < w; j++) if (rows.filter((r) => r.body[j] === '|').length >= Math.ceil(rows.length * 0.6)) cols.push(j);
    const cuts = [0]; let c = 0; for (const j of cols) { if (j === 0) continue; c++; if (c % n === 0 && j < w - 1) cuts.push(j + 1); } cuts.push(w);
    for (let a = 0; a < cuts.length - 1; a++) {
      const x = cuts[a]; const y = cuts[a + 1]; if (y - x < 2) continue; k++; out.push(`[trecho ${k}]`);
      rows.forEach((r) => { const part = r.body.slice(x, y).padEnd(y - x, '-'); out.push(`${r.label}|${part}${part.endsWith('|') ? '' : '|'}`); });
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}
/* MIDI → tablatura em texto. Cada passo da grade ocupa 2 colunas (cabe fret de 2 dígitos sem bagunçar o tempo),
 * então o texto sai com perBeat = grade × 2. Assume 4/4. Vale pra melodia e acordes simples; bateria (canal 10) fica de fora. */
const STR = { violao: [64, 59, 55, 50, 45, 40], guitarra: [64, 59, 55, 50, 45, 40], baixo: [43, 38, 33, 28], completa: [64, 59, 55, 50, 45, 40] };
const LAB = { 6: ['e', 'B', 'G', 'D', 'A', 'E'], 4: ['G', 'D', 'A', 'E'] };
export function midiTracks(midi) {
  return midi.tracks.map((t, i) => ({ i, name: t.name || `faixa ${i + 1}`, n: t.notes.filter((x) => x.ch !== 9).length })).filter((t) => t.n > 0);
}
export function midiToTab(midi, { track = null, grid = 2, cat = 'violao', maxSlots = 6000 } = {}) {
  const tun = STR[cat] || STR.violao; const nl = tun.length; const lo = tun[nl - 1]; const hi = tun[0] + 19;
  const tr = track != null ? midi.tracks[track] : midi.tracks[(midiTracks(midi).sort((a, b) => b.n - a.n)[0] || { i: 0 }).i];
  const bpm = Math.round(midi.bpm || 120); const step = 60 / bpm / grid; const per = 4 * grid; // passos por compasso
  const bySlot = new Map();
  for (const n of tr.notes) { if (n.ch === 9) continue; const sl = Math.round(n.t / step); if (sl >= maxSlots) break; let m = n.m; while (m < lo) m += 12; while (m > hi) m -= 12; if (!bySlot.has(sl)) bySlot.set(sl, new Set()); bySlot.get(sl).add(m); }
  const cells = new Map(); let pos = 5; let last = 0;
  for (const [sl, set] of [...bySlot].sort((a, b) => a[0] - b[0])) {
    const ms = [...set].sort((a, b) => b - a).slice(0, nl); const used = new Set(); const row = [];
    for (const m of ms) {
      let best = null;
      for (let i = 0; i < nl; i++) { if (used.has(i)) continue; const f = m - tun[i]; if (f < 0 || f > 19) continue; const cost = Math.abs(f - pos) + (f > 12 ? 4 : 0) + (f === 0 ? -1 : 0); if (!best || cost < best.cost) best = { i, f, cost }; }
      if (best) { used.add(best.i); row.push(best); }
    }
    if (row.length) { cells.set(sl, row); pos = Math.round(row.reduce((a, r) => a + r.f, 0) / row.length) || pos; last = Math.max(last, sl); }
  }
  const bars = Math.max(1, Math.ceil((last + 1) / per)); const lines = (LAB[nl] || LAB[6]).map((l) => l + '|');
  for (let b = 0; b < bars; b++) {
    for (let li = 0; li < nl; li++) { let seg = ''; for (let k = 0; k < per; k++) { const c = (cells.get(b * per + k) || []).find((r) => r.i === li); const t = c ? String(c.f) : '-'; seg += t.padEnd(2, '-'); } lines[li] += seg + '|'; }
  }
  // quebra em linhas de 4 compassos (mais fácil de ler/colar), com [trecho N]
  const per4 = 4; const out = []; const len = per * 2 + 1;
  const bodies = lines.map((l) => l.slice(l.indexOf('|') + 1));
  const labels = lines.map((l) => l.slice(0, l.indexOf('|')));
  for (let b = 0; b < bars; b += per4) { out.push(`[trecho ${b / per4 + 1}]`); for (let li = 0; li < nl; li++) out.push(`${labels[li]}|${bodies[li].slice(b * len, (b + per4) * len)}`); }
  return { text: out.join('\n'), bpm, perBeat: grid * 2, notes: [...cells.values()].reduce((a, r) => a + r.length, 0), bars };
}
export const stepSec = (bpm, perBeat, speed = 1) => 60 / (Number(bpm) * speed) / perBeat;
/** Grupos por coluna (acordes), só com eventos tocáveis (sem abafados). */
export function groups(parsed) {
  const m = new Map();
  for (const e of parsed.events) { if (e.muted) continue; if (!m.has(e.slot)) m.set(e.slot, []); m.get(e.slot).push(e); }
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([slot, ev]) => ({ slot, ev }));
}
/** Compara a altura ouvida com a nota esperada: 'ok' (até 50 cents), 'oitava' (certa, mas em outra oitava) ou 'erro'. */
export function matchNote(freq, midi) {
  if (!(freq > 0)) return 'erro';
  const m = 69 + 12 * Math.log2(freq / 440); const d = m - midi;
  if (Math.abs(d) <= 0.5) return 'ok';
  const r = d / 12; if (Math.abs(r - Math.round(r)) * 12 <= 0.5) return 'oitava';
  return 'erro';
}
/** Resultado de um grupo: tocou alguma das notas esperadas? */
export const groupHit = (g, freqs) => g.ev.some((e) => freqs.some((f) => matchNote(f, e.midi) !== 'erro'));
export const pct = (hit, total) => (total ? Math.round((100 * hit) / total) : 0);

export const EXEMPLOS = {
  violao: { title: 'Exemplo: escala de lá menor (violão)', bpm: 70, text: 'e|-----------------0-1-3-|\nB|-----------1-3-----------|\nG|-----0-2-----------------|\nD|-0-2----------------------|\nA|--------------------------|\nE|--------------------------|' },
  guitarra: { title: 'Exemplo: riff em mi (guitarra)', bpm: 90, text: 'e|--------------------------|\nB|--------------------------|\nG|--------------------------|\nD|-----2---2---2-4-5-4------|\nA|-----2---2---2-4-5-4------|\nE|-0-0-0-0-0-0-0-----------|' },
  baixo: { title: 'Exemplo: linha de baixo em lá', bpm: 80, text: 'G|--------------------------|\nD|--------------------------|\nA|-0---0---0-3-5-3-0--------|\nE|--------------------------|' },
  bateria: { title: 'Exemplo: rock básico (bateria)', bpm: 90, text: 'HH|x-x-x-x-x-x-x-x-|x-x-x-x-x-x-x-x-|\nSD|----o-------o---|----o-------o---|\nBD|o-------o-------|o-------o-o-----|' },
  completa: { title: 'Exemplo: intro + solo (completa)', bpm: 80, text: '[Intro]\ne|--------------------|\nB|--------------------|\nG|--0-2-4-2-0---------|\nD|--------------------|\nA|--------------------|\nE|--------------------|\n\n[Solo]\ne|--0-3-5-3-0---------|\nB|--------------------|\nG|--------------------|\nD|--------------------|\nA|--------------------|\nE|--------------------|' },
};
