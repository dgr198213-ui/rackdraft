// Geometría de los planos en milímetros. Origen arriba a la izquierda, Y hacia abajo.
import { BACK_GAP_MM, UPRIGHT_MM, rowDepthMm, rowLengthMm, type Row } from './model';
import { escapeDxf, dxfStart } from './dxf';

export type Layer = 'NAVE' | 'ESTRUCTURA' | 'CELOSIA' | 'COTAS' | 'CIRCULACION' | 'SEGURIDAD' | 'ANOTACIONES';
export type Prim =
  | { t: 'line'; layer: Layer; x1: number; y1: number; x2: number; y2: number }
  | { t: 'text'; layer: Layer; x: number; y: number; text: string; vertical?: boolean };

export interface Room { lengthMm: number; widthMm: number; }
export interface Levels { heightMm: number; firstLevelMm: number; levelPitchMm: number; }
export type DrawRow = Row & Levels;
export interface PlanItem { type: string; code: string; label: string; xMm: number; yMm: number; wMm: number; hMm: number; rotated: boolean; bays?: number; bayClearMm?: number; depthMm?: number; backToBack?: boolean; }

const BEAM_MM = 100;
const line = (layer: Layer, x1: number, y1: number, x2: number, y2: number): Prim => ({ t: 'line', layer, x1, y1, x2, y2 });
const text = (layer: Layer, x: number, y: number, value: string, vertical = false): Prim => ({ t: 'text', layer, x, y, text: value, vertical });
const rect = (layer: Layer, x: number, y: number, w: number, h: number): Prim[] =>
  [line(layer, x, y, x + w, y), line(layer, x + w, y, x + w, y + h), line(layer, x + w, y + h, x, y + h), line(layer, x, y + h, x, y)];

// Cota horizontal (a la altura y) o vertical (en la abscisa x), con sus marcas.
const dimH = (x1: number, x2: number, y: number, value: string): Prim[] =>
  [line('COTAS', x1, y, x2, y), line('COTAS', x1, y - 80, x1, y + 80), line('COTAS', x2, y - 80, x2, y + 80), text('COTAS', (x1 + x2) / 2, y - 60, value)];
const dimV = (y1: number, y2: number, x: number, value: string): Prim[] =>
  [line('COTAS', x, y1, x, y2), line('COTAS', x - 80, y1, x + 80, y1), line('COTAS', x - 80, y2, x + 80, y2), text('COTAS', x - 60, (y1 + y2) / 2, value, true)];

export function defaultLevels(heightMm: number, levels: number) {
  const step = Math.round(heightMm / (levels + 1));
  return { firstLevelMm: step, levelPitchMm: step };
}
export const levelHeights = (r: DrawRow) => Array.from({ length: r.levels }, (_, i) => r.firstLevelMm + i * r.levelPitchMm);
export const levelsFit = (r: DrawRow) => r.firstLevelMm > 0 && (r.levels === 1 || r.levelPitchMm > 0) && r.firstLevelMm + (r.levels - 1) * r.levelPitchMm <= r.heightMm;

export function elevationView(r: DrawRow): Prim[] {
  const H = r.heightMm, L = rowLengthMm(r), out: Prim[] = [line('NAVE', -200, H, L + 200, H)];
  for (let i = 0; i <= r.bays; i++) out.push(...rect('ESTRUCTURA', i * (r.bayClearMm + UPRIGHT_MM), 0, UPRIGHT_MM, H));
  const levels = levelHeights(r);
  for (let i = 0; i < r.bays; i++) {
    const x = i * (r.bayClearMm + UPRIGHT_MM) + UPRIGHT_MM;
    for (const z of levels) out.push(...rect('ESTRUCTURA', x, H - z, r.bayClearMm, BEAM_MM)); // z = cara superior del larguero
  }
  // Cadena de cotas: primer nivel, separaciones y altura total.
  let previous = 0;
  for (const z of levels) { out.push(...dimV(H - z, H - previous, -350, String(z - previous))); previous = z; }
  out.push(...dimV(0, H, -850, `H ${H}`));
  out.push(...dimH(UPRIGHT_MM, UPRIGHT_MM + r.bayClearMm, H + 350, `L ${r.bayClearMm}`));
  out.push(...dimH(0, L, H + 800, `${r.bays} mod. - ${L}`));
  out.push(text('ANOTACIONES', L / 2, -250, `ALZADO ${r.code}`));
  return out;
}

export function profileView(r: DrawRow): Prim[] {
  const H = r.heightMm, D = r.depthMm, total = rowDepthMm(r), out: Prim[] = [line('NAVE', -200, H, total + 200, H)];
  const frames = r.backToBack ? [0, D + BACK_GAP_MM] : [0];
  for (const x of frames) {
    out.push(...rect('ESTRUCTURA', x, 0, UPRIGHT_MM, H), ...rect('ESTRUCTURA', x + D - UPRIGHT_MM, 0, UPRIGHT_MM, H));
    const inner = x + UPRIGHT_MM, end = x + D - UPRIGHT_MM;
    // Celosía esquemática: la real depende del fabricante.
    out.push(line('CELOSIA', inner, H - 150, end, H - 150), line('CELOSIA', inner, 100, end, 100));
    let z = 150, left = true;
    while (z < H - 100) {
      const next = Math.min(z + 600, H - 100);
      out.push(line('CELOSIA', left ? inner : end, H - z, left ? end : inner, H - next));
      z = next; left = !left;
    }
    for (const level of levelHeights(r)) out.push(...rect('ESTRUCTURA', x, H - level, UPRIGHT_MM, BEAM_MM), ...rect('ESTRUCTURA', x + D - UPRIGHT_MM, H - level, UPRIGHT_MM, BEAM_MM));
  }
  out.push(...dimV(0, H, -350, `H ${H}`), ...dimH(0, D, H + 350, `D ${D}`));
  if (r.backToBack) out.push(...dimH(D, D + BACK_GAP_MM, H + 350, String(BACK_GAP_MM)), ...dimH(0, total, H + 800, `TOTAL ${total}`));
  out.push(text('ANOTACIONES', total / 2, -250, `PERFIL ${r.code}`));
  return out;
}

export function planView(items: PlanItem[], room: Room | null): Prim[] {
  const out: Prim[] = [];
  if (room) out.push(...rect('NAVE', 0, 0, room.lengthMm, room.widthMm), ...dimH(0, room.lengthMm, -900, `NAVE ${room.lengthMm}`), ...dimV(0, room.widthMm, -900, `NAVE ${room.widthMm}`));
  for (const it of items) {
    const { xMm: x, yMm: y, wMm: w, hMm: h } = it;
    if (it.type === 'annotation') { out.push(text('ANOTACIONES', x, y, `${it.code} ${it.label}`)); continue; }
    const layer: Layer = it.type === 'rack' ? 'ESTRUCTURA' : it.type === 'aisle' ? 'CIRCULACION' : 'SEGURIDAD';
    out.push(...rect(layer, x, y, w, h), text('ANOTACIONES', x + w / 2, y + h / 2, it.type === 'aisle' ? `${it.code} - g ${Math.min(w, h)}` : it.code));
    if (it.type !== 'rack' || !it.bays || !it.bayClearMm || !it.depthMm) continue;
    for (let i = 1; i < it.bays; i++) {
      const at = i * (it.bayClearMm + UPRIGHT_MM) + UPRIGHT_MM / 2;
      out.push(it.rotated ? line(layer, x, y + at, x + w, y + at) : line(layer, x + at, y, x + at, y + h));
    }
    if (it.backToBack) for (const at of [it.depthMm, it.depthMm + BACK_GAP_MM]) out.push(it.rotated ? line(layer, x + at, y, x + at, y + h) : line(layer, x, y + at, x + w, y + at));
    if (it.rotated) out.push(...dimV(y, y + h, x - 300, String(h)), ...dimH(x, x + w, y - 250, String(w)));
    else out.push(...dimH(x, x + w, y - 300, String(w)), ...dimV(y, y + h, x - 250, String(h)));
  }
  return out;
}

export function outsideRoom(items: PlanItem[], room: Room | null): string[] {
  if (!room) return [];
  return items.filter(i => i.type !== 'annotation' && (i.xMm < 0 || i.yMm < 0 || i.xMm + i.wMm > room.lengthMm || i.yMm + i.hMm > room.widthMm)).map(i => i.code);
}

export function bounds(prims: Prim[], padMm = 0) {
  const xs = prims.flatMap(p => (p.t === 'line' ? [p.x1, p.x2] : [p.x]));
  const ys = prims.flatMap(p => (p.t === 'line' ? [p.y1, p.y2] : [p.y]));
  if (!xs.length) return { x: 0, y: 0, w: 1000, h: 1000 };
  const x = Math.min(...xs) - padMm, y = Math.min(...ys) - padMm;
  return { x, y, w: Math.max(...xs) + padMm - x, h: Math.max(...ys) + padMm - y };
}

const xml = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function toSvg(prims: Prim[], textMm: number, colors: Partial<Record<Layer, string>> = {}): string {
  return prims.map(p => {
    const color = colors[p.layer] ?? '#111';
    if (p.t === 'line') return `<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="${color}" stroke-width="${textMm * (p.layer === 'ESTRUCTURA' ? 0.14 : 0.07)}"/>`;
    const turn = p.vertical ? ` transform="rotate(-90 ${p.x} ${p.y})"` : '';
    return `<text x="${p.x}" y="${p.y}" fill="${color}" font-family="Arial, sans-serif" font-size="${textMm}" text-anchor="middle"${turn}>${xml(p.text)}</text>`;
  }).join('');
}

export function toDxf(prims: Prim[], textHeightMm: number): string {
  const parts = dxfStart();
  const base = bounds(prims);
  const fy = (y: number) => String(Math.round(2 * base.y + base.h - y)); // DXF usa Y hacia arriba
  for (const p of prims) {
    if (p.t === 'line') parts.push('0', 'LINE', '8', p.layer, '10', String(Math.round(p.x1)), '20', fy(p.y1), '11', String(Math.round(p.x2)), '21', fy(p.y2));
    else parts.push('0', 'TEXT', '8', p.layer, '10', String(Math.round(p.x)), '20', fy(p.y), '40', String(textHeightMm), '50', p.vertical ? '90' : '0',
      '72', '1', '11', String(Math.round(p.x)), '21', fy(p.y), '1', escapeDxf(p.text));
  }
  parts.push('0', 'ENDSEC', '0', 'EOF');
  return parts.join('\n');
}
