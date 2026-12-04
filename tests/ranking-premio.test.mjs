// Giro especial de sexta: o app entrega `epico:rk<sexta><quadro>` uma vez só; o id tem que ser um giro épico único.
import test from 'node:test';
import assert from 'node:assert/strict';
import { epicoUnico, packKind, motivoDoPacote, grantPack, emptyState } from '../js/figurinhas/album-logic.js';

test('id do giro de sexta é giro épico único, com motivo e sem repetir', () => {
  const id = 'epico:rk20261211mundos';
  assert.equal(epicoUnico(id), true); assert.equal(packKind(id), 'epico'); assert.match(motivoDoPacote(id), /1º do ranking/);
  let s = emptyState(); s = grantPack(s, id); const de = s.granted.length; s = grantPack(s, id);
  assert.equal(s.granted.length, de); assert.equal(s.granted.filter((x) => x === id).length, 1);
});
