// Leitor de arquivo Guitar Pro 3, 4 e 5 (.gp3 .gp4 .gp5): faixas com cordas/casas, notas em segundos e andamento.
// Puro (bytes → objetos). Devolve o mesmo formato do leitor de MIDI ({ bpm, tracks:[{ name, notes:[{ t, d, m, v, ch, str, fret }] }] })
// e as notas já trazem a corda e a casa exatas que o arquivo manda. Nada sai do aparelho. Testado em tests/gp.test.mjs.
const Q = 960; // ticks por semínima
const TUPLET = { 3: [3, 2], 5: [5, 4], 6: [6, 4], 7: [7, 4], 9: [9, 8], 10: [10, 8], 11: [11, 8], 12: [12, 8], 13: [13, 8] };

export function parseGP(input) {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input);
  let p = 0;
  const u8 = () => b[p++]; const i8 = () => (b[p++] << 24) >> 24; const bool = () => b[p++] !== 0;
  const i16 = () => { const v = ((b[p] | (b[p + 1] << 8)) << 16) >> 16; p += 2; return v; };
  const i32 = () => { const v = b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24); p += 4; return v; };
  const skip = (n) => { p += n; };
  const str = (n) => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(b[p + i]); p += n; return s; };
  const bstr = (count) => { const size = u8(); return str(count).slice(0, size); };
  const ibstr = () => { const c = i32(); return bstr(c - 1); };
  const istr = () => str(i32());

  if (b.length < 40) throw new Error('arquivo muito pequeno');
  if (b[0] === 0x50 && b[1] === 0x4b) throw new Error('esse é Guitar Pro 6/7/8 (.gp ou .gpx). Salve/baixe como .gp5 ou use o MIDI.');
  const ver = bstr(30); const mv = /(\d+)\.(\d+)/.exec(ver);
  if (!/GUITAR PRO/i.test(ver) || !mv) throw new Error('não parece um arquivo do Guitar Pro');
  const major = Number(mv[1]); const minor = Number(mv[2]);
  if (major < 3 || major > 5) throw new Error(`essa versão do Guitar Pro (${ver}) não é suportada: use .gp3, .gp4, .gp5 ou o MIDI`);
  if (/CLIPBOARD/i.test(ver)) throw new Error('arquivo de área de transferência do Guitar Pro não é suportado');
  const v500 = major === 5 && minor === 0; const gt500 = major === 5 && minor > 0;

  /* cabeçalho da música */
  const title = ibstr(); ibstr(); const artist = ibstr(); for (let i = 0; i < 6; i++) ibstr(); { const n = i32(); for (let i = 0; i < n; i++) ibstr(); }
  if (major <= 4) bool(); // triplet feel
  if (major >= 4) { i32(); for (let i = 0; i < 5; i++) { i32(); istr(); } } // letras
  let tempo = 120;
  if (major === 5) {
    if (gt500) { i32(); i32(); skip(11); } // RSE master: volume, reservado, equalizador (11 bytes)
    for (let i = 0; i < 7; i++) i32(); i16(); for (let i = 0; i < 10; i++) ibstr(); // configuração de página
    ibstr(); tempo = i32(); if (gt500) bool(); i8(); i32(); // nome do andamento, andamento, esconder, tom, oitava
  } else if (major === 4) { tempo = i32(); i32(); i8(); } else { tempo = i32(); i32(); }
  const channels = []; for (let i = 0; i < 64; i++) { const instrument = i32(); skip(6); skip(2); channels.push(instrument); }
  if (major === 5) skip(19 * 2 + 4); // direções + reverb mestre
  const nMeasures = i32(); const nTracks = i32();
  if (nMeasures < 1 || nMeasures > 5000 || nTracks < 1 || nTracks > 64) throw new Error('arquivo do Guitar Pro com dados estranhos');

  /* compassos */
  const heads = []; let prev = null;
  for (let n = 1; n <= nMeasures; n++) {
    if (major === 5 && prev) skip(1);
    const flags = u8(); const h = { num: prev ? prev.num : 4, den: prev ? prev.den : 4 };
    if (flags & 0x01) h.num = i8(); if (flags & 0x02) h.den = i8();
    if (flags & 0x08) i8();
    if (major === 5) { if (flags & 0x20) { ibstr(); skip(4); } if (flags & 0x40) { i8(); i8(); } if (flags & 0x10) u8(); if (flags & 0x03) skip(4); if (!(flags & 0x10)) skip(1); u8(); }
    else { if (flags & 0x10) u8(); if (flags & 0x20) { ibstr(); skip(4); } if (flags & 0x40) { i8(); i8(); } }
    h.len = Math.round(h.num * (Q * 4 / h.den)); heads.push(h); prev = h;
  }

  /* faixas */
  const tracks = [];
  for (let t = 0; t < nTracks; t++) {
    if (major === 5 && (t === 0 || v500)) skip(1);
    const flags = u8(); const name = bstr(40); const ns = i32(); const tun = []; for (let i = 0; i < 7; i++) { const v = i32(); if (i < ns) tun.push(v); }
    i32(); const ci = i32() - 1; i32(); i32(); const capo = i32(); skip(4);
    if (major === 5) { i16(); u8(); u8(); u8(); i32(); i32(); i32(); skip(12); i32(); i32(); i32(); if (v500) { i16(); skip(1); } else i32(); if (gt500) { skip(4); ibstr(); ibstr(); } }
    tracks.push({ name: name.trim() || `faixa ${t + 1}`, ns, tun, capo, perc: !!(flags & 0x01) || ci === 9, notes: [], last: new Array(ns).fill(0) });
  }
  if (major === 5) skip(v500 ? 2 : 1);

  /* conteúdo */
  const tempos = [{ tick: 0, bpm: tempo }]; const raw = [];
  const bend = () => { i8(); i32(); const n = i32(); for (let i = 0; i < n; i++) { i32(); i32(); skip(1); } };
  const chord = () => {
    if (!bool()) { ibstr(); if (i32()) for (let i = 0; i < 6; i++) i32(); return; }
    if (major === 3) { skip(1 + 3); for (let i = 0; i < 4; i++) i32(); i32(); skip(1); bstr(22); i32(); i32(); i32(); i32(); for (let i = 0; i < 6; i++) i32(); i32(); for (let i = 0; i < 6; i++) i32(); skip(7); skip(1); }
    else { skip(1 + 3 + 3); i32(); i32(); skip(1); bstr(22); skip(3); i32(); for (let i = 0; i < 7; i++) i32(); skip(1 + 15 + 7 + 1 + 7 + 1); }
  };
  const mix = (at) => {
    i8(); if (major === 5) { i32(); i32(); i32(); if (v500) { i16(); skip(1); skip(1); } else i32(); }
    const vals = [i8(), i8(), i8(), i8(), i8(), i8()]; if (major === 5) ibstr(); const tp = i32();
    vals.forEach((v) => { if (v >= 0) i8(); }); if (tp >= 0) { i8(); if (gt500) bool(); tempos.push({ tick: at, bpm: tp }); }
    if (major >= 4) i8(); if (major === 5) { i8(); if (gt500) { ibstr(); ibstr(); } }
  };
  const beatEffects = () => {
    if (major === 3) { const f1 = u8(); if (f1 & 0x20) { u8(); i32(); } if (f1 & 0x40) skip(2); return; }
    const f1 = i8(); const f2 = i8(); if (f1 & 0x20) i8(); if (f2 & 0x04) bend(); if (f1 & 0x40) skip(2); if (f2 & 0x02) i8();
  };
  const noteEffects = () => {
    if (major === 3) { const f = u8(); if (f & 0x01) bend(); if (f & 0x10) skip(4); return; }
    const f1 = i8(); const f2 = i8(); if (f1 & 0x01) bend(); if (f1 & 0x10) skip(major === 5 ? 5 : 4); if (f2 & 0x04) i8(); if (f2 & 0x08) i8();
    if (f2 & 0x10) { const ht = i8(); if (major === 5) { if (ht === 2) skip(3); else if (ht === 3) skip(1); } }
    if (f2 & 0x20) skip(2);
  };
  const note = (tr, si, tickAt, dur) => {
    const f = u8(); let type = 1; let fret = 0;
    if (f & 0x20) type = u8();
    if (major <= 4 && (f & 0x01)) skip(2);
    if (f & 0x10) i8();
    if (f & 0x20) fret = i8();
    if (f & 0x80) skip(2);
    if (major === 5) { if (f & 0x01) skip(8); u8(); }
    if (f & 0x08) noteEffects();
    if (type === 2) return; // ligadura: continua a nota anterior, não toca de novo
    if (type === 3) { tr.last[si] = fret; return; } // nota abafada (x)
    if (fret < 0 || fret > 99) fret = 0; tr.last[si] = fret;
    if (!tr.perc) raw.push({ tr, si, fret, tick: tickAt, dur, m: tr.tun[si] + fret + tr.capo });
  };
  const beat = (tr, start) => {
    const f = u8(); let status = 1; if (f & 0x40) status = u8();
    let value = 1 << (i8() + 2); let ticks = (Q * 4) / value; if (f & 0x01) ticks *= 1.5;
    if (f & 0x20) { const tp = TUPLET[i32()]; if (tp) ticks = (ticks * tp[1]) / tp[0]; }
    if (f & 0x02) chord(); if (f & 0x04) ibstr(); if (f & 0x08) beatEffects(); if (f & 0x10) mix(start);
    const sf = u8(); for (let s = 0; s < tr.ns; s++) if (sf & (1 << (7 - (s + 1)))) note(tr, s, start, ticks);
    if (major === 5) { const f2 = i16(); if (f2 & 0x0800) u8(); }
    return status === 0 ? 0 : ticks;
  };
  let start = 0;
  for (const h of heads) {
    for (const tr of tracks) {
      for (let v = 0; v < (major === 5 ? 2 : 1); v++) { const nb = i32(); if (nb < 0 || nb > 256) throw new Error('arquivo do Guitar Pro com dados estranhos (compasso)'); let at = start; for (let k = 0; k < nb; k++) at += beat(tr, at); }
      if (major === 5) u8();
    }
    start += h.len;
  }

  /* ticks → segundos */
  tempos.sort((a, c) => a.tick - c.tick); const segs = []; let sec = 0;
  tempos.forEach((tp, i) => { if (i) sec += ((tp.tick - tempos[i - 1].tick) / Q) * (60 / tempos[i - 1].bpm); segs.push({ tick: tp.tick, sec, bpm: tp.bpm }); });
  const toSec = (tick) => { let s = segs[0]; for (const x of segs) { if (x.tick <= tick) s = x; else break; } return s.sec + ((tick - s.tick) / Q) * (60 / s.bpm); };
  const out = tracks.map((tr) => ({ name: tr.name, ns: tr.ns, tuning: tr.tun.slice(), perc: tr.perc, programs: {}, notes: [] }));
  for (const r of raw) { const t = toSec(r.tick); out[tracks.indexOf(r.tr)].notes.push({ t, d: Math.max(0.03, toSec(r.tick + r.dur) - t), m: r.m, v: 90, ch: 0, str: r.si + 1, fret: r.fret }); }
  out.forEach((t) => t.notes.sort((a, c) => a.t - c.t || a.m - c.m));
  return { format: 'gp', title, artist, bpm: tempo, tracks: out, dur: Math.max(0, ...out.map((t) => (t.notes.length ? t.notes[t.notes.length - 1].t : 0))) };
}
