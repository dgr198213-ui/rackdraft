// Reglas puras de capacidad y carga, sin DOM. Unidades: mm y kg.

// Unidades que caben a lo ancho dejando holgura entre ellas y contra los puntales.
export function unitsAcross(clearSpanMm, unitWidthMm, clearanceMm) {
  return Math.max(1, Math.floor((clearSpanMm - clearanceMm) / (unitWidthMm + clearanceMm)));
}

// Q es el peso de UNA unidad de carga; el nivel soporta todas las que aloja.
export function levelLoadKg(across, deepUnits, unitLoadKg) {
  return across * deepUnits * unitLoadKg;
}
