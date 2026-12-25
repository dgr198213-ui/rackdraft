import { PX_PER_MM, SCHEMA_VERSION } from './model';

type Item = Record<string, any>;
const TYPES = new Set(['rack', 'dock', 'guard', 'aisle', 'annotation']);
const LAYERS = new Set(['estructura', 'cotas', 'circulacion', 'seguridad', 'anotaciones']);
// Escala horizontal y vertical del lienzo antiguo (mm por unidad).
const OLD_MM_PER_PX = { x: 9, y: 1100 / 86 };

function check(c: Item) {
  const ok = c && typeof c.id === 'string' && /^[\w-]{1,80}$/.test(c.id)
    && TYPES.has(c.type) && LAYERS.has(c.layer)
    && typeof c.code === 'string' && typeof c.label === 'string'
    && Number.isInteger(Number(c.levels)) && Number(c.levels) >= 1 && Number(c.levels) <= 20
    && Number(c.w) > 0 && Number(c.h) > 0;
  if (!ok) throw new Error('El proyecto guardado no tiene un formato válido.');
}

export function serialize(components: Item[]): string {
  return JSON.stringify({
    schemaVersion: SCHEMA_VERSION,
    components: components.map(({ x, y, ...c }) => ({ ...c, xMm: x / PX_PER_MM, yMm: y / PX_PER_MM })),
  });
}

// Acepta el formato actual y el antiguo (array en unidades de pantalla).
export function parseProject(text: string): { components: Item[]; migrated: boolean } {
  const data = JSON.parse(text);
  const migrated = Array.isArray(data);
  if (!migrated && data?.schemaVersion !== SCHEMA_VERSION) throw new Error('Versión de proyecto no reconocida.');
  const list: Item[] = migrated ? data : data.components;
  if (!Array.isArray(list)) throw new Error('El proyecto guardado no tiene un formato válido.');
  const components = list.map(c => {
    check(c);
    const xMm = migrated ? Number(c.x) * OLD_MM_PER_PX.x : Number(c.xMm);
    const yMm = migrated ? Number(c.y) * OLD_MM_PER_PX.y : Number(c.yMm);
    if (!Number.isFinite(xMm) || !Number.isFinite(yMm)) throw new Error('Posición no válida en el proyecto.');
    const { xMm: _x, yMm: _y, ...rest } = c;
    const out: Item = { ...rest, x: xMm * PX_PER_MM, y: yMm * PX_PER_MM, levels: Number(c.levels) };
    if (out.type === 'rack') {
      out.bays = Number.isInteger(out.bays) && out.bays > 0 && out.bays <= 100 ? out.bays : 1;
      out.backToBack = out.backToBack === true;
      out.systemType = typeof out.systemType === 'string' ? out.systemType : 'convencional';
      out.lengthMm = Number(out.lengthMm) || Math.round(Number(c.w) * OLD_MM_PER_PX.x);
      out.depthMm = Number(out.depthMm) || Math.round(Number(c.h) * OLD_MM_PER_PX.y);
    }
    return out;
  });
  return { components, migrated };
}
