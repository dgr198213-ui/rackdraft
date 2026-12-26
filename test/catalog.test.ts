import { describe, expect, test } from 'vitest';
import { bracingTotals, parseCatalog } from '../src/core/catalog';

// Cifras ficticias: solo prueban el cálculo.
const catalog = parseCatalog(JSON.stringify({ name: 'Prueba', uprightSpec: 'P', beamSpec: 'L',
  framesByHeightMm: { '3000': { horizontals: 1, diagonals: 2, spacers: 3, bracingBolts: 4, plateBolts: 5 } } }));
const row = { code: 'R-01', systemType: 'convencional', bays: 4, bayClearMm: 2700, depthMm: 1100, levels: 4, backToBack: false, heightMm: 3000 };

describe('catálogo', () => {
  test('multiplica por el número de bastidores', () => {
    expect(bracingTotals([row], catalog).total).toEqual({ horizontals: 5, diagonals: 10, spacers: 15, bracingBolts: 20, plateBolts: 25 });
  });
  test('no interpola alturas ausentes', () => {
    expect(bracingTotals([{ ...row, heightMm: 4200 }], catalog).missing).toEqual([{ code: 'R-01', heightMm: 4200 }]);
  });
  test('rechaza marcado y tablas vacías', () => {
    expect(() => parseCatalog('{"name":"<img>","uprightSpec":"a","beamSpec":"b","framesByHeightMm":{}}')).toThrow();
  });
});
