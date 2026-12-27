import type { Row } from './model';

export interface Quantities {
  frames: number;
  uprights: number;
  basePlates: number;
  anchors: null;
  beams: number;
  connectors: number;
  pins: number;
}

// Cantidades geométricas preliminares para filas convencionales; verificar por fabricante.
export function rowQuantities(r: Row): Quantities {
  const lines = r.backToBack ? 2 : 1;
  const frames = (r.bays + 1) * lines;
  const beams = 2 * r.bays * r.levels * lines;
  return {
    frames,
    uprights: 2 * frames,
    basePlates: 2 * frames,
    anchors: null,
    beams,
    connectors: 2 * beams,
    pins: 2 * beams,
  };
}

export function totalQuantities(rows: Row[]): Quantities {
  const total: Quantities = { frames: 0, uprights: 0, basePlates: 0, anchors: null, beams: 0, connectors: 0, pins: 0 };
  for (const row of rows.filter(r => r.systemType === 'convencional')) {
    const q = rowQuantities(row);
    for (const key of ['frames', 'uprights', 'basePlates', 'beams', 'connectors', 'pins'] as const) total[key] += q[key];
  }
  return total;
}
