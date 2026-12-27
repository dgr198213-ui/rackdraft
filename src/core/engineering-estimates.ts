import { unitsAcross } from './rules';

export interface LoadEstimateInput {
  systemId: string;
  lengthMm: number;
  depthMm: number;
  levels: number;
  modules: number;
  layout: 'simple' | 'doble';
  unitWidthMm: number;
  unitDepthMm: number;
  loadPerUnitKg: number | null;
  clearanceMm: number;
}

export interface LevelReference {
  model: 'SP-1' | 'SP-2';
  kgPerLevel: number;
  source: string;
  conditions: string;
  status: 'referencia_documental_no_validada';
}

export interface LoadEstimate {
  unitsPerLevel: number | null;
  estimatedPositions: number | null;
  requestedGoodsKgPerLevel: number | null;
  requestedGoodsTotalKg: number | null;
  formula: string;
  methodNote: string;
  recommendedLevelReference: LevelReference | null;
  admissibleCapacityKg: null;
}

const SP1: Record<number, number> = { 750: 400, 900: 300, 1050: 250, 1266: 180 };
const SP2: Record<number, number> = { 1500: 700, 1800: 550, 2100: 400 };

/**
 * Estima demanda de mercancía por nivel desde la geometría declarada. No calcula resistencia.
 * Solo devuelve un máximo tabular candidato para SP-1/SP-2 cuando luz y fondo coinciden
 * exactamente con la tabla extraída del ZIP; no extrapola ni interpola.
 */
export function estimateEngineeringLoad(input: LoadEstimateInput): LoadEstimate {
  const mobile = input.systemId === 'movil';
  const dimensionsOk = [input.lengthMm, input.depthMm, input.levels, input.modules]
    .every(value => Number.isFinite(value) && value > 0);
  const unitsAcrossPerBay = dimensionsOk && !mobile
    ? unitsAcross(input.lengthMm, input.unitWidthMm, input.clearanceMm)
    : null;
  const unitsDeep = dimensionsOk && !mobile
    ? Math.max(1, Math.floor(input.depthMm / (input.unitDepthMm + 40)))
    : null;
  // Para archivo móvil se supone una bandeja por módulo y nivel. No se multiplica por caras;
  // el manual IM-55 no permite inferir el número de bandejas por cara del escenario.
  const unitsPerLevel = !dimensionsOk ? null : mobile
    ? input.modules
    : (unitsAcrossPerBay ?? 0) * (unitsDeep ?? 0) * input.modules * (input.layout === 'doble' ? 2 : 1);
  const estimatedPositions = unitsPerLevel == null ? null : unitsPerLevel * input.levels;
  const loadKnown = typeof input.loadPerUnitKg === 'number' && Number.isFinite(input.loadPerUnitKg) && input.loadPerUnitKg >= 0;
  const requestedGoodsKgPerLevel = unitsPerLevel != null && loadKnown ? unitsPerLevel * input.loadPerUnitKg! : null;
  const requestedGoodsTotalKg = requestedGoodsKgPerLevel == null ? null : requestedGoodsKgPerLevel * input.levels;
  const exactDepth = input.systemId === 'media' || input.systemId === 'ligera';
  const isSp1 = exactDepth && Object.hasOwn(SP1, input.lengthMm) && [300, 450, 600].includes(input.depthMm);
  const isSp2 = exactDepth && Object.hasOwn(SP2, input.lengthMm) && [450, 600, 750, 900].includes(input.depthMm);
  const recommendedLevelReference: LevelReference | null = isSp1
    ? { model: 'SP-1', kgPerLevel: SP1[input.lengthMm], source: 'Manual Técnico SP1-SP2 · tabla “CARGAS PARA BANDEJAS SP-1”', conditions: `Longitud ${input.lengthMm} mm y fondo ${input.depthMm} mm, coincidencia exacta. El manual también cita máximo de 3.200 kg/módulo; ambos alcances no se suman ni sustituyen comprobación de fabricante.`, status: 'referencia_documental_no_validada' }
    : isSp2
      ? { model: 'SP-2', kgPerLevel: SP2[input.lengthMm], source: 'Manual Técnico SP1-SP2 · tabla “CARGAS POR NIVEL SP-2”', conditions: `Longitud ${input.lengthMm} mm y fondo ${input.depthMm} mm, coincidencia exacta. El manual también cita máximo de 5.500 kg/módulo; ambos alcances no se suman ni sustituyen comprobación de fabricante.`, status: 'referencia_documental_no_validada' }
      : null;
  const formula = mobile
    ? 'bandejas/nivel estimadas = módulos; carga solicitada/nivel = módulos × Q (kg/bandeja)'
    : 'posiciones/nivel estimadas = unidades a lo ancho × unidades en fondo × módulos × caras; carga solicitada/nivel = posiciones/nivel × Q (kg/unidad)';
  const methodNote = mobile
    ? 'Hipótesis geométrica de una bandeja por módulo y nivel, sin duplicar caras. Debe confirmarse número real de bandejas, caras, bandejas compartidas, modelo y chasis.'
    : 'Estimación geométrica con holgura transversal definida en el catálogo y 40 mm adicionales entre unidades en fondo. Revisar palet, apoyos, distribución, cara de carga y familia antes de ofertar.';
  return {
    unitsPerLevel,
    estimatedPositions,
    requestedGoodsKgPerLevel,
    requestedGoodsTotalKg,
    formula,
    methodNote,
    recommendedLevelReference,
    admissibleCapacityKg: null,
  };
}
