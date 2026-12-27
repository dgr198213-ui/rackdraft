// Lámina A3 apaisada (420 × 297 mm) con cajetín, leyenda y escala normalizada.
import { bounds, toSvg, type Layer, type Prim } from './drawing';

export const SCALES = [20, 50, 100, 200, 500, 1000, 2000];
const AREA = { x: 14, y: 14, w: 392, h: 218 };
const TEXT_PAPER_MM = 2.5;
export interface SheetMeta { project: string; client: string; revision: string; tolerance: string; title: string; author?: string; date: string; warning: string; scale?: number | null; }

export function chooseScale(prims: Prim[], preferred?: number | null): number | null {
  const fits = (scale: number) => { const b = bounds(prims, 4 * scale); return b.w / scale <= AREA.w && b.h / scale <= AREA.h; };
  if (preferred != null) return SCALES.includes(preferred) && fits(preferred) ? preferred : null;
  return SCALES.find(fits) ?? null;
}

const COLORS: Record<Layer, string> = { NAVE: '#555', ESTRUCTURA: '#111', CELOSIA: '#777', COTAS: '#0b5fa5', CIRCULACION: '#0a7d77', SEGURIDAD: '#a86b00', ANOTACIONES: '#222' };
const xml = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const txt = (x: number, y: number, v: string, size = 3, extra = '') => `<text x="${x}" y="${y}" font-family="Arial, sans-serif" font-size="${size}" fill="#111" ${extra}>${xml(v)}</text>`;
const short = (v: string, n: number) => (v.length > n ? `${v.slice(0, n - 1)}…` : v);

export function sheetSvg(prims: Prim[], meta: SheetMeta): string {
  const scale = chooseScale(prims, meta.scale);
  if (!scale) throw new Error(meta.scale ? `El dibujo no cabe en la lámina A3 a escala 1:${meta.scale}; selecciona otra escala o el ajuste automático.` : 'El dibujo no cabe en A3 ni a escala 1:2000.');
  const b = bounds(prims, 4 * scale);
  const dx = AREA.x + (AREA.w - b.w / scale) / 2 - b.x / scale;
  const dy = AREA.y + (AREA.h - b.h / scale) / 2 - b.y / scale;
  const legend = (['ESTRUCTURA', 'CELOSIA', 'COTAS', 'CIRCULACION', 'SEGURIDAD', 'NAVE'] as Layer[]).map((layer, i) => {
    const x = 16 + (i % 3) * 55, y = 254 + Math.floor(i / 3) * 10;
    const names: Record<string, string> = { ESTRUCTURA: 'Estructura', CELOSIA: 'Celosía (esquema)', COTAS: 'Cotas en mm', CIRCULACION: 'Circulación', SEGURIDAD: 'Seguridad', NAVE: 'Nave / suelo' };
    return `<line x1="${x}" y1="${y}" x2="${x + 10}" y2="${y}" stroke="${COLORS[layer]}" stroke-width="0.8"/>${txt(x + 13, y + 1, names[layer])}`;
  }).join('');
  const block = `<g fill="none" stroke="#111" stroke-width="0.35"><rect x="220" y="236" width="190" height="51"/><path d="M220 249 H410 M220 261 H410 M220 274 H360 M360 261 V287 M300 261 V287"/></g>`
    + txt(223, 245, short(meta.project, 55), 5) + txt(223, 253, 'Plano') + txt(223, 259, short(meta.title, 70), 4)
    + txt(363, 253, 'Cliente') + txt(363, 259, short(meta.client || '—', 26))
    + txt(223, 265, 'Escala') + txt(223, 272, `1:${scale} (A3)`, 4) + txt(303, 265, 'Fecha') + txt(303, 272, meta.date, 4)
    + txt(223, 278, 'Revisión') + txt(223, 284, short(meta.revision || '—', 30)) + txt(303, 278, 'Tolerancias') + txt(303, 284, short(meta.tolerance || 'Sin definir', 30))
    + txt(363, 265, 'Dibujado por') + txt(363, 272, short(meta.author || '—', 26), 3)
    + txt(363, 278, `Escala 1:${scale}`, 3);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 297">`
    + '<rect x="0" y="0" width="420" height="297" fill="#fff"/><rect x="10" y="10" width="400" height="277" fill="none" stroke="#111" stroke-width="0.7"/>'
    + `<g transform="translate(${dx} ${dy}) scale(${1 / scale})">${toSvg(prims, TEXT_PAPER_MM * scale, COLORS)}</g>`
    + txt(16, 244, 'Leyenda', 4) + legend + txt(16, 282, meta.warning, 3.2, 'font-weight="bold"') + block + '</svg>';
}

export interface OfferDrawingViews {
  plan: Prim[];
  elevation: Prim[];
  profile: Prim[];
  referenceCode?: string;
}

interface Viewport { name: string; x: number; y: number; w: number; h: number; prims: Prim[]; }

function scaleForViewport(prims: Prim[], width: number, height: number, preferred?: number | null): number | null {
  const fits = (scale: number) => {
    const b = bounds(prims, 4 * scale);
    return b.w / scale <= width && b.h / scale <= height;
  };
  if (preferred != null) return SCALES.includes(preferred) && fits(preferred) ? preferred : null;
  return SCALES.find(fits) ?? null;
}

/** Lámina de oferta A3: implantación general más vistas ortogonales del rack de referencia. */
export function offerSheetSvg(views: OfferDrawingViews, meta: SheetMeta): string {
  const ref = views.referenceCode ? ` · ${views.referenceCode}` : '';
  const panes: Viewport[] = [
    { name: 'PLANTA · IMPLANTACIÓN', x: 14, y: 14, w: 392, h: 104, prims: views.plan },
    { name: `ALZADO${ref}`, x: 14, y: 122, w: 285, h: 106, prims: views.elevation },
    { name: `PERFIL${ref}`, x: 303, y: 122, w: 103, h: 106, prims: views.profile },
  ];
  const scales: number[] = [];
  const drawings = panes.map(pane => {
    const inner = { x: pane.x + 3, y: pane.y + 10, w: pane.w - 6, h: pane.h - 13 };
    const scale = scaleForViewport(pane.prims, inner.w, inner.h, meta.scale);
    if (!scale) {
      throw new Error(meta.scale
        ? `La vista ${pane.name} no cabe en la lámina A3 a escala 1:${meta.scale}; selecciona otra escala o el ajuste automático.`
        : `La vista ${pane.name} no cabe en la lámina A3 a escala 1:2000.`);
    }
    scales.push(scale);
    const b = bounds(pane.prims, 4 * scale);
    const dx = inner.x + (inner.w - b.w / scale) / 2 - b.x / scale;
    const dy = inner.y + (inner.h - b.h / scale) / 2 - b.y / scale;
    return `<rect x="${pane.x}" y="${pane.y}" width="${pane.w}" height="${pane.h}" fill="none" stroke="#64747a" stroke-width="0.35"/>`
      + txt(pane.x + 3, pane.y + 6, pane.name, 3.2, 'font-weight="bold"')
      + txt(pane.x + pane.w - 3, pane.y + 6, `1:${scale}`, 2.8, 'text-anchor="end"')
      + `<g transform="translate(${dx} ${dy}) scale(${1 / scale})">${toSvg(pane.prims, TEXT_PAPER_MM * scale, COLORS)}</g>`;
  }).join('');

  const legend = (['ESTRUCTURA', 'CELOSIA', 'COTAS', 'CIRCULACION', 'SEGURIDAD', 'NAVE'] as Layer[]).map((layer, i) => {
    const x = 16 + (i % 3) * 55, y = 254 + Math.floor(i / 3) * 10;
    const names: Record<string, string> = { ESTRUCTURA: 'Estructura', CELOSIA: 'Celosía (esquema)', COTAS: 'Cotas en mm', CIRCULACION: 'Circulación', SEGURIDAD: 'Seguridad', NAVE: 'Nave / suelo' };
    return `<line x1="${x}" y1="${y}" x2="${x + 10}" y2="${y}" stroke="${COLORS[layer]}" stroke-width="0.8"/>${txt(x + 13, y + 1, names[layer])}`;
  }).join('');
  const scaleLabel = `P 1:${scales[0]} · A 1:${scales[1]} · F 1:${scales[2]}`;
  const block = `<g fill="none" stroke="#111" stroke-width="0.35"><rect x="220" y="236" width="190" height="51"/><path d="M220 249 H410 M220 261 H410 M220 274 H360 M360 261 V287 M300 261 V287"/></g>`
    + txt(223, 245, short(meta.project, 55), 5) + txt(223, 253, 'Oferta técnica · preliminar') + txt(223, 259, short(meta.title, 70), 4)
    + txt(363, 253, 'Cliente') + txt(363, 259, short(meta.client || '—', 26))
    + txt(223, 265, 'Escalas · P/A/F') + txt(223, 272, scaleLabel, 3) + txt(303, 265, 'Fecha') + txt(303, 272, meta.date, 4)
    + txt(223, 278, 'Revisión') + txt(223, 284, short(meta.revision || '—', 30)) + txt(303, 278, 'Tolerancias') + txt(303, 284, short(meta.tolerance || 'Sin definir', 30))
    + txt(363, 265, 'Dibujado por') + txt(363, 272, short(meta.author || '—', 26), 3);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 297">`
    + '<rect x="0" y="0" width="420" height="297" fill="#fff"/><rect x="10" y="10" width="400" height="277" fill="none" stroke="#111" stroke-width="0.7"/>'
    + drawings + txt(16, 244, 'Leyenda', 4) + legend + txt(16, 282, meta.warning, 3.2, 'font-weight="bold"') + block + '</svg>';
}
