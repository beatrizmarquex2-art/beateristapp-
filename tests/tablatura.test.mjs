import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTab, stepSec, groups, matchNote, groupHit, pct, EXEMPLOS, CATS } from '../js/tablatura.js';
import { pluck } from '../js/strings.js';
import { detectPitch, freqOf } from '../js/pitch.js';

test('violão: lê frets, notas MIDI, acordes e barras', () => {
  const p = parseTab('e|-0---3-|-5-|\nB|-1---3-|---|\nG|-0-2-0-|---|\nD|-------|---|\nA|-------|---|\nE|-3---3-|---|', { cat: 'violao' });
  assert.equal(p.kind, 'str'); assert.equal(p.nLines, 6);
  const a = p.events.filter((e) => e.slot === 0 + 1); // coluna 1 (depois do "-")
  assert.deepEqual(a.map((e) => e.midi).sort((x, y) => x - y), [43, 55, 60, 64]); // E:3, G:0, B:1, e:0
});

test('mi grave solto = E2 (40); 12ª casa = E3 (52); dois dígitos', () => {
  const p = parseTab('e|------|\nB|------|\nG|------|\nD|------|\nA|------|\nE|0--12-|');
  assert.deepEqual(p.events.map((e) => [e.fret, e.midi]), [[0, 40], [12, 52]]);
});

test('baixo de 4 linhas usa a afinação do baixo', () => {
  const p = parseTab('G|-----|\nD|-----|\nA|-----|\nE|-0-3-|', { cat: 'baixo' });
  assert.deepEqual(p.events.map((e) => e.midi), [28, 31]);
});

test('rótulo D na linha de baixo = drop D (6ª em ré)', () => {
  const p = parseTab('e|0-|\nB|--|\nG|--|\nD|--|\nA|--|\nD|0-|');
  assert.equal(p.events.find((e) => e.line === 5).midi, 38);
});

test('bateria: vozes, acentos e barras não ocupam tempo', () => {
  const p = parseTab(EXEMPLOS.bateria.text, { cat: 'bateria' });
  assert.equal(p.kind, 'drum'); assert.equal(p.slots, 32); assert.equal(p.perBeat, 4);
  assert.deepEqual([...new Set(p.events.map((e) => e.voice))].sort(), ['bd', 'hh', 'sn']);
  assert.equal(p.events.filter((e) => e.voice === 'bd' && e.slot === 0).length, 1);
  assert.equal(p.bars.length >= 2, true);
});

test('seções [Intro] [Solo] viram marcadores', () => {
  const p = parseTab(EXEMPLOS.completa.text, { cat: 'completa' });
  assert.deepEqual(p.sections.map((s) => s.label), ['Intro', 'Solo']); assert.ok(p.sections[1].slot > 0);
});

test('tempo e agrupamento', () => {
  assert.ok(Math.abs(stepSec(120, 4) - 0.125) < 1e-9); assert.ok(Math.abs(stepSec(120, 4, 0.5) - 0.25) < 1e-9);
  const g = groups(parseTab('e|0-0-|\nB|1---|\nG|----|\nD|----|\nA|----|\nE|----|'));
  assert.equal(g.length, 2); assert.equal(g[0].ev.length, 2);
});

test('exemplos de todas as categorias são lidos', () => {
  for (const [id] of CATS) { const p = parseTab(EXEMPLOS[id].text, { cat: id }); assert.ok(p.events.length >= 4, id); assert.ok(p.slots > 0, id); }
});

test('conferir nota: certa, outra oitava, errada', () => {
  assert.equal(matchNote(freqOf(45), 45), 'ok');
  assert.equal(matchNote(freqOf(45) * 1.01, 45), 'ok');       // 17 cents
  assert.equal(matchNote(freqOf(57), 45), 'oitava');
  assert.equal(matchNote(freqOf(47), 45), 'erro');
  assert.equal(groupHit({ ev: [{ midi: 45 }, { midi: 52 }] }, [freqOf(52)]), true);
  assert.equal(pct(3, 4), 75); assert.equal(pct(0, 0), 0);
});

test('o detector do app acerta as notas que a própria tablatura toca (corda real sintetizada)', () => {
  const sr = 44100; const p = parseTab('e|0-5-|\nB|----|\nG|----|\nD|----|\nA|----|\nE|----|');
  for (const e of p.events) { const f = freqOf(e.midi); const r = detectPitch(pluck(f, sr).slice(4000, 8096), sr, { min: 60, max: 700 }); assert.equal(matchNote(r.freq, e.midi), 'ok'); }
});

test('autoSections: divide a cada N compassos, é idempotente e mantém as notas', async () => {
  const T = await import('../js/tablatura.js');
  const tab = 'e|0-1-|2-3-|4-5-|6-7-|8-9-|\nB|----|----|----|----|----|\nG|----|----|----|----|----|\nD|----|----|----|----|----|\nA|----|----|----|----|----|\nE|----|----|----|----|----|';
  const a = T.autoSections(tab, 2); const p = T.parseTab(a);
  assert.equal(p.sections.length, 3);
  assert.equal(T.autoSections(a, 2), a);
  assert.deepEqual(p.events.map((e) => e.fret), T.parseTab(tab).events.map((e) => e.fret));
});
