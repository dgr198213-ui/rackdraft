import { PX_PER_MM, SCHEMA_VERSION } from './model';

type Item = Record<string, any>;
const TYPES = new Set(['rack', 'dock', 'guard', 'aisle', 'annotation']);
const LAYERS = new Set(['estructura', 'cotas', 'circulacion', 'seguridad', 'anotaciones']);
// Escala horizontal y vertical del lienzo antiguo (mm por unidad).
const OLD_MM_PER_PX = { x: 9, y: 1100 / 86 };

export const DEFAULT_NAME = 'Proyecto sin nombre';

export interface Meta { room: { lengthMm: number; widthMm: number } | null; client: string; revision: string; tolerance: string; }
export const emptyMeta = (): Meta => ({ room: null, client: '', revision: '', tolerance: '' });
function readMeta(data: any): Meta {
  const text = (v: unknown) => (typeof v === 'string' ? cleanText(v) : '');
  const size = (v: unknown) => typeof v === 'number' && v >= 1000 && v <= 1_000_000;
  const room = data?.room && size(data.room.lengthMm) && size(data.room.widthMm) ? { lengthMm: data.room.lengthMm, widthMm: data.room.widthMm } : null;
  return { room, client: text(data?.client), revision: text(data?.revision), tolerance: text(data?.tolerance) };
}

// Los archivos importados acaban en SVG y HTML: se neutraliza cualquier marcado.
export const cleanText = (v: string) => v.replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”').slice(0, 200);
function clean(c: Item): Item {
  const out: Item = {};
  for (const [key, value] of Object.entries(c)) out[key] = typeof value === 'string' ? cleanText(value) : value;
  if (out.color !== undefined && !/^#[0-9a-fA-F]{6}$/.test(String(out.color))) out.color = '#f2a65a';
  return out;
}

function check(c: Item) {
  const ok = c && typeof c.id === 'string' && /^[\w-]{1,80}$/.test(c.id)
    && TYPES.has(c.type) && LAYERS.has(c.layer)
    && typeof c.code === 'string' && typeof c.label === 'string'
    && Number.isInteger(Number(c.levels)) && Number(c.levels) >= 1 && Number(c.levels) <= 20
    && Number(c.w) > 0 && Number(c.h) > 0;
  if (!ok) throw new Error('El proyecto guardado no tiene un formato válido.');
}

export function serialize(components: Item[], name = DEFAULT_NAME, meta: Meta = emptyMeta()): string {
  return JSON.stringify({
    schemaVersion: SCHEMA_VERSION,
    name,
    ...meta,
    components: components.map(({ x, y, ...c }) => ({ ...c, xMm: x / PX_PER_MM, yMm: y / PX_PER_MM })),
  });
}

// Acepta el formato actual y el antiguo (array en unidades de pantalla).
export function parseProject(text: string): { components: Item[]; migrated: boolean; name: string; meta: Meta } {
  const data = JSON.parse(text);
  const migrated = Array.isArray(data);
  if (!migrated && data?.schemaVersion !== SCHEMA_VERSION) throw new Error('Versión de proyecto no reconocida.');
  const list: Item[] = migrated ? data : data.components;
  if (!Array.isArray(list)) throw new Error('El proyecto guardado no tiene un formato válido.');
  const name = typeof data?.name === 'string' && data.name.trim() ? cleanText(data.name.trim()) : DEFAULT_NAME;
  const components = list.map(raw => {
    check(raw);
    const c = clean(raw);
    const xMm = migrated ? Number(c.x) * OLD_MM_PER_PX.x : Number(c.xMm);
    const yMm = migrated ? Number(c.y) * OLD_MM_PER_PX.y : Number(c.yMm);
    if (!Number.isFinite(xMm) || !Number.isFinite(yMm)) throw new Error('Posición no válida en el proyecto.');
    const { xMm: _x, yMm: _y, ...rest } = c;
    const out: Item = { ...rest, x: xMm * PX_PER_MM, y: yMm * PX_PER_MM, levels: Number(c.levels) };
    if (out.type === 'rack') {
      out.bays = Number.isInteger(out.bays) && out.bays > 0 && out.bays <= 100 ? out.bays : 1;
      out.backToBack = out.backToBack === true;
      for (const key of ['firstLevelMm', 'levelPitchMm']) if (!(Number(out[key]) > 0)) delete out[key];
      out.systemType = typeof out.systemType === 'string' ? out.systemType : 'convencional';
      out.lengthMm = Number(out.lengthMm) || Math.round(Number(c.w) * OLD_MM_PER_PX.x);
      out.depthMm = Number(out.depthMm) || Math.round(Number(c.h) * OLD_MM_PER_PX.y);
    }
    out.rotated = out.rotated === true;
    return out;
  });
  return { components, migrated, name, meta: readMeta(data) };
}
