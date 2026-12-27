import { unitsAcross } from './rules';
import { documentaryLoadReferenceFor, type DocumentaryLoadReference } from './technical-data-registry';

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

export interface LoadEstimate {
  unitsPerLevel: number | null;
  estimatedPositions: number | null;
  requestedGoodsKgPerLevel: number | null;
  requestedGoodsTotalKg: number | null;
  formula: string;
  methodNote: string;
  referenceCandidate: DocumentaryLoadReference | null;
  admissibleCapacityKg: null;
  pendingReason: string | null;
}

/**
 * Estima demanda de mercancía por nivel desde la geometría declarada. No calcula resistencia.
 * Solo devuelve un máximo tabular candidato para SP-1/SP-2 cuando luz y fondo coinciden
 * exactamente con la tabla extraída del ZIP; no extrapola ni interpola.
 */
export function estimateEngineeringLoad(input: LoadEstimateInput): LoadEstimate {
  const mobile = input.systemId === 'movil';
  const dimensionsOk = [input.lengthMm, input.depthMm, input.levels, input.modules]
    .every(value => Number.isFinite(value) && value > 0)
    && Number.isInteger(input.levels) && Number.isInteger(input.modules);
  const unitsAcrossPerBay = dimensionsOk && !mobile
    ? unitsAcross(input.lengthMm, input.unitWidthMm, input.clearanceMm)
    : null;
  const unitDepthOk = Number.isFinite(input.unitDepthMm) && input.unitDepthMm > 0;
  const unitsDeep = dimensionsOk && !mobile && unitDepthOk
    ? Math.floor(input.depthMm / (input.unitDepthMm + 40))
    : null;
  // Para archivo móvil se supone una bandeja por módulo y nivel. No se multiplica por caras;
  // el manual IM-55 no permite inferir el número de bandejas por cara del escenario.
  const geometryFits = mobile || (unitsAcrossPerBay != null && unitsDeep != null && unitsDeep > 0);
  const unitsPerLevel = !dimensionsOk || !geometryFits ? null : mobile
    ? input.modules
    : unitsAcrossPerBay! * unitsDeep! * input.modules * (input.layout === 'doble' ? 2 : 1);
  const estimatedPositions = unitsPerLevel == null ? null : unitsPerLevel * input.levels;
  const loadKnown = typeof input.loadPerUnitKg === 'number' && Number.isFinite(input.loadPerUnitKg) && input.loadPerUnitKg > 0;
  const requestedGoodsKgPerLevel = unitsPerLevel != null && loadKnown ? unitsPerLevel * input.loadPerUnitKg! : null;
  const requestedGoodsTotalKg = requestedGoodsKgPerLevel == null ? null : requestedGoodsKgPerLevel * input.levels;
  const referenceCandidate = documentaryLoadReferenceFor(input.systemId, input.lengthMm, input.depthMm);
  const formula = mobile
    ? 'bandejas/nivel estimadas = módulos; carga solicitada/nivel = módulos × Q (kg/bandeja)'
    : 'posiciones/nivel estimadas = unidades a lo ancho × unidades en fondo × módulos × caras; carga solicitada/nivel = posiciones/nivel × Q (kg/unidad)';
  const methodNote = mobile
    ? 'Hipótesis geométrica de una bandeja por módulo y nivel, sin duplicar caras. Debe confirmarse número real de bandejas, caras, bandejas compartidas, modelo y chasis.'
    : 'Estimación geométrica con holgura transversal definida en el catálogo y 40 mm adicionales entre unidades en fondo. Revisar palet, apoyos, distribución, cara de carga y familia antes de ofertar.';
  const pendingReason = !dimensionsOk
    ? 'Geometría incompleta o no válida; la demanda por nivel queda pendiente.'
    : !mobile && (!Number.isFinite(input.unitWidthMm) || input.unitWidthMm <= 0 || !unitDepthOk || !Number.isFinite(input.clearanceMm) || input.clearanceMm < 0)
      ? 'Faltan dimensiones válidas de la unidad de carga o una holgura no negativa; la demanda por nivel queda pendiente.'
      : !geometryFits
        ? 'La unidad de carga no cabe con las holguras geométricas asumidas; revisar orientación, voladizo permitido y configuración antes de estimar posiciones.'
        : !loadKnown
          ? 'Falta una masa positiva declarada por unidad/bandeja; no se sustituye por cero.'
          : null;
  return {
    unitsPerLevel,
    estimatedPositions,
    requestedGoodsKgPerLevel,
    requestedGoodsTotalKg,
    formula,
    methodNote,
    referenceCandidate,
    admissibleCapacityKg: null,
    pendingReason,
  };
}
