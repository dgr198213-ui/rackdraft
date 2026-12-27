import { describe, expect, test } from 'vitest';
import { engineeringCatalog } from '../src/core/engineering-systems';

describe('familias del catálogo de ingeniería', () => {
  test('incluye las nueve familias previas y la estantería móvil IM-55 del ZIP', () => {
    expect(engineeringCatalog.map(system => system.id)).toEqual([
      'convencional', 'compacta', 'pushback', 'dinamica', 'shuttle',
      'autoportante', 'cantilever', 'media', 'ligera', 'movil',
    ]);
    expect(engineeringCatalog.at(-1)).toMatchObject({
      code: 'ALM-10',
      category: 'archivo',
      name: 'Estantería móvil de archivo',
      sourceDocument: 'IMPEX IM-55 MÓVILES · revisión septiembre 2004 · pp. 3, 10, 15, 17 y 19 · NORMATIVA.zip',
      defaults: { L: 1219, H: null, P: 400, N: 6, M: 2, Q: null, unit: 'archivo' },
      density: null,
      selectivity: null,
    });
  });

  test('conserva las cargas IM-55 como notas documentales, no como carga aplicada a Q', () => {
    const mobile = engineeringCatalog.find(system => system.id === 'movil');
    expect(mobile?.defaults.Q).toBeNull();
    expect(mobile?.defaults.H).toBeNull();
    expect(mobile?.sourceNotes?.map(note => note.pages)).toEqual(['pp. 3, 15 y 17', 'p. 17', 'p. 3', 'pp. 15 y 19']);
    const notes = mobile?.sourceNotes?.map(note => note.text).join(' ');
    expect(notes).toMatch(/180 kg\/bandeja/);
    expect(notes).toMatch(/70 kg para carga pequeña/);
    expect(notes).toMatch(/120\/150 kg para normal/);
    expect(notes).toMatch(/70\/200 kg/);
    expect(notes).toMatch(/2\.000 kg por tramo/);
    expect(notes).toMatch(/3\.000 kg de carga/);
    expect(notes).toMatch(/6\.000 kg/);
    expect(notes).toMatch(/1\.981 mm/);
  });
});
