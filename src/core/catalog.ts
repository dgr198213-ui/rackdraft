// Catálogo local: sus especificaciones se aceptan solo con referencia de fabricante trazable.
import type { Row } from './model';
import { rowQuantities } from './bom';

export interface FrameParts { horizontals: number; diagonals: number; spacers: number; bracingBolts: number; plateBolts: number; }
export interface Catalog {
  name: string;
  manufacturer: string;
  systemType: string;
  model: string;
  sourceDocument: string;
  sourceEdition: string;
  sourcePage: string;
  uprightSpec: string;
  beamSpec: string;
  framesByHeightMm: Record<string, FrameParts>;
}

const KEYS: (keyof FrameParts)[] = ['horizontals', 'diagonals', 'spacers', 'bracingBolts', 'plateBolts'];
const safeText = (v: unknown) => typeof v === 'string' && v.trim().length > 0 && v.length <= 160 && !/[<>&"]/.test(v);

export function parseCatalog(text: string): Catalog {
  const data = JSON.parse(text);
  const table = data?.framesByHeightMm;
  const provenance = ['manufacturer', 'systemType', 'model', 'sourceDocument', 'sourceEdition', 'sourcePage']
    .every(key => safeText(data?.[key]));
  const ok = provenance && safeText(data?.name) && safeText(data?.uprightSpec) && safeText(data?.beamSpec)
    && table && typeof table === 'object' && Object.keys(table).length > 0
    && Object.entries(table).every(([h, p]) => /^\d{3,5}$/.test(h)
      && KEYS.every(k => Number.isInteger((p as any)?.[k]) && (p as any)[k] >= 0));
  if (!ok) throw new Error('Faltan especificaciones o trazabilidad: fabricante, familia/modelo, documento, edición y página/tabla son obligatorios.');
  return data as Catalog;
}

// Piezas de celosía para filas convencionales. Una altura ausente no se interpola.
export function bracingTotals(rows: (Row & { heightMm: number })[], catalog: Catalog) {
  const total: FrameParts = { horizontals: 0, diagonals: 0, spacers: 0, bracingBolts: 0, plateBolts: 0 };
  const missing: { code: string; heightMm: number }[] = [];
  for (const row of rows.filter(r => r.systemType === 'convencional')) {
    const parts = catalog.framesByHeightMm[String(row.heightMm)];
    if (!parts) { missing.push({ code: row.code, heightMm: row.heightMm }); continue; }
    const { frames } = rowQuantities(row);
    for (const key of KEYS) total[key] += parts[key] * frames;
  }
  return { total, missing };
}
