import type { LoadEstimate } from './engineering-estimates';

export interface TechnicalComponent {
  type: string;
  code: string;
  label?: string;
  systemType?: string;
  bays?: number;
  levels?: number;
  lengthMm?: number;
  depthMm?: number;
  heightMm?: number;
  loadPerLevelKg?: number | null;
}

export interface TechnicalSummary {
  status: 'preliminar_pendiente_de_ingenieria';
  projectName: string;
  componentCount: number;
  rackCount: number;
  familyCounts: Record<string, number>;
  declaredLoads: { code: string; kgPerLevel: number }[];
  engineeringLoad: LoadEstimate | null;
  admissibleLoadKg: null;
  structureMassKg: null;
  sourceRecordCount: number;
  pending: string[];
}

/** Resumen de demanda de mercancía. No calcula resistencia, masa estructural ni capacidad admisible. */
export function buildTechnicalSummary(
  projectName: string,
  components: TechnicalComponent[],
  sourceRecordCount: number,
  engineeringLoad: LoadEstimate | null = null,
): TechnicalSummary {
  const racks = components.filter(component => component.type === 'rack');
  const familyCounts: Record<string, number> = {};
  for (const rack of racks) {
    const family = rack.systemType || 'sin_clasificar';
    familyCounts[family] = (familyCounts[family] || 0) + 1;
  }

  const pending = [
    'Capacidad admisible de estantería: pendiente de documentación de fabricante aplicable y cálculo de ingeniería.',
    'Masa propia de estructura y masa de componentes: pendiente de masas verificables por modelo y configuración.',
    'Perfiles, material, acabado, uniones y accesorios: pendientes de selección de fabricante trazable.',
    'Anclajes, losa, estabilidad, gálibos y holguras: pendientes de revisión por ingeniería.',
  ];
  if (engineeringLoad?.requestedGoodsKgPerLevel == null) {
    pending.unshift('Carga solicitada por nivel: pendiente de masa de unidad de carga o de bandeja y/o geometría aplicable.');
  }
  if (!engineeringLoad?.recommendedLevelReference) {
    pending.unshift('Máximo recomendado por nivel: no hay correspondencia exacta con una tabla de fabricante extraída; requiere selección de fabricante/modelo/configuración o una hipótesis de oferta que ingeniería confirme.');
  }

  return {
    status: 'preliminar_pendiente_de_ingenieria',
    projectName,
    componentCount: components.length,
    rackCount: racks.length,
    familyCounts,
    declaredLoads: racks
      .filter((rack): rack is TechnicalComponent & { loadPerLevelKg: number } =>
        typeof rack.loadPerLevelKg === 'number' && Number.isFinite(rack.loadPerLevelKg) && rack.loadPerLevelKg > 0)
      .map(rack => ({ code: rack.code, kgPerLevel: rack.loadPerLevelKg })),
    engineeringLoad,
    admissibleLoadKg: null,
    structureMassKg: null,
    sourceRecordCount,
    pending,
  };
}
