import test from 'node:test';
import assert from 'node:assert/strict';
import { unitsAcross, levelLoadKg } from '../src/rules.js';

test('larguero de 2700 mm aloja 3 europalets (3×800 + 4×75)', () => {
  assert.equal(unitsAcross(2700, 800, 75), 3);
});

test('un milímetro menos ya no admite el tercer palet', () => {
  assert.equal(unitsAcross(2699, 800, 75), 2);
});

test('la carga por nivel suma todas las unidades', () => {
  assert.equal(levelLoadKg(3, 1, 1000), 3000);
});
