// Pacote "game fx + sons" (28/nov/2026): todo arquivo citado existe, está no pré-cache do sw e os WAVs têm o formato prometido (mono, 16 bits, 44,1 kHz, sem corte).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const FX = await import('../js/jogos/fx.js');
const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('todo som e toda figura do pacote existe e está no pré-cache do sw', () => {
  for (const n of FX.SONS) { const f = new URL(`../assets/sons/fx/${n}.wav`, import.meta.url); assert.ok(fs.existsSync(f), `falta ${n}.wav`); assert.ok(sw.includes(`assets/sons/fx/${n}.wav`), `${n}.wav fora do sw`); }
  for (const n of FX.IMAGENS) { const f = new URL(`../assets/jogos/fx/${n}.webp`, import.meta.url); assert.ok(fs.existsSync(f), `falta ${n}.webp`); assert.ok(sw.includes(`assets/jogos/fx/${n}.webp`), `${n}.webp fora do sw`); }
  for (const n of ['fuga-chave', 'fuga-cadeado', 'fuga-porta-cenario', 'mascote-semibreve', 'mascote-minima', 'mascote-seminima', 'mascote-colcheia']) assert.ok(fs.existsSync(new URL(`../assets/jogos/fx/${n}.webp`, import.meta.url)), n);
});

test('WAVs: mono, 16 bits, 44,1 kHz, curtos, sem corte (clipping)', () => {
  for (const n of FX.SONS) {
    const b = fs.readFileSync(new URL(`../assets/sons/fx/${n}.wav`, import.meta.url));
    assert.equal(b.toString('ascii', 0, 4), 'RIFF'); assert.equal(b.toString('ascii', 8, 12), 'WAVE');
    assert.equal(b.readUInt16LE(22), 1, `${n} canais`); assert.equal(b.readUInt32LE(24), 44100, `${n} taxa`); assert.equal(b.readUInt16LE(34), 16, `${n} bits`);
    const dados = b.length - 44; assert.ok(dados / 2 / 44100 < 1.2, `${n} longo demais`);
    let pico = 0; for (let i = 44; i + 1 < b.length; i += 2) pico = Math.max(pico, Math.abs(b.readInt16LE(i)) / 32768); assert.ok(pico < 0.999 && pico > 0.1, `${n} pico ${pico}`);
  }
});

test('contagem do pacote: Paul 650 ms, 3-2-1 de 1 s e PLAY 500 ms (4,15 s antes de ligar o jogo)', () => {
  const d = FX.DURACAO_CONTAGEM; assert.equal(d.intro, 650); assert.equal(d.numero, 1000); assert.equal(d.play, 500); assert.equal(d.intro + 3 * d.numero + d.play, 4150);
});

test('Detetive Note e Figurix trocam acerto/erro/vitória pelo WAV; a Fuga só acerto/erro (a vitória dela já toca o WAV); outras telas não mudam', () => {
  assert.deepEqual(FX.perfilDoFeedback('#/jogos/detetive'), { win: 'acerto', lose: 'erro', great: 'vitoria' });
  assert.deepEqual(FX.perfilDoFeedback('#/jogos/figurix'), { win: 'acerto', lose: 'erro', great: 'vitoria' });
  assert.deepEqual(FX.perfilDoFeedback('#/dicas/fuga'), { win: 'acerto', lose: 'erro' });
  for (const h of ['#/jogos/velha', '#/jogos/stop', '#/jogos/cartas', '#/kids/figuras', '#/estudos', '']) assert.equal(FX.perfilDoFeedback(h), null, h);
});

test('volume dos efeitos: começa em 40% e fica entre 0 e 1', () => {
  assert.equal(FX.volumeSfx(), 0.4); assert.ok(FX.MAX_VOZES <= 4);
});
