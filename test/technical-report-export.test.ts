import { describe, expect, test } from 'vitest';
import { buildTechnicalSummary } from '../src/core/technical-report';
import { estimateEngineeringLoad } from '../src/core/engineering-estimates';
import { buildTechnicalReportDocx, renderTechnicalReportHtml, type TechnicalReportModel } from '../src/core/technical-report-export';

function reportModel(systemId = 'media', loadUnitLabel = 'posición'): TechnicalReportModel {
  const estimate = estimateEngineeringLoad({
    systemId,
    lengthMm: systemId === 'movil' ? 1219 : 900,
    depthMm: systemId === 'movil' ? 400 : 450,
    levels: 4,
    modules: 2,
    layout: 'doble',
    unitWidthMm: 800,
    unitDepthMm: 1200,
    loadPerUnitKg: 500,
    clearanceMm: 75,
  });
  const summary = buildTechnicalSummary('Nave <demo>', [], 52);
  return {
    projectName: 'Nave <demo>', date: '27/12/2026', summary,
    scenario: {
      name: 'Media carga', code: 'MEDIA', lengthMm: systemId === 'movil' ? 1219 : 900,
      heightMm: null, depthMm: systemId === 'movil' ? 400 : 450, modules: 2, levels: 4,
      unitName: systemId === 'movil' ? 'Bandeja de archivo' : 'Eurobox', loadUnitLabel,
      equipmentName: 'Equipo demo', layoutName: 'Doble', declaredLoadPerUnit: 500, estimate,
    },
    racks: [], familyRows: [], components: [], references: [], pending: summary.pending, sources: [],
  };
}

describe('exportación común de memoria técnica', () => {
  test('HTML escapa el proyecto y expresa una tabla solo como candidata no validada', () => {
    const html = renderTechnicalReportHtml(reportModel());
    expect(html).toContain('Nave &lt;demo&gt;');
    expect(html).toContain('referencia candidata SP-1');
    expect(html).toContain('Capacidad admisible del sistema');
    expect(html).toContain('no es cálculo estructural validado');
  });

  test('HTML identifica la hipótesis de bandejas de archivo móvil', () => {
    const html = renderTechnicalReportHtml(reportModel('movil', 'bandeja'));
    expect(html).toContain('Bandejas estimadas por nivel');
    expect(html).toContain('una bandeja por módulo y nivel');
    expect(html).toContain('Pendiente de fabricante e ingeniería');
  });

  test('produce un archivo DOCX OOXML no vacío', async () => {
    const blob = await buildTechnicalReportDocx(reportModel());
    expect(blob.size).toBeGreaterThan(1000);
    expect(Array.from(new Uint8Array(await blob.arrayBuffer()).slice(0, 2))).toEqual([0x50, 0x4b]);
  });
});
