// Unidades que caben a lo ancho dejando holgura entre ellas y contra los puntales.
export function unitsAcross(clearSpanMm: number, unitWidthMm: number, clearanceMm: number): number {
  return Math.max(1, Math.floor((clearSpanMm - clearanceMm) / (unitWidthMm + clearanceMm)));
}

// Q es el peso de UNA unidad de carga; el nivel soporta todas las que aloja.
export function levelLoadKg(across: number, deepUnits: number, unitLoadKg: number): number {
  return across * deepUnits * unitLoadKg;
}
