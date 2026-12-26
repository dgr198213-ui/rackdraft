import { describe, expect, test } from 'vitest';
import { rowDepthMm, rowLengthMm, type Row } from '../src/core/model';
import { rowQuantities, totalQuantities } from '../src/core/bom';
import { parseProject, serialize } from '../src/core/project';
import { levelLoadKg, unitsAcross } from '../src/core/rules';

const row = (over: Partial<Row> = {}): Row => ({ code: 'R-01', systemType: 'convencional', bays: 4, bayClearMm: 2700, depthMm: 1100, levels: 4, backToBack: false, ...over });

describe('geometría', () => {
  test('fila de 4 módulos y doble fila', () => {
    expect(rowLengthMm(row())).toBe(11250);
    expect(rowDepthMm(row({ backToBack: true }))).toBe(2450);
  });
});

describe('BOM', () => {
  test('módulo suelto', () => {
    expect(rowQuantities(row({ bays: 1 }))).toMatchObject({ uprights: 4, basePlates: 4, anchors: 8, beams: 8 });
  });
  test('fila de 4 módulos y 4 niveles', () => {
    expect(rowQuantities(row())).toEqual({ frames: 5, uprights: 10, basePlates: 10, anchors: 20, beams: 32, connectors: 64, pins: 64 });
  });
  test('la doble fila duplica y otras tipologías no suman', () => {
    expect(totalQuantities([row({ backToBack: true }), row({ systemType: 'cantilever' })]).beams).toBe(64);
  });
});

describe('capacidad y carga', () => {
  test('2700 mm admite 3 europalets y 2699 solo 2', () => {
    expect(unitsAcross(2700, 800, 75)).toBe(3);
    expect(unitsAcross(2699, 800, 75)).toBe(2);
    expect(levelLoadKg(3, 1, 1000)).toBe(3000);
  });
});

describe('proyecto', () => {
  const old = JSON.stringify([{ id: 'rack-a', type: 'rack', layer: 'estructura', code: 'R-01', label: 'x', levels: 3, x: 220, y: 86, w: 300, h: 86, lengthMm: 2700, depthMm: 1100 }]);
  test('migra el formato antiguo a mm', () => {
    const { components, migrated } = parseProject(old);
    expect(migrated).toBe(true);
    expect(components[0]).toMatchObject({ x: 99, y: 55, bays: 1, backToBack: false });
  });
  test('guardar y cargar no cambia nada', () => {
    const first = parseProject(old).components;
    const again = parseProject(serialize(first));
    expect(again.migrated).toBe(false);
    expect(again.components).toEqual(first);
  });
  test('rechaza datos corruptos', () => {
    expect(() => parseProject('{"schemaVersion":2,"components":[{}]}')).toThrow();
  });
});

describe('archivo de proyecto', () => {
  const item = { id: 'rack-a', type: 'rack', layer: 'estructura', code: '<img src=x>', label: 'a"b', color: 'url(x)', levels: 3, xMm: 0, yMm: 0, w: 1, h: 1, bays: 2, lengthMm: 2700, depthMm: 1100 };
  test('conserva el nombre y neutraliza marcado', () => {
    const out = parseProject(JSON.stringify({ schemaVersion: 2, name: 'Nave <1>', components: [item] }));
    expect(out.name).toBe('Nave ‹1›');
    expect(out.components[0]).toMatchObject({ code: '‹img src=x›', label: 'a”b', color: '#f2a65a' });
    expect(parseProject(serialize(out.components, out.name)).name).toBe('Nave ‹1›');
  });
});
