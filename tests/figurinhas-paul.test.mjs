// Figurinhas do Paul: 6 exclusivas na seção Beaterista (arquivo separado, o catálogo original de 125 não muda) e a roleta passa a poder sorteá-las.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import * as L from '../js/figurinhas/album-logic.js';
const root = new URL('../', import.meta.url);
const base = JSON.parse(fs.readFileSync(new URL('assets/figurinhas/catalogo.json', root), 'utf8'));
const paul = JSON.parse(fs.readFileSync(new URL('assets/figurinhas/catalogo-paul.json', root), 'utf8'));
const bea = JSON.parse(fs.readFileSync(new URL('assets/figurinhas/catalogo-bea.json', root), 'utf8'));
const mais = JSON.parse(fs.readFileSync(new URL('assets/figurinhas/catalogo-mais.json', root), 'utf8'));
const todas = [...base, ...paul, ...bea, ...mais];

test('figurinhas do Paul: exclusivas, seção Beaterista, foto e hash batendo, códigos sem colisão', () => {
  assert.equal(base.length, 125); assert.equal(paul.length, 25); assert.equal(bea.length, 8); assert.equal(mais.length, 80); assert.equal(todas.length, L.TOTAL_FIGURINHAS);
  assert.equal(new Set(todas.map((c) => c.codigo)).size, 238);
  for (const c of [...paul, ...bea]) {
    assert.equal(c.raridade, 'Exclusiva'); assert.equal(c.secao, 'Beaterista'); assert.equal(c.artista_banda, c.codigo.startsWith('P') ? 'Robôterista Paul' : 'Beaterista');
    const buf = fs.readFileSync(new URL(c.foto, root)); assert.equal(crypto.createHash('sha256').update(buf).digest('hex'), c.sha256, `${c.codigo}: hash da foto`);
    assert.ok(fs.existsSync(new URL(`assets/figurinhas/mini/${c.codigo}.webp`, root)), `${c.codigo}: miniatura`);
    assert.ok(c.foco.length === 4 && c.foco.every((n) => n >= 0 && n <= 1));
  }
  assert.equal(todas.filter((c) => c.secao === 'Beaterista').length, 43);
});
test('a roleta (e o prêmio de jogo) sorteia as do Paul junto com as da Bea, e os pacotes antigos não mudam', () => {
  const vistas = new Set(); for (let i = 0; i < 4000; i++) for (const c of L.drawPack(todas, `roleta:teste:${i}`)) if (c.startsWith('P')) vistas.add(c);
  assert.ok(vistas.size >= 4, `deveria sortear várias do Paul, saíram ${vistas.size}`);
  for (let i = 0; i < 200; i++) { const a = L.drawPack(todas, `roleta:x:${i}`, 5, 'seed'), b = L.drawPack(todas, `roleta:x:${i}`, 5, 'seed'); assert.deepEqual(a, b); }
  const s = L.stats({ pasted: {} }, todas, 'Beaterista'); assert.equal(s.total, 43);
});
test('figurinhas novas: raridade e seção certas, foto original intacta e miniatura', () => {
  for (const c of mais) {
    if (c.colecao === 'Beatles') { assert.equal(c.secao, 'Beatlemania', c.codigo); assert.equal(c.raridade, 'Comum', c.codigo); }
    else { assert.ok(['Artistas', 'Bandas'].includes(c.secao), c.codigo); assert.ok(c.raridade === 'Comum' || (c.raridade === 'Rara' && c.secao === 'Artistas'), c.codigo); }
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(new URL(c.foto, root))).digest('hex'), c.sha256, c.codigo);
    assert.ok(fs.existsSync(new URL(`assets/figurinhas/mini/${c.codigo}.webp`, root)), c.codigo);
  }
});
test('Beatlemania: a banda primeiro, depois um capítulo de uma página só de cada um (John, Paul, George, Ringo)', async () => {
  const { pagesOf } = await import('../js/figurinhas/livro.js');
  const paginas = pagesOf(todas, 'Beatlemania').pages.filter((p) => p.tipo === 'pagina');
  const caps = paginas.filter((p) => p.capitulo);
  assert.deepEqual(caps.map((p) => p.capitulo), ['John', 'Paul', 'George', 'Ringo']);
  for (const p of caps) { assert.equal(p.cards.length, 4); for (const c of p.cards) assert.ok(c.artista_banda.startsWith(p.capitulo), c.codigo); }
  assert.deepEqual(paginas.slice(-4), caps);
});
test('Artistas abre com a página "Lendas da guitarra"', async () => {
  const { pagesOf } = await import('../js/figurinhas/livro.js');
  const [p] = pagesOf(todas, 'Artistas').pages.filter((x) => x.tipo === 'pagina');
  assert.equal(p.capitulo, 'Lendas da guitarra');
  assert.deepEqual(p.cards.map((c) => c.artista_banda), ['Eddie Van Halen', 'Eric Clapton', 'Jimi Hendrix', 'Jimmy Page']);
});
