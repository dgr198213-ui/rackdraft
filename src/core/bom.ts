import type { Row } from './model';

export const ANCHORS_PER_PLATE = 2; // manual técnico, apartado 7.1

export interface Quantities {
  frames: number; uprights: number; basePlates: number; anchors: number;
  beams: number; connectors: number; pins: number;
}

// Solo estantería convencional. Los módulos contiguos comparten bastidor.
export function rowQuantities(r: Row): Quantities {
  const lines = r.backToBack ? 2 : 1;
  const frames = (r.bays + 1) * lines;
  const beams = 2 * r.bays * r.levels * lines;
  return {
    frames, uprights: 2 * frames, basePlates: 2 * frames,
    anchors: 2 * frames * ANCHORS_PER_PLATE,
    beams, connectors: 2 * beams, pins: 2 * beams,
  };
}

export function totalQuantities(rows: Row[]): Quantities {
  const total: Quantities = { frames: 0, uprights: 0, basePlates: 0, anchors: 0, beams: 0, connectors: 0, pins: 0 };
  for (const row of rows.filter(r => r.systemType === 'convencional')) {
    const q = rowQuantities(row);
    for (const key of Object.keys(total) as (keyof Quantities)[]) total[key] += q[key];
  }
  return total;
}
