import { AlignmentType, Document, HeadingLevel, ImageRun, PageOrientation, Packer, Paragraph, Table, TableCell, TableRow, WidthType } from 'docx';
import type { ISectionOptions } from 'docx';
import type { LoadEstimate } from './engineering-estimates';
import type { TechnicalSummary } from './technical-report';
import type { FamilyLoadReference } from './family-load-references';

export interface ReportRow {
  code: string;
  family?: string;
  dimensions?: string;
  quantity?: string;
  description?: string;
  unit?: string;
  manufacturer?: string;
  spec?: string;
  source?: string;
  mass?: string;
  role?: string;
  status?: string;
}

export interface TechnicalReportModel {
  projectName: string;
  date: string;
  systemDescription: string;
  drawingSheetSvg?: string;
  drawingPngFallback?: Uint8Array;
  summary: TechnicalSummary;
  scenario: {
    name: string;
    code: string;
    lengthMm: number;
    heightMm: number | null;
    depthMm: number;
    modules: number;
    levels: number;
    unitName: string;
    loadUnitLabel: string;
    equipmentName: string;
    layoutName: string;
    declaredLoadPerUnit: number | null;
    estimate: LoadEstimate;
  };
  racks: ReportRow[];
  familyRows: ReportRow[];
  components: ReportRow[];
  references: FamilyLoadReference[];
  pending: string[];
  sources: ReportRow[];
}

const html = (value: unknown) => String(value ?? '—').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[ch]!));
const fmt = (value: number | null | undefined) => value == null || !Number.isFinite(value) ? 'Pendiente' : value.toLocaleString('es-ES');

function table(headers: string[], rows: string[][]): string {
  const th = headers.map(header => `<th>${html(header)}</th>`).join('');
  const body = rows.length
    ? rows.map(row => `<tr>${row.map(cell => `<td>${html(cell)}</td>`).join('')}</tr>`).join('')
    : `<tr><td colspan="${headers.length}">Sin datos disponibles.</td></tr>`;
  return `<table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table>`;
}

/** Render de impresión; openPrintDocument permite guardar como PDF desde el navegador. */
export function renderTechnicalReportHtml(model: TechnicalReportModel): string {
  const { summary, scenario, date } = model;
  const estimate = scenario.estimate;
  const estimatedUnitsLabel = scenario.loadUnitLabel === 'bandeja' ? 'Bandejas estimadas por nivel' : 'Posiciones estimadas por nivel';
  const reference = estimate.referenceCandidate;
  const documentaryReference = reference
    ? `${fmt(reference.valueKg)} kg · ${reference.basisLabel} · candidata ${reference.model} (no validada)`
    : 'Sin coincidencia exacta con tabla candidata.';
  const estimateRows = [
    [estimatedUnitsLabel, fmt(estimate.unitsPerLevel), 'Estimación geométrica'],
    ['Carga de mercancía solicitada por unidad/bandeja', scenario.declaredLoadPerUnit == null ? 'Sin dato' : `${fmt(scenario.declaredLoadPerUnit)} kg/${scenario.loadUnitLabel}`, 'Dato de entrada del técnico'],
    ['Carga de mercancía solicitada por nivel', estimate.requestedGoodsKgPerLevel == null ? 'Pendiente' : `${fmt(estimate.requestedGoodsKgPerLevel)} kg/nivel`, estimate.formula],
    ['Carga de mercancía solicitada total', estimate.requestedGoodsTotalKg == null ? 'Pendiente' : `${fmt(estimate.requestedGoodsTotalKg)} kg`, 'Suma geométrica de niveles; no capacidad resistente'],
    ['Referencia documental (no validada)', documentaryReference, reference ? `${reference.sourcePath} · ${reference.tableTitle}. ${reference.conditions} ${reference.limitations}` : 'No se deriva capacidad de fabricante ni se propone una capacidad estructural.'],
    ['Capacidad admisible del sistema', 'Pendiente de fabricante e ingeniería', 'No calculada por RackDraft'],
    ['Cálculo estructural APR', 'Motor no implementado ni validado', 'No se han comprobado resistencia, estabilidad, deformación, uniones, anclajes ni losa'],
    ['Masa propia de estructura', 'Pendiente de fuente compatible', 'No se confunde con masa de mercancía'],
  ];
  const scenarioRows = [
    ['Geometría L × H × P', `${fmt(scenario.lengthMm)} × ${fmt(scenario.heightMm)} × ${fmt(scenario.depthMm)} mm`],
    ['Módulos / niveles', `${fmt(scenario.modules)} / ${fmt(scenario.levels)}`],
    ['Unidad de carga', scenario.unitName],
    ['Equipo seleccionado', `${scenario.equipmentName} · gálibo pendiente de ficha`],
    ['Disposición', scenario.layoutName],
    ['Estado del método', estimate.methodNote],
  ];
  const referenceRows = model.references.map(reference => [reference.title, reference.source, reference.value, reference.applicability, reference.limitation]);
  const rackRows = model.racks.map(row => [row.code, row.family ?? 'Pendiente', row.dimensions ?? 'Pendiente', row.quantity ?? '—', row.spec ?? 'Pendiente']);
  const componentRows = model.components.map(row => [row.code, row.description ?? '', row.quantity ?? 'Pendiente', row.manufacturer ?? 'Pendiente', row.mass ?? 'Pendiente', row.source ?? 'Pendiente']);
  const sourceRows = model.sources.map(row => [row.code, row.role ?? 'Pendiente', row.status ?? 'Pendiente']);
  const familyRows = model.familyRows.map(row => [row.family ?? 'Pendiente', row.quantity ?? '0', row.status ?? 'Pendiente']);
  return `
    <h1>Memoria técnica preliminar</h1>
    <p><b>${html(model.projectName)}</b> · ${html(date)}</p>
    <p><b>ESTADO: DISEÑO PRELIMINAR — PENDIENTE DE REVISIÓN DE INGENIERÍA</b></p>
    <p>RackDraft es una herramienta de trabajo para preparar una oferta. Este documento no es cálculo estructural validado, capacidad admisible, certificación, plano de fabricación ni autorización de montaje. Las estimaciones son orientativas y requieren revisión del fabricante y de ingeniería. No incluye precios.</p>
    <h2>1. Resumen</h2>
    <p>Componentes en plano: ${fmt(summary.componentCount)}. Filas de estantería: ${fmt(summary.rackCount)}. Familias representadas: ${fmt(Object.keys(summary.familyCounts).length)}.</p>
    <p>Capacidad admisible: <b>Pendiente de ingeniería/fabricante.</b> Masa propia de estructura: <b>Pendiente de masas trazables.</b></p>
    <h2>Descripción del sistema</h2>
    <p>${html(model.systemDescription.trim() || 'Pendiente de descripción técnica del sistema.').replace(/\n/g, '<br>')}</p>
    <h2>2. Escenario de ingeniería seleccionado</h2>
    <p><b>${html(scenario.name)} · ${html(scenario.code)}</b></p>
    ${table(['Parámetro', 'Valor'], scenarioRows)}
    <h2>3. Cargas y estimaciones</h2>
    <p>La carga solicitada por nivel es una derivación de Q y del número de posiciones/bandejas estimadas. ${html(estimate.formula)}. No representa la resistencia del rack.</p>
    ${table(['Magnitud', 'Resultado', 'Base / estado'], estimateRows)}
    <p><b>Supuesto geométrico:</b> ${html(estimate.methodNote)}</p>
    ${table(['Código', 'Familia', 'L × D × H', 'Niveles', 'Carga declarada en plano'], rackRows)}
    <h2>4. Referencias de fabricante del ZIP · uso condicionado</h2>
    <p>Las referencias se conservan con su magnitud y condición original. No se combinan valores de fabricantes o configuraciones diferentes. Su presencia no acredita que el escenario coincida con la tabla ni que el dato esté validado.</p>
    ${table(['Referencia', 'Fuente / página o tabla', 'Magnitud citada', 'Aplicabilidad', 'Límite / no inferir'], referenceRows)}
    <h2>5. Familias representadas</h2>
    ${table(['Familia', 'Filas', 'Estado'], familyRows)}
    <h2>6. Desglose preliminar y masas</h2>
    <p>Las cantidades geométricas no equivalen a lista de suministro. La masa propia de estructura se deja pendiente salvo que exista masa de pieza o tabla de fabricante trazable y aplicable.</p>
    ${table(['Código', 'Componente', 'Cantidad', 'Fabricante/material', 'Masa', 'Fuente'], componentRows)}
    <h2>7. Pendientes para ingeniería</h2><ul>${model.pending.map(item => `<li>${html(item)}</li>`).join('')}</ul>
    <h2>8. Registro de documentación aportada</h2>
    <p>${fmt(summary.sourceRecordCount)} archivos inventariados. El inventario no significa que los datos de cada documento estén extraídos, sean aplicables o estén verificados. Los documentos originales del ZIP no se distribuyen con la aplicación.</p>
    ${table(['Archivo original del ZIP', 'Clasificación preliminar', 'Estado'], sourceRows)}
    ${model.drawingSheetSvg ? `<div class="offer-sheet-page"><img alt="Lámina A3 de oferta: planta, alzado y perfil" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(model.drawingSheetSvg)}"></div>` : ''}
  `;
}

const wordParagraph = (text: unknown, heading?: (typeof HeadingLevel)[keyof typeof HeadingLevel]) =>
  new Paragraph({ text: String(text ?? '—'), ...(heading ? { heading } : {}) });
const wordTable = (headers: string[], rows: string[][]) => new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  rows: [headers, ...(rows.length ? rows : [['Sin datos disponibles.']])].map(row => new TableRow({
    children: headers.map((_, index) => new TableCell({ children: [wordParagraph(row[index] ?? '')] })),
  })),
});

/** Genera un DOCX real (Office Open XML), con la misma fuente de datos que la memoria PDF. */
export async function buildTechnicalReportDocx(model: TechnicalReportModel): Promise<Blob> {
  const { summary, scenario } = model;
  const estimate = scenario.estimate;
  const ref = estimate.referenceCandidate;
  const estimatedUnitsLabel = scenario.loadUnitLabel === 'bandeja' ? 'Bandejas estimadas por nivel' : 'Posiciones estimadas por nivel';
  const estimateRows = [
    [estimatedUnitsLabel, fmt(estimate.unitsPerLevel), 'Estimación geométrica'],
    ['Carga declarada por unidad/bandeja', scenario.declaredLoadPerUnit == null ? 'Sin dato' : `${fmt(scenario.declaredLoadPerUnit)} kg/${scenario.loadUnitLabel}`, 'Entrada del técnico'],
    ['Carga solicitada por nivel', estimate.requestedGoodsKgPerLevel == null ? 'Pendiente' : `${fmt(estimate.requestedGoodsKgPerLevel)} kg/nivel`, estimate.formula],
    ['Carga solicitada total', estimate.requestedGoodsTotalKg == null ? 'Pendiente' : `${fmt(estimate.requestedGoodsTotalKg)} kg`, 'Derivación geométrica'],
    ['Referencia documental (no validada)', ref ? `${fmt(ref.valueKg)} kg · ${ref.basisLabel} · candidata ${ref.model}` : 'Pendiente: sin coincidencia exacta con tabla', ref ? `${ref.sourcePath} · ${ref.tableTitle}. ${ref.conditions} ${ref.limitations}` : 'No se deriva capacidad de fabricante.'],
    ['Capacidad admisible', 'Pendiente de fabricante e ingeniería', 'No calculada'],
    ['Cálculo estructural APR', 'Motor no implementado ni validado', 'No se han comprobado resistencia, estabilidad, deformación, uniones, anclajes ni losa'],
    ['Masa propia de estructura', 'Pendiente', 'No se confunde con mercancía'],
  ];
  const scenarioRows = [
    ['Geometría L × H × P', `${fmt(scenario.lengthMm)} × ${fmt(scenario.heightMm)} × ${fmt(scenario.depthMm)} mm`],
    ['Módulos / niveles', `${fmt(scenario.modules)} / ${fmt(scenario.levels)}`],
    ['Unidad de carga', scenario.unitName],
    ['Equipo', `${scenario.equipmentName} · gálibo pendiente`],
    ['Disposición', scenario.layoutName],
    ['Método', estimate.methodNote],
  ];
  const children = [
    wordParagraph('RackDraft · Memoria técnica preliminar', HeadingLevel.TITLE),
    wordParagraph(`${model.projectName} · ${model.date}`),
    wordParagraph('DISEÑO PRELIMINAR — PENDIENTE DE REVISIÓN DE INGENIERÍA', HeadingLevel.HEADING_1),
    wordParagraph('Herramienta de trabajo para preparar una oferta. No es cálculo estructural validado, capacidad admisible, certificación, plano de fabricación ni autorización de montaje. Estimaciones orientativas sujetas a fabricante e ingeniería. Sin precios.'),
    wordParagraph('1. Resumen', HeadingLevel.HEADING_1),
    wordParagraph(`Componentes: ${fmt(summary.componentCount)} · filas de estantería: ${fmt(summary.rackCount)} · familias: ${fmt(Object.keys(summary.familyCounts).length)}.`),
    wordParagraph('Capacidad admisible y masa propia de estructura: pendientes de validación/fuente aplicable.'),
    wordParagraph('Descripción del sistema', HeadingLevel.HEADING_1),
    ...((model.systemDescription.trim() || 'Pendiente de descripción técnica del sistema.').split(/\n+/).filter(Boolean).map(item => wordParagraph(item))),
    wordParagraph('2. Escenario de ingeniería seleccionado', HeadingLevel.HEADING_1),
    wordParagraph(`${scenario.name} · ${scenario.code}`),
    wordTable(['Parámetro', 'Valor'], scenarioRows),
    wordParagraph('3. Cargas y estimaciones', HeadingLevel.HEADING_1),
    wordParagraph(`Fórmula: ${estimate.formula}`),
    wordTable(['Magnitud', 'Resultado', 'Base / estado'], estimateRows),
    wordParagraph('4. Referencias de fabricante del ZIP · uso condicionado', HeadingLevel.HEADING_1),
    wordParagraph('Las referencias conservan su magnitud y condición original. No se combinan fabricantes ni configuraciones. Su presencia no valida su aplicabilidad al escenario.'),
    wordTable(['Referencia', 'Fuente', 'Magnitud citada', 'Aplicabilidad', 'Límite'], model.references.map(r => [r.title, r.source, r.value, r.applicability, r.limitation])),
    wordParagraph('5. Familias representadas', HeadingLevel.HEADING_1),
    wordTable(['Familia', 'Filas', 'Estado'], model.familyRows.map(r => [r.family ?? '', r.quantity ?? '', r.status ?? ''])),
    wordParagraph('6. Desglose preliminar y masas', HeadingLevel.HEADING_1),
    wordParagraph('Las cantidades geométricas no equivalen a lista de suministro. La masa propia de estructura queda pendiente salvo dato de pieza o tabla trazable y aplicable.'),
    wordTable(['Código', 'Componente', 'Cantidad', 'Fabricante/material', 'Masa', 'Fuente'], model.components.map(r => [r.code, r.description ?? '', r.quantity ?? '', r.manufacturer ?? '', r.mass ?? 'Pendiente', r.source ?? 'Pendiente'])),
    wordParagraph('7. Pendientes para ingeniería', HeadingLevel.HEADING_1),
    ...model.pending.map(item => wordParagraph(`• ${item}`)),
    wordParagraph('8. Registro de documentación aportada', HeadingLevel.HEADING_1),
    wordParagraph(`${fmt(summary.sourceRecordCount)} documentos inventariados. El inventario no acredita extracción, aplicabilidad ni verificación. No se distribuyen copias de los originales.`),
    wordTable(['Archivo original del ZIP', 'Clasificación preliminar', 'Estado'], model.sources.map(r => [r.code, r.role ?? 'Pendiente', r.status ?? 'Pendiente'])),
  ];
  const sections: ISectionOptions[] = [{
    properties: { page: { size: { width: 11906, height: 16838, orientation: PageOrientation.PORTRAIT }, margin: { top: 850, bottom: 850, left: 850, right: 850 } } },
    children,
  }];
  if (model.drawingSheetSvg && model.drawingPngFallback) {
    sections.push({
      properties: { page: { size: { width: 16838, height: 11906, orientation: PageOrientation.LANDSCAPE }, margin: { top: 360, bottom: 360, left: 360, right: 360 } } },
      children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({
        type: 'svg', data: new TextEncoder().encode(model.drawingSheetSvg),
        fallback: { type: 'png', data: model.drawingPngFallback },
        transformation: { width: 1050, height: 742 },
      })] })],
    });
  }
  const document = new Document({ sections });
  return Packer.toBlob(document);
}
