// Modelo geométrico en milímetros. Sin DOM.
export const UPRIGHT_MM = 90;      // ancho de puntal que ya usaba el panel
export const BACK_GAP_MM = 250;    // separación en doble fila que ya usaba el panel
export const PX_PER_MM = 1 / 20;   // una sola escala de lienzo para ambos ejes
export const SCHEMA_VERSION = 2;

export interface Row {
  code: string;
  systemType: string;
  bays: number;
  bayClearMm: number;
  depthMm: number;
  levels: number;
  backToBack: boolean;
}

export const rowLengthMm = (r: Pick<Row, 'bays' | 'bayClearMm'>) => r.bays * r.bayClearMm + (r.bays + 1) * UPRIGHT_MM;
export const rowDepthMm = (r: Pick<Row, 'depthMm' | 'backToBack'>) => (r.backToBack ? 2 * r.depthMm + BACK_GAP_MM : r.depthMm);
