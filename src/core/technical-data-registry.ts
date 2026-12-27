export const ENGINEERING_FAMILY_IDS = [
  'convencional', 'compacta', 'pushback', 'dinamica', 'shuttle',
  'autoportante', 'cantilever', 'media', 'ligera', 'movil',
] as const;

export type EngineeringFamilyId = (typeof ENGINEERING_FAMILY_IDS)[number];
export type TechnicalDatumVerification = 'pendiente' | 'dato_fabricante_verificado';
export type StructuralCalculationStatus =
  | 'motor_no_implementado'
  | 'bloqueado_por_datos'
  | 'calculado_pendiente_revision'
  | 'calculo_revisado';

export const CURRENT_STRUCTURAL_CALCULATION_STATUS: StructuralCalculationStatus = 'motor_no_implementado';

export interface TechnicalValueRow {
  lengthMm: number;
  valueKg: number;
}

/** Un extracto técnico no se convierte en dato aplicable hasta que su procedencia y revisión estén completas. */
export interface TechnicalDatumRecord {
  id: string;
  sourcePath: string;
  candidateFamilies: EngineeringFamilyId[];
  manufacturer: string | null;
  model: string | null;
  documentEdition: string | null;
  tableTitle: string;
  page: string | null;
  component: string | null;
  magnitude: string;
  scope: 'nivel' | 'bandeja' | 'por_confirmar';
  unit: 'kg';
  depthsMm: number[];
  values: TechnicalValueRow[];
  configuration: Record<string, string | number | boolean> | null;
  conditions: string;
  limitations: string;
  sourceSha256: string | null;
  verification: TechnicalDatumVerification;
  reviewer: string | null;
  reviewedAt: string | null;
}

export interface TechnicalSourceManifest {
  sourceCount: number;
  sources: { path_in_archive: string; verification: string }[];
}

export interface TechnicalRegistrySummary {
  documentSourceCount: number;
  pendingDocumentVerificationCount: number;
  technicalDatumCount: number;
  verifiedTechnicalDatumCount: number;
  pendingTechnicalDatumCount: number;
  structuralCalculationStatus: StructuralCalculationStatus;
}

export interface DocumentaryLoadReference {
  model: string;
  valueKg: number;
  basisLabel: string;
  sourcePath: string;
  tableTitle: string;
  manufacturer: string | null;
  documentEdition: string | null;
  page: string | null;
  conditions: string;
  limitations: string;
  status: 'referencia_documental_no_validada';
}

const SOURCE_SP1_SP2 = 'Manuales_Tecnicos_Sistemas/Manual Técnico SP1- SP2.doc';

/**
 * Extractos previamente anotados para trazabilidad. El manual, edición, paginación,
 * fabricante y aplicación al modelo siguen pendientes de verificación; por tanto,
 * estas filas son referencias candidatas y no datos aprobados ni capacidades.
 */
export const technicalDatumRecords: TechnicalDatumRecord[] = [
  {
    id: 'sp1-load-table-candidate',
    sourcePath: SOURCE_SP1_SP2,
    candidateFamilies: ['media', 'ligera'],
    manufacturer: null,
    model: 'SP-1',
    documentEdition: null,
    tableTitle: 'CARGAS PARA BANDEJAS SP-1',
    page: null,
    component: 'Bandeja / conjunto de nivel por confirmar',
    magnitude: 'Carga citada en la tabla; el alcance exacto del valor debe confirmarse',
    scope: 'por_confirmar',
    unit: 'kg',
    depthsMm: [300, 450, 600],
    values: [
      { lengthMm: 750, valueKg: 400 },
      { lengthMm: 900, valueKg: 300 },
      { lengthMm: 1050, valueKg: 250 },
      { lengthMm: 1266, valueKg: 180 },
    ],
    configuration: null,
    conditions: 'Coincidencia candidata exacta de longitud y fondo según la extracción disponible.',
    limitations: 'No rotular como kg/nivel, kg/bandeja individual ni capacidad admisible hasta revisar original, unidad de tabla, modelo y condiciones.',
    sourceSha256: null,
    verification: 'pendiente',
    reviewer: null,
    reviewedAt: null,
  },
  {
    id: 'sp2-load-table-candidate',
    sourcePath: SOURCE_SP1_SP2,
    candidateFamilies: ['media', 'ligera'],
    manufacturer: null,
    model: 'SP-2',
    documentEdition: null,
    tableTitle: 'CARGAS POR NIVEL SP-2',
    page: null,
    component: 'Nivel',
    magnitude: 'Carga por nivel según el título de la tabla extraída',
    scope: 'nivel',
    unit: 'kg',
    depthsMm: [450, 600, 750, 900],
    values: [
      { lengthMm: 1500, valueKg: 700 },
      { lengthMm: 1800, valueKg: 550 },
      { lengthMm: 2100, valueKg: 400 },
    ],
    configuration: null,
    conditions: 'Coincidencia candidata exacta de longitud y fondo según la extracción disponible.',
    limitations: 'El fabricante, edición, página, configuración y vigencia no están acreditados; no es capacidad admisible ni dato aplicable al escenario sin revisión.',
    sourceSha256: null,
    verification: 'pendiente',
    reviewer: null,
    reviewedAt: null,
  },
];

const nonEmpty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const hasConfig = (value: unknown) => value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > 0;
const validDate = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));

export function isManufacturerDatumVerified(record: TechnicalDatumRecord, sourcePaths: readonly string[]): boolean {
  return record.verification === 'dato_fabricante_verificado'
    && sourcePaths.includes(record.sourcePath)
    && record.candidateFamilies.length > 0
    && record.candidateFamilies.every(family => ENGINEERING_FAMILY_IDS.includes(family))
    && nonEmpty(record.manufacturer)
    && nonEmpty(record.model)
    && nonEmpty(record.documentEdition)
    && nonEmpty(record.tableTitle)
    && nonEmpty(record.page)
    && nonEmpty(record.component)
    && nonEmpty(record.magnitude)
    && hasConfig(record.configuration)
    && nonEmpty(record.conditions)
    && nonEmpty(record.limitations)
    && record.values.length > 0
    && record.values.every(row => Number.isFinite(row.lengthMm) && row.lengthMm > 0 && Number.isFinite(row.valueKg) && row.valueKg > 0)
    && record.depthsMm.length > 0
    && record.depthsMm.every(depth => Number.isFinite(depth) && depth > 0)
    && typeof record.sourceSha256 === 'string'
    && /^[a-f0-9]{64}$/i.test(record.sourceSha256)
    && nonEmpty(record.reviewer)
    && validDate(record.reviewedAt);
}

export function validateTechnicalDatumRecords(
  records: unknown,
  sourcePaths: readonly string[],
): TechnicalDatumRecord[] {
  if (!Array.isArray(records)) throw new Error('El registro técnico debe contener una lista de datos.');
  const ids = new Set<string>();
  for (const value of records) {
    if (!value || typeof value !== 'object') throw new Error('Hay un registro técnico con formato no válido.');
    const record = value as TechnicalDatumRecord;
    if (!nonEmpty(record.id) || ids.has(record.id)) throw new Error('Cada dato técnico debe tener un identificador único.');
    ids.add(record.id);
    if (!sourcePaths.includes(record.sourcePath)) throw new Error(`La fuente del dato ${record.id} no existe en el inventario.`);
    if (!Array.isArray(record.candidateFamilies) || record.candidateFamilies.length === 0 || record.candidateFamilies.some(id => !ENGINEERING_FAMILY_IDS.includes(id))) {
      throw new Error(`El dato ${record.id} contiene una familia desconocida.`);
    }
    if (!['pendiente', 'dato_fabricante_verificado'].includes(record.verification)) throw new Error(`El dato ${record.id} tiene un estado de verificación no válido.`);
    if (!['nivel', 'bandeja', 'por_confirmar'].includes(record.scope) || record.unit !== 'kg') throw new Error(`El dato ${record.id} no define una magnitud y unidad compatibles.`);
    if (!Array.isArray(record.values) || record.values.some(row => !Number.isFinite(row.lengthMm) || row.lengthMm <= 0 || !Number.isFinite(row.valueKg) || row.valueKg <= 0)) {
      throw new Error(`El dato ${record.id} contiene valores numéricos no válidos.`);
    }
    if (!Array.isArray(record.depthsMm) || record.depthsMm.length === 0 || record.depthsMm.some(depth => !Number.isFinite(depth) || depth <= 0)) {
      throw new Error(`El dato ${record.id} contiene fondos o profundidades no válidos.`);
    }
    if (record.sourceSha256 != null && (typeof record.sourceSha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(record.sourceSha256))) {
      throw new Error(`La huella de fuente del dato ${record.id} no tiene formato SHA-256.`);
    }
    if (record.verification === 'dato_fabricante_verificado' && !isManufacturerDatumVerified(record, sourcePaths)) {
      throw new Error(`El dato ${record.id} no puede marcarse verificado: falta procedencia, compatibilidad o revisión completa.`);
    }
  }
  return records as TechnicalDatumRecord[];
}

export function documentaryLoadReferenceFor(
  familyId: string,
  lengthMm: number,
  depthMm: number,
): DocumentaryLoadReference | null {
  const record = technicalDatumRecords.find(candidate =>
    candidate.candidateFamilies.includes(familyId as EngineeringFamilyId)
    && candidate.values.some(row => row.lengthMm === lengthMm)
    && candidate.depthsMm.includes(depthMm));
  if (!record) return null;
  const row = record.values.find(value => value.lengthMm === lengthMm)!;
  return {
    model: record.model ?? 'Modelo pendiente',
    valueKg: row.valueKg,
    basisLabel: record.scope === 'nivel' ? 'kg/nivel según título de tabla' : 'alcance kg/nivel o kg/bandeja pendiente',
    sourcePath: record.sourcePath,
    tableTitle: record.tableTitle,
    manufacturer: record.manufacturer,
    documentEdition: record.documentEdition,
    page: record.page,
    conditions: record.conditions,
    limitations: record.limitations,
    status: 'referencia_documental_no_validada',
  };
}

export function summarizeTechnicalRegistry(
  manifest: TechnicalSourceManifest,
  records: unknown = technicalDatumRecords,
): TechnicalRegistrySummary {
  if (!Array.isArray(manifest.sources) || manifest.sourceCount !== manifest.sources.length) {
    throw new Error('El total del inventario técnico no coincide con las rutas registradas.');
  }
  const paths = manifest.sources.map(source => source.path_in_archive);
  if (new Set(paths).size !== paths.length) throw new Error('El inventario técnico contiene rutas duplicadas.');
  const validated = validateTechnicalDatumRecords(records, paths);
  const verified = validated.filter(record => isManufacturerDatumVerified(record, paths)).length;
  return {
    documentSourceCount: manifest.sources.length,
    pendingDocumentVerificationCount: manifest.sources.filter(source => source.verification === 'pendiente').length,
    technicalDatumCount: validated.length,
    verifiedTechnicalDatumCount: verified,
    pendingTechnicalDatumCount: validated.length - verified,
    structuralCalculationStatus: CURRENT_STRUCTURAL_CALCULATION_STATUS,
  };
}
