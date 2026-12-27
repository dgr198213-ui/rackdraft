import { describe, expect, test } from 'vitest';
import {
  CURRENT_STRUCTURAL_CALCULATION_STATUS,
  isManufacturerDatumVerified,
  summarizeTechnicalRegistry,
  technicalDatumRecords,
  validateTechnicalDatumRecords,
  type TechnicalDatumRecord,
} from '../src/core/technical-data-registry';

const sourcePath = 'Manuales_Tecnicos_Sistemas/Manual Técnico SP1- SP2.doc';
const manifest = {
  sourceCount: 2,
  sources: [
    { path_in_archive: sourcePath, verification: 'pendiente' },
    { path_in_archive: 'Manuales_Tecnicos_Sistemas/Manual Técnico CANTILEVER.doc', verification: 'pendiente' },
  ],
};

function verifiedFixture(): TechnicalDatumRecord {
  return {
    ...technicalDatumRecords[1],
    id: 'fixture-aprobado-solo-para-prueba',
    manufacturer: 'Fabricante de prueba',
    model: 'Modelo sintético',
    documentEdition: 'Edición de prueba',
    page: 'Tabla 1',
    component: 'Nivel sintético',
    configuration: { lengthMm: 1800, depthMm: 600 },
    sourceSha256: 'a'.repeat(64),
    verification: 'dato_fabricante_verificado',
    reviewer: 'Revisor de prueba',
    reviewedAt: '2026-12-27T12:00:00Z',
  };
}

describe('registro de procedencia de datos técnicos', () => {
  test('mantiene los extractos SP como candidatos pendientes y conserva la base de magnitud', () => {
    const summary = summarizeTechnicalRegistry(manifest);
    expect(technicalDatumRecords).toHaveLength(2);
    expect(technicalDatumRecords.every(record => record.verification === 'pendiente')).toBe(true);
    expect(technicalDatumRecords[0].scope).toBe('por_confirmar');
    expect(technicalDatumRecords[0].manufacturer).toBeNull();
    expect(summary).toMatchObject({
      documentSourceCount: 2,
      pendingDocumentVerificationCount: 2,
      technicalDatumCount: 2,
      verifiedTechnicalDatumCount: 0,
      pendingTechnicalDatumCount: 2,
      structuralCalculationStatus: CURRENT_STRUCTURAL_CALCULATION_STATUS,
    });
    expect(CURRENT_STRUCTURAL_CALCULATION_STATUS).toBe('motor_no_implementado');
  });

  test('no permite marcar verificado un dato sin fabricante, edición, huella y revisión', () => {
    const invalid = { ...technicalDatumRecords[0], verification: 'dato_fabricante_verificado' };
    expect(() => validateTechnicalDatumRecords([invalid], [sourcePath])).toThrow(/falta procedencia/i);
    expect(isManufacturerDatumVerified(invalid as TechnicalDatumRecord, [sourcePath])).toBe(false);
  });

  test('acepta como trazable solo un registro completo y ligado a una ruta inventariada', () => {
    const record = verifiedFixture();
    expect(isManufacturerDatumVerified(record, [sourcePath])).toBe(true);
    expect(validateTechnicalDatumRecords([record], [sourcePath])).toEqual([record]);
    expect(() => validateTechnicalDatumRecords([record], [])).toThrow(/no existe en el inventario/i);
  });

  test('rechaza rutas duplicadas y totales de manifiesto incoherentes', () => {
    expect(() => summarizeTechnicalRegistry({ sourceCount: 2, sources: [manifest.sources[0], manifest.sources[0]] })).toThrow(/rutas duplicadas/i);
    expect(() => summarizeTechnicalRegistry({ sourceCount: 3, sources: manifest.sources })).toThrow(/no coincide/i);
  });
});
