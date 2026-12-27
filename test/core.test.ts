import { describe, expect, test } from 'vitest';
import { rowDepthMm, rowLengthMm, type Row } from '../src/core/model';
import { rowQuantities, totalQuantities } from '../src/core/bom';
import { emptyMeta, parseProject, serialize } from '../src/core/project';
import { levelLoadKg, unitsAcross } from '../src/core/rules';
import { estimateEngineeringLoad } from '../src/core/engineering-estimates';
import { buildTechnicalSummary } from '../src/core/technical-report';
import { defaultFamilyParams, systemFamilyFields, validateFamilyParams } from '../src/core/system-parameters';

const row = (over: Partial<Row> = {}): Row => ({ code: 'R-01', systemType: 'convencional', bays: 4, bayClearMm: 2700, depthMm: 1100, levels: 4, backToBack: false, ...over });

describe('geometría', () => {
  test('fila de 4 módulos y doble fila', () => {
    expect(rowLengthMm(row())).toBe(11250);
    expect(rowDepthMm(row({ backToBack: true }))).toBe(2450);
  });
});

describe('BOM preliminar', () => {
  test('módulo suelto conserva los recuentos geométricos y deja anclajes pendientes', () => {
    expect(rowQuantities(row({ bays: 1 }))).toMatchObject({ uprights: 4, basePlates: 4, anchors: null, beams: 8 });
  });
  test('fila de 4 módulos y 4 niveles; no presupone anclajes universales', () => {
    expect(rowQuantities(row())).toEqual({ frames: 5, uprights: 10, basePlates: 10, anchors: null, beams: 32, connectors: 64, pins: 64 });
  });
  test('la doble fila duplica las cantidades geométricas; otra tipología no usa este despiece', () => {
    expect(totalQuantities([row({ backToBack: true }), row({ systemType: 'cantilever' })]).beams).toBe(64);
    expect(totalQuantities([row()]).anchors).toBeNull();
  });
});

describe('escenario geométrico y carga solicitada', () => {
  test('la fórmula de unidades transversales es geométrica, no capacidad admisible', () => {
    expect(unitsAcross(2700, 800, 75)).toBe(3);
    expect(unitsAcross(2699, 800, 75)).toBe(2);
    expect(unitsAcross(800, 800, 75)).toBeNull();
    expect(levelLoadKg(3, 1, 1000)).toBe(3000);
  });
});

describe('estimaciones preliminares por nivel', () => {
  const base = {
    systemId: 'convencional', lengthMm: 2700, depthMm: 1250, levels: 4, modules: 2,
    layout: 'doble' as const, unitWidthMm: 800, unitDepthMm: 1200, loadPerUnitKg: 1000, clearanceMm: 75,
  };
  test('calcula demanda de mercancía por nivel y total desde geometría declarada', () => {
    const result = estimateEngineeringLoad(base);
    expect(result.unitsPerLevel).toBe(12);
    expect(result.estimatedPositions).toBe(48);
    expect(result.requestedGoodsKgPerLevel).toBe(12000);
    expect(result.requestedGoodsTotalKg).toBe(48000);
    expect(result.admissibleCapacityKg).toBeNull();
  });
  test('móvil usa bandejas por hipótesis de módulo, ignora duplicación de caras y no trata Q ausente como cero', () => {
    const result = estimateEngineeringLoad({ ...base, systemId: 'movil', lengthMm: 1219, depthMm: 400, levels: 6, modules: 2, layout: 'doble', loadPerUnitKg: null });
    expect(result.unitsPerLevel).toBe(2);
    expect(result.estimatedPositions).toBe(12);
    expect(result.requestedGoodsKgPerLevel).toBeNull();
    expect(result.requestedGoodsTotalKg).toBeNull();
    expect(result.methodNote).toMatch(/una bandeja por módulo/);
    expect(result.admissibleCapacityKg).toBeNull();
  });
  test('conserva SP-1 solo como referencia documental y no le atribuye kg/nivel', () => {
    const exact = estimateEngineeringLoad({ ...base, systemId: 'media', lengthMm: 900, depthMm: 450, levels: 4, modules: 2, loadPerUnitKg: null });
    const near = estimateEngineeringLoad({ ...base, systemId: 'media', lengthMm: 901, depthMm: 450 });
    expect(exact.referenceCandidate).toMatchObject({ model: 'SP-1', valueKg: 300, basisLabel: 'alcance kg/nivel o kg/bandeja pendiente' });
    expect(exact.referenceCandidate?.sourcePath).toBe('Manuales_Tecnicos_Sistemas/Manual Técnico SP1- SP2.doc');
    expect(exact.referenceCandidate?.conditions).toMatch(/coincidencia candidata exacta/i);
    expect(near.referenceCandidate).toBeNull();
    expect(exact.admissibleCapacityKg).toBeNull();
  });
  test('emite referencia SP-2 exacta y no intercambia tablas entre familias', () => {
    const exact = estimateEngineeringLoad({ ...base, systemId: 'ligera', lengthMm: 1800, depthMm: 600 });
    const wrongFamily = estimateEngineeringLoad({ ...base, systemId: 'compacta', lengthMm: 1800, depthMm: 600 });
    expect(exact.referenceCandidate).toMatchObject({ model: 'SP-2', valueKg: 550, basisLabel: 'kg/nivel según título de tabla' });
    expect(wrongFamily.referenceCandidate).toBeNull();
  });
  test('no fuerza posiciones ni carga positiva cuando la unidad no cabe', () => {
    const result = estimateEngineeringLoad({ ...base, depthMm: 1100 });
    expect(result.unitsPerLevel).toBeNull();
    expect(result.requestedGoodsKgPerLevel).toBeNull();
    expect(result.pendingReason).toMatch(/no cabe/i);
    expect(result.admissibleCapacityKg).toBeNull();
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
  test('conserva los datos editables del cajetín al serializar y abrir', () => {
    const meta = { ...emptyMeta(), client: 'Cliente demo', sheetTitle: 'Implantación norte', author: 'Técnica', scale: 200, systemDescription: 'Sistema ‹compacto› con aporte técnico editable.' };
    expect(parseProject(serialize(parseProject(old).components, 'Nave', meta)).meta).toEqual(meta);
  });
  test('limita y neutraliza la descripción técnica al abrir una copia', () => {
    const saved = JSON.parse(serialize(parseProject(old).components));
    saved.systemDescription = `<script>${'x'.repeat(1300)}`;
    const description = parseProject(JSON.stringify(saved)).meta.systemDescription;
    expect(description).toHaveLength(1200);
    expect(description).not.toContain('<');
  });
  test('rechaza una escala de cajetín no normalizada', () => {
    const saved = JSON.parse(serialize(parseProject(old).components));
    saved.scale = 75;
    expect(() => parseProject(JSON.stringify(saved))).toThrow(/escala del cajetín/);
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

describe('memoria técnica preliminar', () => {
  test('mantiene las cargas declaradas separadas de capacidad admisible y masa estructural', () => {
    const summary = buildTechnicalSummary('Nave norte', [
      { type: 'rack', code: 'R-01', systemType: 'convencional', loadPerLevelKg: 1000 },
      { type: 'aisle', code: 'PA-01' },
      { type: 'rack', code: 'R-02', systemType: 'cantilever', loadPerLevelKg: null },
    ], 52);
    expect(summary.rackCount).toBe(2);
    expect(summary.familyCounts).toEqual({ convencional: 1, cantilever: 1 });
    expect(summary.declaredLoads).toEqual([{ code: 'R-01', kgPerLevel: 1000 }]);
    expect(summary.admissibleLoadKg).toBeNull();
    expect(summary.structureMassKg).toBeNull();
    expect(summary.pending.length).toBeGreaterThan(0);
  });
});


describe('persistencia del escenario preliminar', () => {
  const item = { id: 'rack-a', type: 'rack', layer: 'estructura', code: 'R-01', label: 'Rack', levels: 3, x: 0, y: 0, w: 50, h: 50, bays: 2, lengthMm: 2700, depthMm: 1100, loadPerLevelKg: null };
  const engineering = { systemId: 'convencional', category: 'todos', view: 'triple', params: { L: 2700, H: 7500, P: 1100, N: 4, M: 4, Q: null, unit: 'europalet', equip: 'retractil', layout: 'doble' }, layers: { steel: true, dims: true, loads: true, equip: true, safety: true, grid: true } };
  test('conserva escenario y carga mercancía sin tratarla como dato estructural', () => {
    const saved = serialize([item], 'Nave', undefined, engineering);
    const out = parseProject(saved);
    expect(out.engineering?.params).toEqual(engineering.params);
    expect(out.components[0].loadPerLevelKg).toBeNull();
  });
  test('conserva la estantería móvil archivística con carga y altura todavía pendientes', () => {
    const archive = { ...engineering, systemId: 'movil', params: { L: 1219, H: null, P: 400, N: 6, M: 2, Q: null, unit: 'archivo', equip: 'manual', layout: 'doble' } };
    const out = parseProject(serialize([item], 'Archivo', undefined, archive));
    expect(out.engineering?.systemId).toBe('movil');
    expect(out.engineering?.params).toEqual(archive.params);
  });
  test('rechaza una carga de escenario con tipo incorrecto', () => {
    const saved = JSON.parse(serialize([item], 'Nave', undefined, engineering));
    saved.engineering.params.Q = '1000';
    expect(() => parseProject(JSON.stringify(saved))).toThrow(/escenario de ingeniería/);
  });
});

describe('familias dibujables y configuración específica', () => {
  test('ofrece definición editable para cada una de las diez familias', () => {
    expect(Object.keys(systemFamilyFields)).toHaveLength(10);
    for (const family of Object.keys(systemFamilyFields)) {
      expect(defaultFamilyParams(family)).toBeDefined();
      expect(validateFamilyParams(family, defaultFamilyParams(family))).toBe(true);
    }
    expect(systemFamilyFields.shuttle.map(field => field.key)).toContain('canales');
    expect(systemFamilyFields.movil.map(field => field.key)).toContain('chasis');
  });
  test('conserva familia, módulos y parámetros específicos al guardar y abrir', () => {
    const item = { id: 'rack-shuttle', type: 'rack', layer: 'estructura', code: 'R-03', label: 'Canal shuttle', levels: 5, x: 40, y: 60, w: 200, h: 80, bays: 4, systemType: 'shuttle', familyParams: { canales: 3, posicionesCanal: 12 }, lengthMm: 2700, depthMm: 1100, heightMm: 9000 };
    const out = parseProject(serialize([item])).components[0];
    expect(out).toMatchObject({ systemType: 'shuttle', bays: 4, levels: 5, heightMm: 9000, familyParams: { canales: 3, posicionesCanal: 12 } });
  });
  test('altura móvil pendiente se mantiene nula y no se sustituye con la altura esquemática', () => {
    const item = { id: 'rack-movil', type: 'rack', layer: 'estructura', code: 'R-04', label: 'Archivo móvil', levels: 6, x: 40, y: 60, w: 200, h: 80, bays: 2, systemType: 'movil', familyParams: { chasis: 2, caras: 2 }, lengthMm: 1219, depthMm: 400, heightMm: null };
    expect(parseProject(serialize([item])).components[0].heightMm).toBeNull();
  });
  test('rechaza parámetros fuera del catálogo de familia', () => {
    const item = { id: 'rack-bad', type: 'rack', layer: 'estructura', code: 'R-05', label: 'Inválido', levels: 3, x: 40, y: 60, w: 200, h: 80, bays: 2, systemType: 'shuttle', familyParams: { canales: 999 }, lengthMm: 2700, depthMm: 1100, heightMm: 6000 };
    expect(() => parseProject(serialize([item]))).toThrow(/parámetros específicos/);
  });
});
