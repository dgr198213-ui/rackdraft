// Unidades que caben a lo ancho dejando holgura entre ellas y contra los puntales.
export function unitsAcross(clearSpanMm: number, unitWidthMm: number, clearanceMm: number): number | null {
  if (![clearSpanMm, unitWidthMm, clearanceMm].every(Number.isFinite) || clearSpanMm <= 0 || unitWidthMm <= 0 || clearanceMm < 0) return null;
  const count = Math.floor((clearSpanMm - clearanceMm) / (unitWidthMm + clearanceMm));
  return count > 0 ? count : null;
}

// Q es el peso de UNA unidad de carga; el nivel soporta todas las que aloja.
export function levelLoadKg(across: number, deepUnits: number, unitLoadKg: number): number {
  return across * deepUnits * unitLoadKg;
}
