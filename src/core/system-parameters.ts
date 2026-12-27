export interface FamilyField {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number | null;
  note: string;
}

const field = (key: string, label: string, unit: string, min: number, max: number, step: number, defaultValue: number | null, note: string): FamilyField =>
  ({ key, label, unit, min, max, step, defaultValue, note });

// Valores de configuración para el croquis; no son capacidades ni datos certificados.
export const systemFamilyFields: Record<string, FamilyField[]> = {
  convencional: [],
  compacta: [field('canales', 'Canales por bloque', 'uds', 1, 100, 1, 2, 'Geometría preliminar del bloque.'), field('posicionesCanal', 'Posiciones por canal', 'uds', 1, 100, 1, 6, 'Conteo geométrico; confirmar unidad de carga.')],
  pushback: [field('canales', 'Canales por bloque', 'uds', 1, 100, 1, 2, 'Geometría preliminar del bloque.'), field('posicionesFondo', 'Posiciones en profundidad', 'uds', 1, 100, 1, 4, 'Cantidad de carros/cargas esquemática.')],
  dinamica: [field('canales', 'Canales FIFO', 'uds', 1, 100, 1, 2, 'Conteo esquemático; pendiente de layout.'), field('posicionesCanal', 'Posiciones por canal', 'uds', 1, 100, 1, 8, 'Conteo geométrico; rodillos/frenos pendientes.')],
  shuttle: [field('canales', 'Canales shuttle', 'uds', 1, 100, 1, 2, 'Conteo preliminar de canales.'), field('posicionesCanal', 'Posiciones por canal', 'uds', 1, 100, 1, 8, 'Longitud útil y topes pendientes de fabricante.')],
  autoportante: [field('alturaAleroMm', 'Altura de alero', 'mm', 1000, 35000, 100, null, 'Pendiente de edificio, emplazamiento y fabricante.')],
  cantilever: [field('brazosPorNivel', 'Brazos por nivel y lado', 'uds', 1, 20, 1, 2, 'Representación esquemática; cargas pendientes.'), field('alcanceBrazoMm', 'Alcance del brazo', 'mm', 100, 10000, 50, null, 'Pendiente de longitud y carga de mercancía.')],
  media: [field('bandejasPorNivel', 'Bandejas por nivel', 'uds', 1, 100, 1, 2, 'Conteo geométrico orientativo; carga pendiente.')],
  ligera: [field('bandejasPorNivel', 'Bandejas por nivel', 'uds', 1, 100, 1, 2, 'Conteo geométrico orientativo; carga pendiente.')],
  movil: [field('chasis', 'Chasis móviles', 'uds', 1, 100, 1, 2, 'Configuración preliminar; carriles y accionamiento pendientes.'), field('caras', 'Caras de acceso', 'uds', 1, 2, 1, 2, 'Disposición esquemática; validar operación y seguridad.')],
};

export function defaultFamilyParams(systemId: string): Record<string, number | null> {
  return Object.fromEntries((systemFamilyFields[systemId] ?? []).map(item => [item.key, item.defaultValue]));
}

export function validateFamilyParams(systemId: string, params: unknown): boolean {
  if (params == null) return true;
  if (typeof params !== 'object' || Array.isArray(params)) return false;
  const allowed = systemFamilyFields[systemId];
  if (!allowed) return false;
  const values = params as Record<string, unknown>;
  return Object.entries(values).every(([key, value]) => {
    const definition = allowed.find(item => item.key === key);
    return !!definition && (value === null || (typeof value === 'number' && Number.isFinite(value) && value >= definition.min && value <= definition.max));
  });
}
