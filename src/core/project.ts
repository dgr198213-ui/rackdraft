import { PX_PER_MM, SCHEMA_VERSION } from './model';
import { defaultFamilyParams, validateFamilyParams } from './system-parameters';

type Item = Record<string, any>;
const TYPES = new Set(['rack', 'dock', 'guard', 'aisle', 'annotation']);
const LAYERS = new Set(['estructura', 'cotas', 'circulacion', 'seguridad', 'anotaciones']);
const SYSTEMS = new Set(['convencional', 'compacta', 'pushback', 'dinamica', 'shuttle', 'autoportante', 'cantilever', 'media', 'ligera', 'movil']);
const CATEGORIES = new Set(['todos', 'paletizacion', 'automatizado', 'picking', 'archivo']);
const UNITS = new Set(['europalet', 'industrial', 'caja_euro', 'carga_larga', 'archivo']);
const EQUIPMENT = new Set(['contrapesada', 'retractil', 'trilateral', 'transelevador', 'manual']);
const LAYOUTS = new Set(['doble', 'simple']);
const ENGINERING_LAYERS = ['steel', 'dims', 'loads', 'equip', 'safety', 'grid'] as const;
const DRAWING_SCALES = [20, 50, 100, 200, 500, 1000, 2000];
// Escala horizontal y vertical del lienzo antiguo (mm por unidad).
const OLD_MM_PER_PX = { x: 9, y: 1100 / 86 };

export const DEFAULT_NAME = 'Proyecto sin nombre';

export interface Meta { room: { lengthMm: number; widthMm: number } | null; client: string; revision: string; tolerance: string; sheetTitle: string; author: string; scale: number | null; systemDescription: string; }
export interface ProjectEngineering {
  systemId: string;
  category: string;
  view: string;
  params: { L: number; H: number | null; P: number; N: number; M: number; Q: number | null; unit: string; equip: string; layout: string };
  layers: Record<(typeof ENGINERING_LAYERS)[number], boolean>;
}
export const emptyMeta = (): Meta => ({ room: null, client: '', revision: '', tolerance: '', sheetTitle: '', author: '', scale: null, systemDescription: '' });
function readMeta(data: any): Meta {
  const text = (v: unknown) => (typeof v === 'string' ? cleanText(v) : '');
  const description = (v: unknown) => typeof v === 'string' ? cleanDescription(v) : '';
  const size = (v: unknown) => typeof v === 'number' && v >= 1000 && v <= 1_000_000;
  const room = data?.room && size(data.room.lengthMm) && size(data.room.widthMm) ? { lengthMm: data.room.lengthMm, widthMm: data.room.widthMm } : null;
  if (data?.scale != null && !DRAWING_SCALES.includes(data.scale)) throw new Error('La escala del cajetín no es válida.');
  return { room, client: text(data?.client), revision: text(data?.revision), tolerance: text(data?.tolerance), sheetTitle: text(data?.sheetTitle), author: text(data?.author), scale: data?.scale ?? null, systemDescription: description(data?.systemDescription) };
}

function readEngineering(value: any): ProjectEngineering | null {
  if (value == null) return null;
  const p = value?.params;
  const isArchive = value?.systemId === 'movil';
  const numeric = (v: unknown, min: number, max: number, integer = false) =>
    typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max && (!integer || Number.isInteger(v));
  const loadOk = p?.Q === null || numeric(p?.Q, 0, 100_000);
  const layersOk = ENGINERING_LAYERS.every(key => typeof value?.layers?.[key] === 'boolean');
  const ok = SYSTEMS.has(value?.systemId) && CATEGORIES.has(value?.category) && value?.view === 'triple'
    && numeric(p?.L, 900, 15_000) && (isArchive ? p?.H === null || numeric(p?.H, 1_000, 35_000) : numeric(p?.H, 1_000, 35_000)) && numeric(p?.P, 400, 10_000)
    && numeric(p?.N, 1, 20, true) && numeric(p?.M, 1, 100, true) && loadOk
    && UNITS.has(p?.unit) && (isArchive ? p?.unit === 'archivo' : p?.unit !== 'archivo')
    && EQUIPMENT.has(p?.equip) && LAYOUTS.has(p?.layout) && layersOk;
  if (!ok) throw new Error('El escenario de ingeniería guardado no tiene parámetros o tipos válidos.');
  return {
    systemId: value.systemId,
    category: value.category,
    view: value.view,
    params: { L: p.L, H: p.H, P: p.P, N: p.N, M: p.M, Q: p.Q, unit: p.unit, equip: p.equip, layout: p.layout },
    layers: Object.fromEntries(ENGINERING_LAYERS.map(key => [key, value.layers[key]])) as ProjectEngineering['layers'],
  };
}

// Los archivos importados acaban en SVG y HTML: se neutraliza cualquier marcado.
export const cleanText = (v: string) => v.replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”').slice(0, 200);
export const cleanDescription = (v: string) => v.replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”').slice(0, 1200);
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

export function serialize(components: Item[], name = DEFAULT_NAME, meta: Meta = emptyMeta(), engineering?: ProjectEngineering): string {
  return JSON.stringify({
    schemaVersion: SCHEMA_VERSION,
    name,
    ...meta,
    ...(engineering ? { engineering } : {}),
    components: components.map(({ x, y, ...c }) => ({ ...c, xMm: x / PX_PER_MM, yMm: y / PX_PER_MM })),
  });
}

// Acepta el formato actual y el antiguo (array en unidades de pantalla).
export function parseProject(text: string): { components: Item[]; migrated: boolean; name: string; meta: Meta; engineering: ProjectEngineering | null } {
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
      if (!SYSTEMS.has(out.systemType)) throw new Error('La familia del sistema guardado no es válida.');
      if (!validateFamilyParams(out.systemType, out.familyParams)) throw new Error('Los parámetros específicos del sistema no son válidos.');
      out.familyParams = { ...defaultFamilyParams(out.systemType), ...(out.familyParams ?? {}) };
      out.lengthMm = Number(out.lengthMm) || Math.round(Number(c.w) * OLD_MM_PER_PX.x);
      out.depthMm = Number(out.depthMm) || Math.round(Number(c.h) * OLD_MM_PER_PX.y);
      if (out.loadPerLevelKg === undefined || out.loadPerLevelKg === '') out.loadPerLevelKg = null;
    }
    out.rotated = out.rotated === true;
    return out;
  });
  return { components, migrated, name, meta: readMeta(data), engineering: readEngineering(migrated ? null : data?.engineering) };
}
