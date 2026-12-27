import { describe, expect, test } from 'vitest';
import { bounds, defaultLevels, elevationView, levelHeights, levelsFit, outsideRoom, planView, profileView, toDxf, type DrawRow } from '../src/core/drawing';
import { chooseScale, offerSheetSvg, sheetSvg } from '../src/core/sheet';

const row: DrawRow = { code: 'R-01', systemType: 'convencional', bays: 3, bayClearMm: 2700, depthMm: 1100, levels: 3, backToBack: true, heightMm: 6000, firstLevelMm: 1500, levelPitchMm: 1600 };
const texts = (p: ReturnType<typeof elevationView>) => p.flatMap(i => (i.t === 'text' ? [i.text] : []));
const item = { type: 'rack', code: 'R-01', label: '', xMm: 1000, yMm: 1000, wMm: 1100, hMm: 8460, rotated: true, bays: 3, bayClearMm: 2700, depthMm: 1100, backToBack: false };

describe('alzado y perfil', () => {
  test('acotan niveles reales', () => {
    expect(levelHeights(row)).toEqual([1500, 3100, 4700]);
    expect(texts(elevationView(row))).toEqual(expect.arrayContaining(['1500', '1600', 'H 6000', 'L 2700', '3 mod. - 8460']));
    expect(texts(profileView(row))).toEqual(expect.arrayContaining(['D 1100', '250', 'TOTAL 2450']));
  });
  test('valida que los niveles quepan', () => {
    expect(levelsFit(row)).toBe(true);
    expect(levelsFit({ ...row, levelPitchMm: 3000 })).toBe(false);
    expect(defaultLevels(6000, 3)).toEqual({ firstLevelMm: 1500, levelPitchMm: 1500 });
  });
});

describe('planta y lámina', () => {
  test('representa la huella superior con divisiones de módulos y fila doble', () => {
    const plan = planView([{ ...item, rotated: false, xMm: 1000, yMm: 2000, wMm: 8460, hMm: 2450, backToBack: true }], null);
    const lines = plan.filter((primitive): primitive is Extract<typeof primitive, { t: 'line' }> => primitive.t === 'line');
    expect(lines).toEqual(expect.arrayContaining([
      expect.objectContaining({ x1: 1000, y1: 2000, x2: 9460, y2: 2000 }),
      expect.objectContaining({ x1: 1000, y1: 4450, x2: 1000, y2: 2000 }),
      expect.objectContaining({ x1: 1000, y1: 3100, x2: 9460, y2: 3100 }),
    ]));
    expect(lines.length).toBeGreaterThanOrEqual(10);
  });
  test('avisa de lo que queda fuera de la nave', () => {
    expect(outsideRoom([item], { lengthMm: 20000, widthMm: 9000 })).toEqual(['R-01']);
    expect(outsideRoom([item], { lengthMm: 20000, widthMm: 10000 })).toEqual([]);
  });
  test('elige una escala normalizada que cabe', () => {
    const plan = planView([item], { lengthMm: 30000, widthMm: 15000 });
    expect(chooseScale(plan)).toBe(100);
    const b = bounds(plan, 400);
    expect(b.w / 100).toBeLessThanOrEqual(392);
    const svg = sheetSvg(plan, { project: 'A<B', client: '', revision: '1', tolerance: '', title: 'Planta', date: '01/01/2027', warning: 'BORRADOR' });
    expect(svg).toContain('1:100 (A3)');
    expect(svg).toContain('A&lt;B');
  });
  test('honra la escala solicitada si cabe y no la cambia si no cabe', () => {
    const plan = planView([item], { lengthMm: 30000, widthMm: 15000 });
    expect(chooseScale(plan, 200)).toBe(200);
    expect(chooseScale(plan, 20)).toBeNull();
    expect(() => sheetSvg(plan, { project: 'Nave', client: '', revision: '', tolerance: '', title: 'Planta', date: '01/01/2027', warning: 'BORRADOR', scale: 20 })).toThrow(/no cabe/);
  });
  test('el DXF sale cerrado y en mm', () => {
    const dxf = toDxf(planView([item], null), 150);
    expect(dxf.endsWith('EOF')).toBe(true);
    expect(dxf).toContain('$INSUNITS');
  });
});

describe('lámina de oferta de tres vistas', () => {
  const meta = { project: 'Nave demo', client: 'Cliente demo', revision: 'A', tolerance: 'Sin definir', title: 'Implantación', author: 'Técnica', date: '27/12/2026', warning: 'DISEÑO PRELIMINAR — PENDIENTE DE REVISIÓN DE INGENIERÍA', scale: null };
  const views = {
    plan: planView([item], { lengthMm: 30000, widthMm: 15000 }),
    elevation: elevationView(row),
    profile: profileView(row),
    referenceCode: 'R-01',
  };

  test('incluye implantación, alzado y perfil con escalas indicadas y cajetín', () => {
    const svg = offerSheetSvg(views, meta);
    expect(svg).toContain('PLANTA · IMPLANTACIÓN');
    expect(svg).toContain('ALZADO · R-01');
    expect(svg).toContain('PERFIL · R-01');
    expect(svg).toContain('Escalas · P/A/F');
    expect(svg).toContain('Cliente demo');
    expect(svg).toContain('DISEÑO PRELIMINAR — PENDIENTE DE REVISIÓN DE INGENIERÍA');
  });

  test('no sustituye una escala manual que no cabe en todas las vistas', () => {
    expect(() => offerSheetSvg(views, { ...meta, scale: 20 })).toThrow(/no cabe.*1:20/);
  });
});
