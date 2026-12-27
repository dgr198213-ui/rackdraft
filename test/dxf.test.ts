import { expect, test } from 'vitest';
import { dxfStart, escapeDxf } from '../src/core/dxf';

test('el texto queda en ASCII y conserva las mayúsculas', () => {
  expect(escapeDxf('Ángulo · 2×3 ñ €')).toBe('Angulo - 2x3 n ?');
});
test('declara milímetros', () => {
  expect(dxfStart().join(',')).toContain('$INSUNITS,70,4');
});
