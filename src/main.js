import { unitsAcross } from './core/rules';
import { PX_PER_MM, rowLengthMm, rowDepthMm } from './core/model';
import { totalQuantities } from './core/bom';
import { escapeDxf, dxfStart } from './core/dxf';
import { planView, elevationView, profileView, outsideRoom, defaultLevels, levelsFit, bounds, toSvg, toDxf } from './core/drawing';
import { offerSheetSvg, sheetSvg } from './core/sheet';
import { parseCatalog, bracingTotals } from './core/catalog';
import { parseProject, serialize, cleanText, cleanDescription, DEFAULT_NAME, emptyMeta } from './core/project';
import { buildTechnicalSummary } from './core/technical-report';
import { engineeringCatalog, engineeringSystemNames } from './core/engineering-systems';
import { defaultFamilyParams, systemFamilyFields, validateFamilyParams } from './core/system-parameters';
import { estimateEngineeringLoad } from './core/engineering-estimates';
import { familyLoadReferencesFor } from './core/family-load-references';
import { summarizeTechnicalRegistry, technicalDatumRecords } from './core/technical-data-registry';
import { renderTechnicalReportHtml, buildTechnicalReportDocx } from './core/technical-report-export';
import technicalSources from './data/technical-sources.json';
import './style.css';

const svgNS = 'http://www.w3.org/2000/svg';
// Tamaño en pantalla derivado siempre de las medidas en mm.
function sizeItem(c) {
  if (c.type === 'rack') {
    c.w = rowLengthMm({ bays: c.bays, bayClearMm: c.lengthMm }) * PX_PER_MM;
    c.h = rowDepthMm(c) * PX_PER_MM;
  } else if (c.type === 'aisle') {
    c.w = c.lengthMm * PX_PER_MM;
    c.h = (c.aisleWidthMm ?? c.depthMm) * PX_PER_MM;
  }
  if (c.rotated && (c.type === 'rack' || c.type === 'aisle')) [c.w, c.h] = [c.h, c.w];
  return c;
}
const layerNames = {
  estructura: 'Estructura',
  cotas: 'Cotas',
  circulacion: 'Circulación',
  seguridad: 'Seguridad',
  anotaciones: 'Anotaciones',
};

function defaultEngineering() {
  return {
    systemId: 'convencional', category: 'todos', view: 'triple',
    params: { L: 2700, H: 7500, P: 1100, N: 4, M: 4, Q: 1000, unit: 'europalet', equip: 'retractil', layout: 'doble' },
    layers: { steel: true, dims: true, loads: true, equip: true, safety: true, grid: true },
  };
}

let projectName = DEFAULT_NAME;
let meta = emptyMeta();
let lastSaved = '';
let autosaveEnabled = true;
const state = {
  activeTool: 'select',
  selectedId: 'rack-a',
  activeLayer: 'estructura',
  hiddenLayers: {},
  view: 'Planta',
  zoom: 100,
  grid: true,
  snap: true,
  layersOpen: false,
  components: [
    { id: 'rack-a', type: 'rack', code: 'R-01', x: 120, y: 150, w: 1, h: 1, bays: 3, backToBack: false, systemType: 'convencional', lengthMm: 2700, depthMm: 1100, heightMm: 4200, levels: 3, loadPerLevelKg: null, load: 'Carga admisible pendiente', color: '#d18a3e', layer: 'estructura', label: 'Alineación rack' },
    { id: 'rack-b', type: 'rack', code: 'R-02', x: 120, y: 405, w: 1, h: 1, bays: 3, backToBack: false, systemType: 'convencional', lengthMm: 2700, depthMm: 1100, heightMm: 4200, levels: 3, loadPerLevelKg: null, load: 'Carga admisible pendiente', color: '#d18a3e', layer: 'estructura', label: 'Alineación rack' },
    { id: 'rack-c', type: 'rack', code: 'R-03', x: 600, y: 150, w: 1, h: 1, bays: 3, backToBack: false, systemType: 'convencional', lengthMm: 2340, depthMm: 1100, heightMm: 4200, levels: 3, loadPerLevelKg: null, load: 'Carga admisible pendiente', color: '#d18a3e', layer: 'estructura', label: 'Alineación rack' },
    { id: 'rack-d', type: 'rack', code: 'R-04', x: 600, y: 405, w: 1, h: 1, bays: 3, backToBack: false, systemType: 'convencional', lengthMm: 2340, depthMm: 1100, heightMm: 4200, levels: 3, loadPerLevelKg: null, load: 'Carga admisible pendiente', color: '#d18a3e', layer: 'estructura', label: 'Alineación rack' },
    { id: 'aisle-a', type: 'aisle', code: 'PA-01', x: 120, y: 225, w: 1, h: 1, lengthMm: 8370, depthMm: 3200, aisleWidthMm: 3200, levels: 1, color: '#5bc0be', layer: 'circulacion', label: 'Pasillo de maniobra' },
    { id: 'dock', type: 'dock', code: 'M-01', x: 1040, y: 160, w: 60, h: 70, levels: 1, load: 'Carga / descarga', color: '#5bc0be', layer: 'circulacion', label: 'Muelle de carga' },
    { id: 'guard', type: 'guard', code: 'P-01', x: 1040, y: 340, w: 40, h: 30, levels: 1, load: 'Protección', color: '#e0b24d', layer: 'seguridad', label: 'Protección de esquina' },
  ],
  dragging: null,
  engineering: defaultEngineering(),
};

const history = { undo: [], redo: [], limit: 50 };
let propertyEditSnapshot = null;
let inspectorFamilyType = 'convencional';

const app = document.querySelector('#app');
app.innerHTML = `
  <div class="app-shell">
    <header class="topbar">
      <div class="brand-block">
        <div class="brand-mark"><span>R</span><i></i><span>D</span></div>
        <div><div class="brand-name">Rack<span>Draft</span></div><div class="brand-sub">almacenaje / ingeniería</div></div>
      </div>
      <div class="project-meta"><span class="status-dot"></span><span>PROYECTO ACTIVO</span><input id="projectName" class="project-name" aria-label="Nombre del proyecto" maxlength="120" /><small id="saveStatus">Sin cambios</small></div>
      <div class="top-actions"><button class="icon-btn" data-action="undo" title="Deshacer">↶</button><button class="icon-btn" data-action="redo" title="Rehacer">↷</button><span class="divider"></span><button class="top-btn" data-action="save"><span class="save-glyph">▣</span> Guardar</button><button class="top-btn primary" data-action="export">Exportar <span>↗</span></button><div class="avatar">DG</div></div>
    </header>
    <div class="workspace">
      <aside class="left-rail">
        <div class="rail-section-label">HERRAMIENTAS</div>
        <button class="rail-btn active" data-tool="select" title="Seleccionar"><span class="rail-icon cursor-icon">⌁</span><span>Selección</span><kbd>V</kbd></button>
        <button class="rail-btn" data-tool="rack" title="Insertar rack"><span class="rail-icon rack-icon">▤</span><span>Estantería</span></button>
        <button class="rail-btn" data-tool="aisle" title="Dibujar pasillo"><span class="rail-icon aisle-icon">⇆</span><span>Pasillo</span></button>
        <button class="rail-btn" data-tool="dock" title="Insertar muelle"><span class="rail-icon">⇥</span><span>Muelle</span></button>
        <button class="rail-btn" data-tool="guard" title="Insertar protección"><span class="rail-icon">▣</span><span>Protección</span></button>
        <button class="rail-btn" data-tool="dimension" title="Cota"><span class="rail-icon dimension-icon">↔</span><span>Cota</span><kbd>D</kbd></button>
        <button class="rail-btn" data-tool="annotation" title="Anotación"><span class="rail-icon">T</span><span>Nota</span><kbd>N</kbd></button>
        <div class="rail-separator"></div>
        <button class="rail-btn" data-action="engineering" title="Ingeniería"><span class="rail-icon">⌬</span><span>Ingeniería</span></button><button class="rail-btn" data-action="layers" title="Capas"><span class="rail-icon">◫</span><span>Capas</span></button><button class="rail-btn" data-action="inspector" title="Mostrar inspector"><span class="rail-icon">▥</span><span>Inspector</span></button>
        <button class="rail-btn" data-action="legend" title="Leyenda"><span class="rail-icon">☷</span><span>Leyenda</span></button>
        <div class="rail-spacer"></div>
        <button class="rail-btn compact" data-action="help" title="Ayuda"><span class="rail-icon">?</span><span>Ayuda</span></button>
        <div class="sync-status" title="Los cambios se guardan en este dispositivo; no se sincronizan en la nube"><span class="sync-dot"></span><span>Local</span></div>
      </aside>
      <main class="canvas-zone">
        <div class="canvas-header">
          <div class="view-tabs"><button class="view-tab active" data-view="Planta">01&nbsp;&nbsp; Planta</button><button class="view-tab" data-view="Alzado">02&nbsp;&nbsp; Alzado</button><button class="view-tab" data-view="Perfil">03&nbsp;&nbsp; Perfil</button></div>
          <div class="room-tools">Nave <input id="roomLength" type="number" min="1" step="0.5" aria-label="Largo de la nave en metros" /> × <input id="roomWidth" type="number" min="1" step="0.5" aria-label="Ancho de la nave en metros" /> m <span id="roomStatus"></span></div><div class="canvas-tools"><button class="mini-btn" data-action="fit">Ajustar</button><span class="tiny-divider"></span><button class="zoom-btn" data-action="zoom-out">−</button><span class="zoom-value">100%</span><button class="zoom-btn" data-action="zoom-in">+</button><span class="tiny-divider"></span><button class="mini-btn grid-switch active" data-action="grid">▦ Rejilla</button><button class="mini-btn snap-switch active" data-action="snap">⌁ Snap</button></div>
        </div>
        <div class="canvas-wrap" id="canvasWrap">
          <svg id="drawingCanvas" viewBox="0 0 1200 640" role="img" aria-label="Plano técnico de almacenaje industrial">
            <defs>
              <pattern id="smallGrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="#2c3b43" stroke-width="0.65" opacity="0.65"/></pattern>
              <pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse"><rect width="100" height="100" fill="url(#smallGrid)"/><path d="M 100 0 L 0 0 0 100" fill="none" stroke="#435057" stroke-width="1" opacity="0.7"/></pattern>
              <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line y1="0" y2="8" stroke="#e0b24d" stroke-width="1" opacity=".5"/></pattern>
              <filter id="glow"><feGaussianBlur stdDeviation="4" result="coloredBlur"/><feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
            </defs>
            <rect class="canvas-bg" x="0" y="0" width="1200" height="640" fill="#172329"/>
            <rect class="grid-layer" x="0" y="0" width="1200" height="640" fill="url(#grid)"/>
            <g class="axis-labels"><text x="20" y="28">N ↑</text><text x="1125" y="620">E →</text></g>

            <g class="zone-labels"><text x="92" y="101">ZONA DE ALMACENAJE · PALETIZACIÓN CONVENCIONAL</text></g>
            <g id="aisles-layer"></g>
            <g id="dimensions-layer"></g>
            <g id="components-layer"></g>
            <g id="annotations-layer"></g>
            <g id="cursor-crosshair" opacity="0"><path d="M0 0 H1200 M0 0 V640"/></g>
          </svg>
          <div class="canvas-hint">Selecciona un elemento o elige una herramienta para empezar <span>·</span> <b>⌘ S</b> guardar</div>
        </div>
        <div class="canvas-footer"><div class="footer-stat"><span class="footer-icon">⌗</span><span>Coordenadas</span><strong id="coords">X 4.20 m&nbsp;&nbsp; Y 2.75 m</strong></div><div class="footer-stat"><span class="footer-icon">◉</span><span>Elementos</span><strong id="element-count">6 componentes</strong></div><div class="footer-stat"><span class="footer-icon">⌁</span><span>Snap activo</span><strong>100 mm</strong></div><div class="footer-spacer"></div><div class="footer-norm"><span class="amber">PRELIMINAR</span> · Pendiente de revisión de ingeniería</div></div>
      </main>
      <aside class="inspector">
        <div class="inspector-head"><div><span class="eyebrow">INSPECTOR</span><h2>Propiedades</h2></div><button class="close-inspector" data-action="close-inspector" aria-label="Cerrar inspector">×</button></div>
        <div class="selection-card"><div class="selection-symbol rack-symbol">▤</div><div><span class="eyebrow amber">SELECCIONADO</span><strong id="selected-name">Alineación rack</strong><span id="selected-code" class="mono muted">R-01 · Estructura</span></div></div>
        <div class="inspector-scroll">
          <section class="form-section"><div class="section-title">Identificación</div><label>Identificador<input id="prop-code" value="R-01" /></label><label>Descripción<input id="prop-label" value="Alineación rack" /></label></section>
          <section class="form-section"><div class="section-title">Geometría</div><label id="system-family-label">Familia de almacenaje<select id="prop-system">${engineeringCatalog.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}</select></label><div id="family-fields" class="family-fields"></div><div class="field-grid"><label>Longitud L<input id="prop-length" type="number" min="900" max="15000" step="50" value="2700" /><em>mm</em></label><label>Módulos<input id="prop-bays" type="number" min="1" max="100" step="1" value="1" /><em>uds</em></label><label>Doble fila<input id="prop-double" type="checkbox" /></label><label>Girado 90°<input id="prop-rotated" type="checkbox" /></label><label>Cota 1er nivel<input id="prop-first" type="number" min="100" step="50" /><em>mm</em></label><label>Paso niveles<input id="prop-pitch" type="number" min="100" step="50" /><em>mm</em></label><label>Profundidad D<input id="prop-depth" type="number" min="400" max="10000" step="50" value="1100" /><em>mm</em></label><label>Niveles<input id="prop-levels" type="number" min="1" max="20" step="1" value="3" /><em>uds</em></label><label>Altura total<input id="prop-height" type="number" min="100" max="35000" step="100" value="4200" /><em>mm</em></label></div><div class="hint-line">Dimensiones preliminares · <span>verificar con fabricante</span></div></section>
          <section class="form-section"><div class="section-title">Prestaciones</div><label>Carga declarada por nivel<div class="input-with-suffix"><input id="prop-load" type="number" min="0" max="100000" step="50" placeholder="Sin dato" /><span>kg</span></div></label><small class="muted">No representa carga admisible del rack.</small><label>Material<span class="select-like">Pendiente de fabricante</span></label></section>
          <section class="form-section"><div class="section-title">Capa y representación</div><label>Capa<span class="select-like"><span class="layer-dot structure"></span>Estructura</span></label><label>Color<div class="color-row"><input id="prop-color" type="color" aria-label="Color del elemento" value="#d18a3e" /><span id="prop-color-value" class="mono">#D18A3E</span></div></label></section>
          <section class="notes-section"><div class="section-title">Notas técnicas</div><textarea id="prop-notes">Anteproyecto. Cargas admisibles, masa, perfiles, anclajes y holguras pendientes de fabricante e ingeniería.</textarea></section>
        </div>
        <div class="inspector-actions"><button class="danger-btn" data-action="delete">Eliminar</button><button class="apply-btn" data-action="apply">Aplicar cambios <span>↵</span></button></div>
      </aside>
    </div>
    <div class="layers-panel hidden" id="layersPanel"><div class="panel-title"><span>Capas del plano</span><button data-action="layers">×</button></div><div class="layers-list">${Object.entries(layerNames).map(([key,name],i)=>`<button type="button" class="layer-row" data-toggle-layer="${key}" aria-pressed="true"><span class="layer-visibility">◉</span><span class="layer-color layer-${key}"></span><span>${name}</span><span class="layer-count">${state.components.filter(c=>c.layer===key).length}</span></button>`).join('')}</div></div>
    <div class="export-modal hidden" id="exportModal" role="dialog" aria-modal="true" aria-labelledby="exportTitle">
      <div class="export-card">
        <div class="export-head"><div><span class="eyebrow amber">DOCUMENTACIÓN</span><h2 id="exportTitle">Exportar proyecto</h2><p>Genera entregables con escala, cotas y lista de materiales.</p></div><button class="close-inspector" data-action="close-export">×</button></div>
        <div class="export-summary"><div><span class="export-number" id="export-component-count">6</span><span>componentes en plano</span></div><div><span class="export-number" id="export-bom-count">3</span><span>familias en BOM</span></div><div><span class="export-number" id="export-scale-summary">Auto</span><span>escala de impresión</span></div></div>
        <div class="export-section-title">PLANO TÉCNICO</div>
        <div class="export-options"><button class="export-option" data-action="export-plan-pdf"><span class="file-icon pdf">PDF</span><span><strong>Plano completo</strong><small>Imprimir / guardar como PDF</small></span><span class="arrow">↗</span></button><button class="export-option" data-action="export-plan-dxf"><span class="file-icon dxf">DXF</span><span><strong>Plano CAD</strong><small>Geometría compatible con AutoCAD</small></span><span class="arrow">↓</span></button></div>
        <div class="export-section-title">LISTA DE MATERIALES · BOM</div>
        <div class="catalog-load"><div class="export-section-title">MEMORIA TÉCNICA Y FUENTES</div><div class="export-options"><button class="export-option" data-action="export-tech-report"><span class="file-icon pdf">PDF</span><span><strong>Memoria técnica preliminar</strong><small>Demanda estimada por nivel, referencias condicionadas, BOM y pendientes; sin precios</small></span><span class="arrow">↗</span></button><button class="export-option" data-action="export-source-inventory"><span class="file-icon dxf">JSON</span><span><strong>Inventario de fuentes</strong><small>52 documentos de referencia; estados sin verificar</small></span><span class="arrow">↓</span></button></div><details class="source-details"><summary>Ver registro de fuentes</summary><div id="sourceRegistryList"></div></details><div class="export-section-title">CAJETÍN EDITABLE · A3</div><div class="catalog-load title-block-fields"><label>Título del plano<input id="metaSheetTitle" placeholder="Automático según vista" maxlength="70" /></label><label>Cliente<input id="metaClient" placeholder="Cliente" maxlength="60" /></label><label>Responsable<input id="metaAuthor" placeholder="Técnico responsable" maxlength="60" /></label><label>Revisión<input id="metaRevision" placeholder="Revisión" maxlength="20" /></label><label>Tolerancias<input id="metaTolerance" placeholder="Sin definir" maxlength="30" /></label><label>Escala de impresión<select id="metaScale"><option value="">Ajuste automático</option><option value="20">1:20</option><option value="50">1:50</option><option value="100">1:100</option><option value="200">1:200</option><option value="500">1:500</option><option value="1000">1:1000</option><option value="2000">1:2000</option></select></label><small>La escala manual se respeta; si la geometría no cabe en A3, se avisa sin sustituirla.</small></div>
        <div class="catalog-load"><button type="button" data-action="export-project">Descargar copia del proyecto</button> <label>Abrir copia <input type="file" id="projectFile" accept="application/json,.json" /></label></div>
        <label class="catalog-load">Catálogo JSON trazable (fabricante, familia/modelo, documento, edición y página/tabla obligatorios) <input type="file" id="catalogFile" accept="application/json,.json" /></label>
        <div class="bom-preview" id="bomPreview"></div>
        <div class="export-options"><button class="export-option" data-action="export-bom-pdf"><span class="file-icon pdf">PDF</span><span><strong>Lista de materiales</strong><small>Cuadro BOM con cantidades y especificaciones</small></span><span class="arrow">↗</span></button><button class="export-option" data-action="export-bom-dxf"><span class="file-icon dxf">DXF</span><span><strong>BOM anotada</strong><small>Tabla técnica como entidades TEXT</small></span><span class="arrow">↓</span></button></div>
        <div class="export-options"><button class="export-option" data-action="export-tech-word"><span class="file-icon docx">DOCX</span><span><strong>Memoria técnica Word</strong><small>Editable en Word; misma estimación y fuentes que el PDF</small></span><span class="arrow">↓</span></button></div>
        <div class="export-foot"><span class="amber">ANTEPROYECTO</span> · Sin precios · capacidades, pesos y cumplimiento pendientes de verificación</div>
      </div>
    </div>
    <div class="engineering-modal hidden" id="engineeringModal" role="dialog" aria-modal="true" aria-labelledby="engineeringTitle">
      <div class="engineering-card">
        <div class="engineering-head"><div><span class="eyebrow amber">PREDIMENSIONADO PRELIMINAR</span><h2 id="engineeringTitle">Sistemas de almacenaje y racks</h2><p>Elige una familia y define geometría. Las capacidades y holguras requieren fuente y revisión de ingeniería.</p></div><button class="close-inspector" data-action="close-engineering">×</button></div>
        <div class="engineering-body">
          <div class="catalog-toolbar"><div class="catalog-filters"><button class="catalog-filter active" data-eng-category="todos">Todos <span>10</span></button><button class="catalog-filter" data-eng-category="paletizacion">Paletización</button><button class="catalog-filter" data-eng-category="automatizado">Automatizados</button><button class="catalog-filter" data-eng-category="picking">Picking</button></div><span class="mono muted" id="eng-system-code">ALM-01 · FIFO / Selectivo</span></div>
          <div class="system-catalog" id="systemCatalog"></div>
          <div class="engineering-workbench">
            <section class="engineering-controls"><div class="eng-section-head"><span class="eyebrow">ESCENARIOS TIPO</span><span class="mono muted" id="eng-system-summary"></span></div><div class="preset-grid" id="presetGrid"></div><div class="eng-section-head"><span class="eyebrow">GEOMETRÍA Y CARGA</span><span class="mono muted">mm / kg</span></div><div class="eng-fields"><label>Longitud L<input type="number" data-eng-param="L" min="900" step="50"><em>mm</em></label><label>Altura H<input type="number" data-eng-param="H" min="1800" step="100"><em>mm</em></label><label>Profundidad P<input type="number" data-eng-param="P" min="400" step="50"><em>mm</em></label><label>Niveles N<input type="number" data-eng-param="N" min="2" step="1"><em>uds</em></label><label>Módulos M<input type="number" data-eng-param="M" min="1" step="1"><em>uds</em></label><label>Masa mercancía declarada Q<input type="number" data-eng-param="Q" min="0" step="10" placeholder="Sin dato"><em>kg</em></label></div><label class="eng-select-label">Unidad de carga<select data-eng-param="unit"><option value="europalet">Europalet EPAL · 800 × 1200</option><option value="industrial">Palet industrial · 1000 × 1200</option><option value="caja_euro">Caja Eurobox · 600 × 400</option><option value="carga_larga">Perfil / haz largo</option></select></label><label class="eng-select-label">Equipo y gálibo<select data-eng-param="equip"><option value="contrapesada">Carretilla contrapesada · gálibo pendiente</option><option value="retractil">Carretilla retráctil · gálibo pendiente</option><option value="trilateral">Trilateral VNA · gálibo pendiente</option><option value="transelevador">Transelevador AS/RS · gálibo pendiente</option><option value="manual">Operario / carro · gálibo pendiente</option></select></label><label class="eng-select-label">Disposición<select data-eng-param="layout"><option value="doble">Doble / bloque enfrentado</option><option value="simple">Simple / adosada a muro</option></select></label></section>
            <section class="engineering-results"><div class="eng-kpis"><div><span>POSICIONES ESTIMADAS</span><strong id="eng-capacity">—</strong><small>según geometría del escenario</small></div><div><span>LINEAL</span><strong id="eng-linear">—</strong><small id="eng-linear-sub">m · pasillo —</small></div><div><span>DENSIDAD</span><strong id="eng-density">—</strong><small>pendiente de layout verificado</small></div><div><span>MERCANCÍA TOTAL</span><strong id="eng-load">—</strong><small>demanda geométrica, no capacidad</small></div></div><div class="load-estimate-card"><div><span>DEMANDA SOLICITADA POR NIVEL</span><strong id="eng-level-load">Pendiente</strong><small id="eng-level-load-formula"></small></div><div><span>REFERENCIA DOCUMENTAL (NO VALIDADA)</span><strong id="eng-max-level">Pendiente de fuente compatible</strong><small id="eng-max-level-note">No equivale a capacidad admisible</small></div><p id="eng-estimate-note"></p></div><div class="eng-result-head"><div><span class="eyebrow">ESTADO DE CÁLCULO</span><strong id="eng-compliance">—</strong></div><span class="mono muted">Estimaciones preliminares; sin aprobación técnica</span></div><div class="norm-list" id="engNormList"></div><div class="layer-toggles"><span class="eyebrow">CAPAS DE LA LÁMINA</span><div><label><input type="checkbox" data-eng-layer="steel" checked> Estructura</label><label><input type="checkbox" data-eng-layer="dims" checked> Cotas</label><label><input type="checkbox" data-eng-layer="loads" checked> Cargas</label><label><input type="checkbox" data-eng-layer="equip" checked> Gálibo</label><label><input type="checkbox" data-eng-layer="safety" checked> Seguridad</label></div></div></section>
          </div>
        </div>
        <div class="engineering-foot"><span><span class="amber">ANTEPROYECTO</span> · Ningún resultado equivale a capacidad admisible o conformidad normativa.</span><button class="apply-engineering" data-action="apply-engineering">Elegir y dibujar familia <span>↗</span></button></div>
      </div>
    </div>
    <div class="toast" id="toast"></div>
  </div>
`;

const titleBlockFields = document.querySelector('.title-block-fields');
const systemDescriptionLabel = document.createElement('label');
systemDescriptionLabel.className = 'description-field';
systemDescriptionLabel.append('Descripción adicional del sistema');
const systemDescriptionInput = document.createElement('textarea');
systemDescriptionInput.id = 'metaSystemDescription';
systemDescriptionInput.maxLength = 1200;
systemDescriptionInput.placeholder = 'Opcional · se añadirá a la descripción generada con los datos del escenario';
systemDescriptionLabel.append(systemDescriptionInput);
const systemDescriptionHelp = document.createElement('small');
systemDescriptionHelp.className = 'description-help';
systemDescriptionHelp.textContent = 'El texto se guarda en el proyecto y aparece en la memoria PDF y Word.';
const scaleHelp = titleBlockFields.querySelector('small');
titleBlockFields.insertBefore(systemDescriptionLabel, scaleHelp);
titleBlockFields.insertBefore(systemDescriptionHelp, scaleHelp);

const svg = document.querySelector('#drawingCanvas');
const componentsLayer = document.querySelector('#components-layer');
const toast = document.querySelector('#toast');

function loadSavedProject() {
  try {
    const saved = localStorage.getItem('rackdraft-project-v2') ?? localStorage.getItem('rackdraft-project');
    if (!saved) return;
    const { components, migrated, name, meta: savedMeta, engineering } = parseProject(saved);
    projectName = name;
    meta = savedMeta;
    state.engineering = engineering ?? defaultEngineering();
    state.components = components.map(sizeItem);
    state.selectedId = state.components[0]?.id;
    if (migrated) setTimeout(() => showToast('Proyecto antiguo convertido: revisa módulos y carga de cada fila'), 300);
  } catch (error) {
    autosaveEnabled = false; // no sobrescribir un guardado que no se ha podido leer
    setTimeout(() => showToast(`No se pudo cargar el proyecto guardado: ${error.message}`), 300);
  }
}

function saveProject(silent = false) {
  try {
    const text = serialize(state.components, projectName, meta, state.engineering);
    localStorage.setItem('rackdraft-project-v2', text);
    lastSaved = text;
    autosaveEnabled = true;
    document.querySelector('#saveStatus').textContent = `Guardado a las ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
    if (silent !== true) showToast('Proyecto guardado localmente');
  } catch (error) {
    showToast(`No se pudo guardar el proyecto: ${error.message}`);
  }
}

function fillMetaInputs() {
  document.querySelector('#roomLength').value = meta.room ? meta.room.lengthMm / 1000 : '';
  document.querySelector('#roomWidth').value = meta.room ? meta.room.widthMm / 1000 : '';
  document.querySelector('#metaClient').value = meta.client;
  document.querySelector('#metaRevision').value = meta.revision;
  document.querySelector('#metaTolerance').value = meta.tolerance;
  document.querySelector('#metaSheetTitle').value = meta.sheetTitle;
  document.querySelector('#metaAuthor').value = meta.author;
  document.querySelector('#metaScale').value = meta.scale == null ? '' : String(meta.scale);
  document.querySelector('#metaSystemDescription').value = meta.systemDescription;
}

function autosave() {
  if (autosaveEnabled && !state.dragging && serialize(state.components, projectName, meta, state.engineering) !== lastSaved) saveProject(true);
}

function exportProjectFile() {
  const slug = projectName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'proyecto';
  downloadFile(`${slug}.rackdraft.json`, serialize(state.components, projectName, meta, state.engineering), 'application/json');
  showToast('Copia del proyecto descargada');
}

async function importProjectFile(input) {
  const file = input.files?.[0];
  if (!file) return;
  try {
    const { components, name, meta: fileMeta, engineering } = parseProject(await file.text());
    recordHistory();
    projectName = name;
    meta = fileMeta;
    state.engineering = engineering ?? defaultEngineering();
    fillMetaInputs();
    document.querySelector('#projectName').value = name;
    state.components = components.map(sizeItem);
    state.selectedId = state.components[0]?.id ?? null;
    renderComponents();
    selectComponent(state.selectedId);
    updateComponentCount();
    refreshExportModal();
    renderEngineeringPanel();
    autosaveEnabled = true;
    showToast(`Proyecto abierto: ${name}`);
  } catch (error) {
    showToast(`No se pudo abrir el archivo: ${error.message}`);
  }
  input.value = '';
}

function snapshotComponents() {
  return JSON.stringify(state.components);
}

function updateHistoryButtons() {
  const undoButton = document.querySelector('[data-action="undo"]');
  const redoButton = document.querySelector('[data-action="redo"]');
  if (undoButton) undoButton.disabled = history.undo.length === 0;
  if (redoButton) redoButton.disabled = history.redo.length === 0;
}

function recordHistory(snapshot = snapshotComponents()) {
  history.undo.push(snapshot);
  if (history.undo.length > history.limit) history.undo.shift();
  history.redo.length = 0;
  updateHistoryButtons();
}

function updateComponentCount() {
  const count = state.components.length;
  document.querySelector('#element-count').textContent = `${count} ${count === 1 ? 'componente' : 'componentes'}`;
}

function restoreComponents(snapshot) {
  state.components = JSON.parse(snapshot);
  if (!state.components.some(c => c.id === state.selectedId)) {
    state.selectedId = state.components[0]?.id ?? null;
  }
  renderComponents();
  if (state.selectedId) selectComponent(state.selectedId);
  updateComponentCount();
}

function undo() {
  if (!history.undo.length) return;
  history.redo.push(snapshotComponents());
  restoreComponents(history.undo.pop());
  updateHistoryButtons();
  showToast('Último cambio deshecho');
}

function redo() {
  if (!history.redo.length) return;
  history.undo.push(snapshotComponents());
  restoreComponents(history.redo.pop());
  updateHistoryButtons();
  showToast('Cambio rehecho');
}

function componentDimensions(c) {
  const loadValue = typeof c.loadPerLevelKg === 'number' && Number.isFinite(c.loadPerLevelKg) && c.loadPerLevelKg > 0
    ? c.loadPerLevelKg
    : null;
  return {
    lengthMm: Number.isFinite(Number(c.lengthMm)) ? Number(c.lengthMm) : Math.round(c.w / PX_PER_MM),
    depthMm: c.type === 'aisle' && Number.isFinite(Number(c.aisleWidthMm)) ? Number(c.aisleWidthMm) : Number.isFinite(Number(c.depthMm)) ? Number(c.depthMm) : Math.round(c.h / PX_PER_MM),
    heightMm: typeof c.heightMm === 'number' && Number.isFinite(c.heightMm) ? c.heightMm : (c.type === 'rack' ? 4200 : Math.round(c.h * 12.8)),
    loadPerLevelKg: loadValue,
  };
}

const engUnits = { europalet:{w:800,d:1200,h:1450}, industrial:{w:1000,d:1200,h:1500}, caja_euro:{w:600,d:400,h:320}, carga_larga:{w:320,d:320,h:280}, archivo:{w:0,d:0,h:0} };
const engEquip = { contrapesada:{name:'Contrapesada',ast:3450,maxH:9500}, retractil:{name:'Retráctil',ast:2850,maxH:13000}, trilateral:{name:'Trilateral VNA',ast:1750,maxH:16000}, transelevador:{name:'Transelevador AS/RS',ast:1550,maxH:35000}, manual:{name:'Operario / carro',ast:1200,maxH:3200} };

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function selected() { return state.components.find(c => c.id === state.selectedId); }
function esc(text) { return String(text).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[ch])); }

const mm = px => Math.round(px / PX_PER_MM);
function planItems() {
  return state.components.map(c => ({ type: c.type, code: c.code, label: c.label, xMm: mm(c.x), yMm: mm(c.y), wMm: mm(c.w), hMm: mm(c.h), rotated: c.rotated === true,
    bays: c.bays, bayClearMm: c.lengthMm, depthMm: c.depthMm, backToBack: c.backToBack }));
}
function drawRow(c) {
  const d = componentDimensions(c), auto = defaultLevels(d.heightMm, c.levels);
  return { code: c.code, systemType: c.systemType, bays: c.bays, bayClearMm: d.lengthMm, depthMm: d.depthMm, levels: c.levels, backToBack: c.backToBack === true,
    heightMm: d.heightMm, firstLevelMm: c.firstLevelMm ?? auto.firstLevelMm, levelPitchMm: c.levelPitchMm ?? auto.levelPitchMm };
}
// Alzado y perfil muestran el rack seleccionado o, si no lo hay, el primero.
const viewRack = () => (selected()?.type === 'rack' ? selected() : state.components.find(c => c.type === 'rack'));
function currentPrims() {
  if (state.view === 'Planta') return planView(planItems(), meta.room);
  const rack = viewRack();
  if (!rack) return [];
  return state.view === 'Alzado' ? elevationView(drawRow(rack)) : profileView(drawRow(rack));
}
function componentViewBox(c) {
  return { x: c.x, y: c.y, w: c.w, h: c.h };
}

function componentMarkup(c) {
  if (c.rotated && (c.type === 'rack' || c.type === 'aisle')) {
    const flat = flatMarkup({ ...c, rotated: false, x: 0, y: 0, w: c.h, h: c.w });
    return `<g transform="translate(${c.x + c.w} ${c.y}) rotate(90)">${flat}</g>`;
  }
  return flatMarkup(c);
}
function flatMarkup(c) {
  const selectedClass = c.id === state.selectedId ? ' selected' : '';
  if (c.type === 'aisle') {
    const box = componentViewBox(c), dimensions = componentDimensions(c), midY = box.y + box.h / 2;
    return `<g class="component aisle-component${selectedClass}" data-id="${c.id}" tabindex="0"><title>${esc(c.code)} · ${esc(c.label)} · ${dimensions.lengthMm} × ${dimensions.depthMm} mm</title><rect class="component-hit" x="${box.x - 7}" y="${box.y - 7}" width="${box.w + 14}" height="${box.h + 14}"/><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="2" fill="rgba(91,192,190,.11)" stroke="#5bc0be" stroke-width="1.5" stroke-dasharray="6 4"/><path d="M${box.x + 8} ${midY} H${box.x + box.w - 8}" stroke="#5bc0be" stroke-width="1" stroke-dasharray="12 6"/><text x="${box.x + box.w / 2}" y="${midY + 4}" text-anchor="middle" fill="#8bd5d0" font-family="monospace" font-size="10">${esc(c.label.toUpperCase())} · ${dimensions.depthMm.toLocaleString('es-ES')} mm</text><text x="${box.x + 6}" y="${box.y - 6}" fill="#e9b15d" font-family="monospace" font-size="9">${esc(c.code)}</text>${c.id === state.selectedId ? `<rect class="selection-box" x="${box.x - 3}" y="${box.y - 3}" width="${box.w + 6}" height="${box.h + 6}"/>` : ''}</g>`;
  }
  if (c.type === 'annotation') {
    const box = componentViewBox(c), cx = box.x + 9, cy = box.y + 10;
    return `<g class="component annotation-component${selectedClass}" data-id="${c.id}" tabindex="0"><title>${esc(c.code)} · ${esc(c.label)}</title><rect class="component-hit" x="${box.x - 8}" y="${box.y - 8}" width="${Math.max(150, box.w + 16)}" height="${Math.max(32, box.h + 16)}"/><circle cx="${cx}" cy="${cy}" r="9" fill="#1b282e" stroke="#f0a34b" stroke-width="1.5"/><text x="${cx}" y="${cy + 3}" text-anchor="middle" fill="#f0a34b" font-family="monospace" font-size="9">N</text><path d="M${cx + 9} ${cy} H${box.x + 24}" stroke="#c28d4c" stroke-width="1"/><text x="${box.x + 28}" y="${cy + 4}" fill="#e9b15d" font-family="Inter, sans-serif" font-size="11">${esc(c.label)}</text><text x="${box.x + 28}" y="${cy + 17}" fill="#82969a" font-family="monospace" font-size="8">${esc(c.code)}</text>${c.id === state.selectedId ? `<rect class="selection-box" x="${box.x - 3}" y="${box.y - 3}" width="${Math.max(155, box.w + 6)}" height="${Math.max(37, box.h + 6)}"/>` : ''}</g>`;
  }
  if (c.type === 'rack') {
    if (state.view === 'Planta') return planRackMarkup(c, selectedClass);
    const dimensions = componentDimensions(c);
    const colW = c.w / c.bays;
    let pallets = '';
    const levelPitch = (c.h - 16) / c.levels;
    const beams = Array.from({ length: c.levels }, (_, i) => `M${c.x} ${c.y+c.h-8-(i+1)*levelPitch} H${c.x+c.w}`).join(' ');
    for (let i=0;i<c.bays;i++) {
      for (let j=0;j<c.levels;j++) {
        const inset = Math.min(20, Math.max(4, (colW - 8) / 2));
        const x = c.x + i * colW + inset, y = c.y + c.h - 17 - j * levelPitch;
        const palletWidth = Math.max(4, colW - inset * 2);
        const palletHeight = Math.min(10, Math.max(2, levelPitch - 2));
        pallets += `<rect class="pallet" x="${x}" y="${y}" width="${palletWidth}" height="${palletHeight}" rx="1"/><path class="pallet-lines" d="M${x+4} ${y+palletHeight}v2 M${x+palletWidth-4} ${y+palletHeight}v2"/>`;
      }
    }
    const loadLabel = dimensions.loadPerLevelKg == null ? 'carga por nivel pendiente' : `${dimensions.loadPerLevelKg.toLocaleString('es-ES')} kg/nivel declarados (no admisibles)`;
    const family = c.systemType || 'convencional';
    const familyName = engineeringSystemNames[family] || 'Convencional';
    const lanes = Math.max(1, Math.min(12, Number(c.familyParams?.canales) || 2));
    const symbols = ['compacta','pushback','dinamica','shuttle'].includes(family)
      ? Array.from({length:lanes},(_,i)=>`<path d="M${c.x+8} ${c.y+c.h*(i+0.5)/lanes} H${c.x+c.w-8}" stroke="${family==='dinamica'?'#5bc0be':'#c38b4b'}" stroke-width="2" stroke-dasharray="${family==='pushback'?'3 3':'8 4'}"/>`).join('')
      : family==='movil' ? `<path d="M${c.x} ${c.y+4} H${c.x+c.w} M${c.x} ${c.y+c.h-4} H${c.x+c.w}" stroke="#5bc0be" stroke-width="3"/><text x="${c.x+c.w/2}" y="${c.y+c.h/2+4}" text-anchor="middle" fill="#5bc0be" font-size="9">CARRILES · ${c.familyParams?.chasis ?? '—'} CHASIS</text>`
      : family==='cantilever' ? Array.from({length:c.bays+1},(_,i)=>`<path d="M${c.x+i*c.w/c.bays} ${c.y+3} v${c.h-6} m-5 0 h10" stroke="#e0b24d" stroke-width="2"/>`).join('')
      : ['media','ligera'].includes(family) ? Array.from({length:c.levels},(_,i)=>`<path d="M${c.x+5} ${c.y+(i+1)*c.h/(c.levels+1)} H${c.x+c.w-5}" stroke="#5bc0be" stroke-width="1.5"/>`).join('') : '';
    return `<g class="component rack-component${selectedClass}" data-id="${c.id}" style="--system-color:${esc(c.color || '#d18a3e')}" tabindex="0"><title>${esc(c.code)} · ${dimensions.lengthMm} × ${dimensions.depthMm} × ${dimensions.heightMm} mm · ${c.levels} niveles · ${loadLabel}</title><rect class="component-hit" x="${c.x-8}" y="${c.y-8}" width="${c.w+16}" height="${c.h+16}"/><path class="rack-frame" d="M${c.x} ${c.y+c.h} V${c.y} M${c.x+c.w} ${c.y+c.h} V${c.y} M${c.x} ${c.y+c.h-8} H${c.x+c.w} ${beams}"/><path class="rack-brace" d="M${c.x+8} ${c.y+10} L${c.x+c.w/2} ${c.y+c.h-9} M${c.x+c.w/2} ${c.y+10} L${c.x+c.w-8} ${c.y+c.h-9}"/>${pallets}${symbols}<rect class="component-label-bg" x="${c.x+8}" y="${c.y-27}" width="136" height="18" rx="2"/><text class="component-label" x="${c.x+14}" y="${c.y-14}">${esc(c.code)} · ${esc(familyName)}</text>${c.id === state.selectedId ? `<rect class="selection-box" x="${c.x-10}" y="${c.y-10}" width="${c.w+20}" height="${c.h+20}"/><circle class="handle" cx="${c.x-10}" cy="${c.y-10}" r="4"/><circle class="handle" cx="${c.x+c.w+10}" cy="${c.y+c.h+10}" r="4"/>` : ''}</g>`;
  }
  if (c.type === 'dock') return `<g class="component dock-component${selectedClass}" data-id="${c.id}"><rect class="component-hit" x="${c.x-8}" y="${c.y-8}" width="${c.w+16}" height="${c.h+16}"/><rect class="dock-shape" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="2"/><path d="M${c.x+c.w*.15} ${c.y+c.h*.16} H${c.x+c.w*.85} M${c.x+c.w*.15} ${c.y+c.h*.31} H${c.x+c.w*.85} M${c.x+c.w*.15} ${c.y+c.h*.46} H${c.x+c.w*.85}"/><path class="dock-arrow" d="M${c.x+c.w/2} ${c.y+c.h*.82} v-${c.h*.22} m0 0 -8 8 m8-8 8 8"/><text x="${c.x+c.w/2}" y="${c.y+c.h*.9}" text-anchor="middle">MUELLE</text><rect class="component-label-bg" x="${c.x+8}" y="${c.y-27}" width="72" height="18" rx="2"/><text class="component-label" x="${c.x+14}" y="${c.y-14}">${esc(c.code)}</text></g>`;
  return `<g class="component guard-component${selectedClass}" data-id="${c.id}"><rect class="component-hit" x="${c.x-8}" y="${c.y-8}" width="${c.w+16}" height="${c.h+16}"/><rect class="guard-shape" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="3"/><path d="M${c.x+c.w*.22} ${c.y+c.h*.17}v${c.h*.66} M${c.x+c.w*.5} ${c.y+c.h*.17}v${c.h*.66} M${c.x+c.w*.78} ${c.y+c.h*.17}v${c.h*.66}"/><text x="${c.x+c.w/2}" y="${c.y+c.h/2+4}" text-anchor="middle">PROTECCIÓN</text><rect class="component-label-bg" x="${c.x+8}" y="${c.y-27}" width="72" height="18" rx="2"/><text class="component-label" x="${c.x+14}" y="${c.y-14}">${esc(c.code)}</text></g>`;
}

function planRackMarkup(c, selectedClass) {
  const box = componentViewBox(c);
  const dimensions = componentDimensions(c);
  const modules = Math.max(1, Number(c.bays) || 1);
  const moduleLines = Array.from({ length: modules - 1 }, (_, i) => {
    const x = box.x + box.w * (i + 1) / modules;
    return `<path d="M${x} ${box.y + 3} V${box.y + box.h - 3}" class="rack-plan-module"/>`;
  }).join('');
  const doubleRow = c.backToBack === true && box.h > 8;
  const middle = box.y + box.h / 2;
  const rowLines = doubleRow
    ? `<path d="M${box.x + 3} ${middle} H${box.x + box.w - 3}" class="rack-plan-row"/><path d="M${box.x + 3} ${middle - 2} H${box.x + box.w - 3} M${box.x + 3} ${middle + 2} H${box.x + box.w - 3}" class="rack-plan-backgap"/>`
    : `<path d="M${box.x + 4} ${box.y + box.h / 2} H${box.x + box.w - 4}" class="rack-plan-row"/>`;
  const labelY = Math.max(12, box.y - 8);
  const label = `${esc(c.code)} · ${esc(engineeringSystemNames[c.systemType] || 'Convencional')} · ${modules} mod. · ${dimensions.lengthMm} × ${dimensions.depthMm} mm`;
  return `<g class="component rack-component rack-plan-component${selectedClass}" data-id="${c.id}" style="--system-color:${esc(c.color || '#d18a3e')}" tabindex="0" role="button" aria-label="${label}"><title>${label} · huella en planta</title><rect class="component-hit" x="${box.x - 8}" y="${box.y - 8}" width="${box.w + 16}" height="${box.h + 16}"/><rect class="rack-plan-footprint" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="2"/><path class="rack-plan-centerline" d="M${box.x + 2} ${box.y + box.h / 2} H${box.x + box.w - 2}"/>${moduleLines}${rowLines}<rect class="component-label-bg" x="${box.x + 4}" y="${labelY - 16}" width="${Math.min(box.w - 8, Math.max(132, label.length * 4.2))}" height="15" rx="2"/><text class="component-label" x="${box.x + 9}" y="${labelY - 5}">${label}</text>${c.id === state.selectedId ? `<rect class="selection-box" x="${box.x - 10}" y="${box.y - 10}" width="${box.w + 20}" height="${box.h + 20}"/><circle class="handle" cx="${box.x - 10}" cy="${box.y - 10}" r="4"/><circle class="handle" cx="${box.x + box.w + 10}" cy="${box.y + box.h + 10}" r="4"/>` : ''}</g>`;
}

function renderDimension() {
  const c = selected();
  const layer = document.querySelector('#dimensions-layer');
  if (!c || c.type !== 'rack' || state.view !== 'Planta') { layer.innerHTML = ''; return; }
  if (c.rotated) {
    const x = c.x - 24;
    layer.innerHTML = `<g class="dimension-line"><path d="M${x - 8} ${c.y} H${c.x} M${x - 8} ${c.y + c.h} H${c.x} M${x} ${c.y} V${c.y + c.h}"/><text transform="translate(${x - 6} ${c.y + c.h / 2}) rotate(-90)" text-anchor="middle">${c.bays} × ${c.lengthMm} · total ${mm(c.h)} mm · fondo ${mm(c.w)} mm</text></g>`;
    return;
  }
  const y = c.y - 36, end = c.x + c.w;
  layer.innerHTML = `<g class="dimension-line"><path d="M${c.x} ${y - 8} V${c.y} M${end} ${y - 8} V${c.y} M${c.x} ${y} H${end}"/><text x="${c.x + c.w / 2}" y="${y - 6}" text-anchor="middle">${c.bays} × ${c.lengthMm} · total ${Math.round(c.w / PX_PER_MM)} mm · fondo ${Math.round(c.h / PX_PER_MM)} mm</text></g>`;
}
function fitCanvas() {
  if (state.dragging || state.view !== 'Planta') return; // cambiar el viewBox al arrastrar desplazaría la pieza
  const items = [...state.components, ...(meta.room ? [{ x: 0, y: 0, w: meta.room.lengthMm * PX_PER_MM, h: meta.room.widthMm * PX_PER_MM }] : [])];
  const right = Math.max(1200, ...items.map(c => c.x + c.w + 60));
  const bottom = Math.max(640, ...items.map(c => c.y + c.h + 60));
  svg.setAttribute('viewBox', `0 0 ${right} ${bottom}`);
  for (const bg of svg.querySelectorAll('.canvas-bg, .grid-layer')) { bg.setAttribute('width', right); bg.setAttribute('height', bottom); }
}
function renderDrawingView() {
  const prims = currentPrims();
  const box = bounds(prims, 600);
  svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);
  const colors = { NAVE: '#6b7f88', ESTRUCTURA: '#e59a45', CELOSIA: '#8aa0a8', COTAS: '#6fc3ff', ANOTACIONES: '#e8ecec' };
  componentsLayer.innerHTML = prims.length ? toSvg(prims, Math.max(box.w, box.h) / 70, colors) : '';
}
function renderRoomStatus() {
  const out = outsideRoom(planItems(), meta.room);
  const status = document.querySelector('#roomStatus');
  status.textContent = !meta.room ? '' : out.length ? `Fuera de la nave: ${out.join(', ')}` : 'Todo dentro';
  status.classList.toggle('warn', out.length > 0);
}
function renderComponents() {
  renderDimension();
  renderRoomStatus();
  if (state.view !== 'Planta') { renderDrawingView(); return; }
  fitCanvas();
  const room = meta.room ? `<rect class="room-outline" x="0" y="0" width="${meta.room.lengthMm * PX_PER_MM}" height="${meta.room.widthMm * PX_PER_MM}"/>` : '';
  componentsLayer.innerHTML = room + state.components.filter(c => !state.hiddenLayers[c.layer]).map(componentMarkup).join('');
  document.querySelectorAll('[data-toggle-layer]').forEach(row => { const key = row.dataset.toggleLayer, visible = !state.hiddenLayers[key]; row.setAttribute('aria-pressed', String(visible)); row.querySelector('.layer-visibility').textContent = visible ? '◉' : '○'; row.querySelector('.layer-count').textContent = String(state.components.filter(c => c.layer === key).length); });
  componentsLayer.querySelectorAll('.component').forEach(el => {
    el.addEventListener('pointerdown', startDrag);
    el.addEventListener('click', () => selectComponent(el.dataset.id));
  });
}
function renderFamilyFields(systemId, values = {}) {
  const host = document.querySelector('#family-fields');
  const defs = systemFamilyFields[systemId] ?? [];
  host.innerHTML = defs.map(def => `<label>${def.label}<input type="number" data-family-param="${def.key}" min="${def.min}" max="${def.max}" step="${def.step}" value="${values[def.key] ?? def.defaultValue ?? ''}" placeholder="Pendiente"><em>${def.unit}</em><small>${def.note}</small></label>`).join('');
  host.hidden = defs.length === 0;
}
function selectComponent(id) {
  state.selectedId = id;
  const c = selected();
  if (!c) return;
  const dimensions = componentDimensions(c);
  document.querySelector('#selected-name').textContent = c.label;
  document.querySelector('#selected-code').textContent = `${c.code} · ${layerNames[c.layer]}`;
  document.querySelector('#prop-code').value = c.code;
  document.querySelector('#prop-label').value = c.label;
  document.querySelector('#prop-notes').value = c.notes ?? 'Anteproyecto. Cargas admisibles, masa, perfiles, anclajes y holguras pendientes de fabricante e ingeniería.';
  document.querySelector('#prop-color').value = /^#[0-9a-fA-F]{6}$/.test(c.color || '') ? c.color : '#d18a3e';
  document.querySelector('#prop-color-value').textContent = document.querySelector('#prop-color').value.toUpperCase();
  document.querySelector('#prop-length').value = dimensions.lengthMm;
  document.querySelector('#prop-depth').value = dimensions.depthMm;
  document.querySelector('#prop-levels').value = c.levels;
  for (const id of ['#prop-bays', '#prop-double']) document.querySelector(id).closest('label').hidden = c.type !== 'rack';
  document.querySelector('#prop-bays').value = c.bays ?? 1;
  document.querySelector('#prop-double').checked = c.backToBack === true;
  document.querySelector('#prop-rotated').closest('label').hidden = c.type !== 'rack' && c.type !== 'aisle';
  document.querySelector('#prop-rotated').checked = c.rotated === true;
  const auto = c.type === 'rack' ? defaultLevels(componentDimensions(c).heightMm, c.levels) : null;
  for (const [id, key] of [['#prop-first', 'firstLevelMm'], ['#prop-pitch', 'levelPitchMm']]) {
    const input = document.querySelector(id);
    input.closest('label').hidden = !auto;
    input.value = c[key] ?? '';
    input.placeholder = auto ? `auto ${auto[key]}` : '';
  }
  inspectorFamilyType = c.systemType || 'convencional';
  document.querySelector('#system-family-label').hidden = c.type !== 'rack';
  document.querySelector('#prop-system').value = inspectorFamilyType;
  renderFamilyFields(inspectorFamilyType, c.familyParams || defaultFamilyParams(inspectorFamilyType));
  document.querySelector('#prop-height').value = c.heightMm == null ? '' : dimensions.heightMm;
  document.querySelector('#prop-height').placeholder = c.heightMm == null ? 'Pendiente' : '';
  document.querySelector('#prop-load').value = dimensions.loadPerLevelKg ?? '';
  const sections = document.querySelectorAll('.inspector-scroll > .form-section');
  sections[1].hidden = c.type === 'annotation';
  sections[2].hidden = c.type !== 'rack';
  document.querySelector('#prop-levels').closest('label').hidden = c.type !== 'rack';
  document.querySelector('#prop-height').closest('label').hidden = c.type !== 'rack';
  document.querySelector('#prop-depth').parentElement.firstChild.textContent = c.type === 'aisle' ? 'Ancho del pasillo ' : 'Profundidad D ';
  document.querySelector('.selection-symbol').textContent = c.type === 'rack' ? '▤' : c.type === 'dock' ? '⇥' : c.type === 'aisle' ? '⇆' : c.type === 'annotation' ? 'T' : '▣';
  renderComponents();
}
function startDrag(e) {
  if (state.activeTool !== 'select') return;
  const target = e.currentTarget;
  const c = state.components.find(item => item.id === target.dataset.id);
  if (!c) return;
  if (state.view !== 'Planta') {
    selectComponent(c.id);
    showToast('Selecciona el componente; para moverlo, vuelve a Planta.');
    return;
  }
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const matrix = svg.getScreenCTM().inverse(); const local = pt.matrixTransform(matrix);
  state.dragging = { id: c.id, dx: local.x - c.x, dy: local.y - c.y, before: snapshotComponents() };
  svg.setPointerCapture(e.pointerId);
  selectComponent(c.id);
  e.preventDefault();
}
svg.addEventListener('pointermove', e => {
  if (!state.dragging) return;
  const c = state.components.find(item => item.id === state.dragging.id); if (!c) return;
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const matrix = svg.getScreenCTM().inverse(); const local = pt.matrixTransform(matrix);
  const snap = state.snap ? 5 : 1;
  c.x = Math.round((local.x - state.dragging.dx) / snap) * snap;
  c.y = Math.round((local.y - state.dragging.dy) / snap) * snap;
  renderComponents();
  document.querySelector('#coords').textContent = `X ${(c.x/PX_PER_MM/1000).toFixed(2)} m   Y ${(c.y/PX_PER_MM/1000).toFixed(2)} m`;
});
svg.addEventListener('click', e => {
  if (state.activeTool === 'dimension') {
    const component = e.target.closest('.component');
    if (component) { selectComponent(component.dataset.id); showToast('Cotas geométricas visibles; no son tolerancias de montaje.'); }
    else showToast('Selecciona una fila para consultar sus cotas.');
    return;
  }
  if (!['rack', 'aisle', 'annotation', 'dock', 'guard'].includes(state.activeTool) || e.target.closest('.component')) return;
  if (state.view !== 'Planta') { showToast('Inserta elementos desde la vista Planta.'); return; }
  const point = svg.createSVGPoint();
  point.x = e.clientX;
  point.y = e.clientY;
  const local = point.matrixTransform(svg.getScreenCTM().inverse());
  addComponent(state.activeTool, { x: local.x, y: local.y });
});
window.addEventListener('pointerup', () => {
  if (!state.dragging) return;
  const { before } = state.dragging;
  if (before !== snapshotComponents()) {
    recordHistory(before);
    updateComponentCount();
    showToast('Posición actualizada en el plano');
  }
  state.dragging = null;
  fitCanvas();
});

function addComponent(type, position) {
  const templates = {
    rack: { prefix:'R', type:'rack', x:350, y:235, w:1, h:1, bays:state.engineering.params.M, backToBack:state.engineering.params.layout==='doble' && !['compacta','pushback','dinamica','shuttle'].includes(state.engineering.systemId), systemType:state.engineering.systemId, familyParams:defaultFamilyParams(state.engineering.systemId), lengthMm:state.engineering.params.L, depthMm:state.engineering.params.P, heightMm:state.engineering.params.H, levels:state.engineering.params.N, loadPerLevelKg:null, load:'Carga admisible pendiente', color:'#d18a3e', layer:'estructura', label:`${engineeringSystemNames[state.engineering.systemId] || 'Sistema'} preliminar` },
    aisle: { prefix:'PA', type:'aisle', x:350, y:285, w:1, h:1, lengthMm:3780, depthMm:3200, aisleWidthMm:3200, heightMm:0, levels:1, loadPerLevelKg:0, color:'#5bc0be', layer:'circulacion', label:'Pasillo de maniobra' },
    annotation: { prefix:'N', type:'annotation', x:760, y:430, w:180, h:32, lengthMm:1620, depthMm:400, heightMm:0, levels:1, loadPerLevelKg:0, color:'#e0b24d', layer:'anotaciones', label:'Nueva nota técnica' },
    dock: { prefix:'M', type:'dock', x:350, y:285, w:60, h:70, lengthMm:1000, depthMm:1167, levels:1, load:null, color:'#5bc0be', layer:'circulacion', label:'Muelle de carga' },
    guard: { prefix:'P', type:'guard', x:350, y:285, w:40, h:30, lengthMm:667, depthMm:500, levels:1, load:null, color:'#e0b24d', layer:'seguridad', label:'Protección de esquina' },
  };
  const template = templates[type];
  if (!template) return;
  const { prefix, ...properties } = template;
  const nextNumber = state.components.reduce((max, item) => {
    const match = String(item.code).match(new RegExp(`^${prefix}-(\\d+)$`));
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0) + 1;
  const c = { id: `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, code: `${prefix}-${String(nextNumber).padStart(2,'0')}`, ...properties };
  sizeItem(c);
  if (position) {
    const snap = state.snap ? 5 : 1;
    c.x = Math.max(0, (Math.round((position.x - c.w / 2) / snap) * snap));
    c.y = Math.max(0, (Math.round((position.y - c.h / 2) / snap) * snap));
  }
  recordHistory();
  state.components.push(c); state.selectedId = c.id; state.activeTool = 'select'; updateToolButtons(); renderComponents(); selectComponent(c.id); updateComponentCount(); showToast(`${c.label} añadido al plano`);
}
function updateToolButtons() { document.querySelectorAll('.rail-btn[data-tool]').forEach(btn => btn.classList.toggle('active', btn.dataset.tool === state.activeTool)); }
function applyProps() {
  const c = selected();
  if (!c) return;

  const values = {
    lengthMm: Number(document.querySelector('#prop-length').value),
    depthMm: Number(document.querySelector('#prop-depth').value),
    levels: Number(document.querySelector('#prop-levels').value),
    heightMm: document.querySelector('#prop-height').value.trim() === '' ? null : Number(document.querySelector('#prop-height').value),
    loadPerLevelKg: document.querySelector('#prop-load').value.trim() === '' ? null : Number(document.querySelector('#prop-load').value),
  };
  if (c.type === 'annotation') {
    c.code = document.querySelector('#prop-code').value.trim() || c.code;
    c.label = document.querySelector('#prop-label').value.trim() || c.label;
    selectComponent(c.id);
    showToast('Nota actualizada');
    return;
  }
  if (!Number.isFinite(values.lengthMm) || values.lengthMm < 900 || values.lengthMm > 15000 ||
      !Number.isFinite(values.depthMm) || values.depthMm < 400 || values.depthMm > 10000 ||
      (c.type === 'rack' && (!Number.isInteger(values.levels) || values.levels < 1 || values.levels > 20 ||
      (values.heightMm !== null && (!Number.isFinite(values.heightMm) || values.heightMm < 100 || values.heightMm > 35000)) ||
      (values.heightMm === null && document.querySelector('#prop-system').value !== 'movil') ||
      (values.loadPerLevelKg !== null && (!Number.isFinite(values.loadPerLevelKg) || values.loadPerLevelKg < 0 || values.loadPerLevelKg > 100000))))) {
    showToast('Revisa dimensiones y niveles; la carga declarada debe ser un valor kg válido o quedar vacía.');
    return;
  }

  const bays = Number(document.querySelector('#prop-bays').value);
  if (c.type === 'rack' && (!Number.isInteger(bays) || bays < 1 || bays > 100)) { showToast('Los módulos deben ser un entero entre 1 y 100.'); return; }
  const systemId = document.querySelector('#prop-system').value;
  const familyParams = { ...defaultFamilyParams(systemId) };
  document.querySelectorAll('[data-family-param]').forEach(input => {
    familyParams[input.dataset.familyParam] = input.value.trim() === '' ? null : Number(input.value);
  });
  if (c.type === 'rack' && !validateFamilyParams(systemId, familyParams)) { showToast('Revisa los parámetros propios de esta familia.'); return; }
  const first = Number(document.querySelector('#prop-first').value) || undefined;
  const pitch = Number(document.querySelector('#prop-pitch').value) || undefined;
  if (c.type === 'rack' && values.heightMm !== null) {
    const height = values.heightMm, levels = Number(document.querySelector('#prop-levels').value);
    const auto = defaultLevels(height, levels);
    if (!levelsFit({ heightMm: height, levels, firstLevelMm: first ?? auto.firstLevelMm, levelPitchMm: pitch ?? auto.levelPitchMm })) { showToast('Los niveles no caben en la altura indicada.'); return; }
  }
  recordHistory();
  c.firstLevelMm = first; c.levelPitchMm = pitch;
  c.rotated = document.querySelector('#prop-rotated').checked;
  if (c.type === 'rack') {
    c.bays = bays; c.backToBack = document.querySelector('#prop-double').checked;
    c.systemType = systemId;
    c.familyParams = familyParams;
    c.heightPending = values.heightMm === null;
  }
  c.code = document.querySelector('#prop-code').value.trim() || c.code;
  c.label = document.querySelector('#prop-label').value.trim() || c.label;
  c.notes = document.querySelector('#prop-notes').value;
  c.color = document.querySelector('#prop-color').value;
  Object.assign(c, values);
  if (c.type === 'aisle') c.aisleWidthMm = values.depthMm;
  sizeItem(c);
  c.x = Math.max(0, (c.x));
  c.y = Math.max(0, (c.y));
  if (c.type === 'rack') {
    c.load = c.loadPerLevelKg == null ? 'Carga admisible pendiente' : `${c.levels} × ${c.loadPerLevelKg.toLocaleString('es-ES')} kg declarados`;
  }
  selectComponent(c.id);
  showToast('Propiedades aplicadas');
}
function updateView(view) {
  state.view = view;
  svg.dataset.view = view;
  document.querySelectorAll('.view-tab').forEach(btn => btn.classList.toggle('active', btn.dataset.view === view));
  document.querySelector('.canvas-hint').textContent = view === 'Planta'
    ? 'Selecciona un elemento o elige una herramienta para empezar · ⌘ S guardar'
    : 'Rack seleccionado, a escala · vuelve a Planta para elegir otro o moverlo';
  renderComponents();
  showToast(`Vista ${view.toLowerCase()} activa`);
}


function currentEngineeringSystem() { return engineeringCatalog.find(s => s.id === state.engineering.systemId) || engineeringCatalog[0]; }
function calculateEngineering() {
  const sys = currentEngineeringSystem(), p = state.engineering.params;
  const mobileArchive = sys.id === 'movil';
  const unit = engUnits[p.unit] || engUnits.europalet;
  const deep = ['compacta', 'pushback', 'dinamica', 'shuttle'].includes(sys.id);
  const doubleRow = p.layout === 'doble' && !deep;
  const loadEstimate = estimateEngineeringLoad({
    systemId: sys.id, lengthMm: p.L, depthMm: p.P, levels: p.N, modules: p.M, layout: p.layout,
    unitWidthMm: unit.w, unitDepthMm: unit.d, loadPerUnitKg: p.Q, clearanceMm: sys.minX,
  });
  const positionsEstimate = loadEstimate.estimatedPositions;
  const linear = mobileArchive ? null : (p.M * p.L + (p.M + 1) * 90) / 1000;
  const declaredGoodsLoadKg = loadEstimate.requestedGoodsTotalKg;
  const checks = [
    { title: 'Capacidad admisible', value: 'Pendiente', limit: 'Fabricante + cálculo', note: 'No se calcula capacidad estructural ni de sistema.' },
    { title: 'Holguras y tolerancias', value: 'Pendiente', limit: 'Norma/fabricante aplicable', note: 'Requiere verificar familia, carga, equipo y edición de fuente.' },
    { title: 'Gálibo y manutención', value: 'Pendiente', limit: 'Ficha del equipo', note: 'El pasillo no se declara validado por seleccionar un equipo.' },
    { title: 'Estabilidad y anclajes', value: 'Pendiente', limit: 'Revisión de ingeniería', note: 'Requiere estructura, conexiones, solera y condiciones locales.' },
    ...(familyLoadReferencesFor(sys.id).map(reference => ({ title: reference.title, value: reference.value, limit: reference.source, note: `${reference.applicability} Límite: ${reference.limitation}` }))),
  ];
  return { sys, p, positionsEstimate, linear, declaredGoodsLoadKg, loadEstimate, checks };
}
function renderEngineeringPanel() {
  const sys=currentEngineeringSystem(), m=calculateEngineering(), category=state.engineering.category;
  const mobileArchive = sys.id === 'movil';
  const categoryFilters = document.querySelector('.catalog-filters');
  if (!categoryFilters.querySelector('[data-eng-category="archivo"]')) {
    const archiveFilter = document.createElement('button');
    archiveFilter.className = 'catalog-filter';
    archiveFilter.dataset.engCategory = 'archivo';
    archiveFilter.textContent = 'Archivo';
    categoryFilters.append(archiveFilter);
  }
  categoryFilters.querySelector('[data-eng-category="todos"] span').textContent = String(engineeringCatalog.length);
  const unitSelect = document.querySelector('[data-eng-param="unit"]');
  if (!unitSelect.querySelector('[value="archivo"]')) {
    const archiveUnit = document.createElement('option');
    archiveUnit.value = 'archivo';
    archiveUnit.textContent = 'Archivo / documentos · unidad pendiente';
    unitSelect.append(archiveUnit);
  }
  if (mobileArchive) state.engineering.params.unit = 'archivo';
  else if (state.engineering.params.unit === 'archivo') state.engineering.params.unit = 'europalet';
  [...unitSelect.options].forEach(option => { option.disabled = mobileArchive ? option.value !== 'archivo' : option.value === 'archivo'; });
  document.querySelectorAll('.catalog-filter').forEach(b=>b.classList.toggle('active',b.dataset.engCategory===category));
  document.querySelector('#systemCatalog').innerHTML=engineeringCatalog.filter(s=>category==='todos'||s.category===category).map(s=>`<button class="system-tile ${s.id===sys.id?'selected':''}" data-select-system="${s.id}"><span class="mono">${s.code} · ${s.flow}</span><strong>${s.name}</strong><small>${s.meta}</small></button>`).join('');
  document.querySelector('#eng-system-code').textContent=`${sys.code} · ${sys.flow}`; document.querySelector('#eng-system-summary').textContent=sys.summary;
  document.querySelector('#presetGrid').innerHTML=sys.presets.map((pr,i)=>`<button class="preset-card ${i===0?'active':''}" data-eng-preset="${i}"><strong>${pr[0]}</strong><small>Aplicar escenario</small></button>`).join('');
  document.querySelectorAll('[data-eng-param]').forEach(el=>{ if(el.tagName==='SELECT') el.value=state.engineering.params[el.dataset.engParam]; else el.value=state.engineering.params[el.dataset.engParam]; });
  document.querySelector('[data-eng-param="Q"]').closest('label').childNodes[0].textContent = mobileArchive ? 'Carga solicitada por bandeja Q' : 'Masa mercancía declarada Q';
  const heightInput = document.querySelector('[data-eng-param="H"]');
  heightInput.closest('label').childNodes[0].textContent = mobileArchive ? 'Altura H · pendiente de confirmar' : 'Altura H';
  heightInput.placeholder = mobileArchive ? 'Pendiente · p. 15: 1.981 mm sin asignar' : '';
  document.querySelectorAll('[data-eng-layer]').forEach(el=>el.checked=state.engineering.layers[el.dataset.engLayer]);
  document.querySelector('#eng-capacity').textContent=m.positionsEstimate == null ? 'Pendiente' : m.positionsEstimate.toLocaleString('es-ES');
  document.querySelector('#eng-capacity').nextElementSibling.textContent = mobileArchive ? 'bandejas estimadas · supuesto por nivel' : 'según geometría del escenario';
  document.querySelector('#eng-linear').textContent=m.linear == null ? 'Pendiente' : `${m.linear.toFixed(2)} m`;
  document.querySelector('#eng-linear-sub').textContent=mobileArchive ? 'configurar módulos, chasis y raíles' : 'longitud geométrica orientativa';
  document.querySelector('#eng-density').textContent=mobileArchive ? 'Pendiente' : '—';
  const loadDisplay = document.querySelector('#eng-load');
  loadDisplay.textContent = mobileArchive
    ? m.declaredGoodsLoadKg == null ? '—' : `${m.declaredGoodsLoadKg.toLocaleString('es-ES')} kg`
    : m.declaredGoodsLoadKg == null ? '—' : `${m.declaredGoodsLoadKg.toLocaleString('es-ES')} kg`;
  loadDisplay.nextElementSibling.textContent = 'carga de mercancía solicitada, no admisible';
  const levelLoad = m.loadEstimate.requestedGoodsKgPerLevel;
  document.querySelector('#eng-level-load').textContent = levelLoad == null ? 'Pendiente de Q' : `${levelLoad.toLocaleString('es-ES')} kg/nivel`;
  document.querySelector('#eng-level-load-formula').textContent = `${m.loadEstimate.unitsPerLevel ?? '—'} ${mobileArchive ? 'bandejas' : 'posiciones'}/nivel · ${m.loadEstimate.formula}`;
  const levelReference = m.loadEstimate.referenceCandidate;
  document.querySelector('#eng-max-level').textContent = levelReference ? `${levelReference.valueKg.toLocaleString('es-ES')} kg · ${levelReference.basisLabel} · ${levelReference.model}` : 'Sin coincidencia exacta de tabla';
  document.querySelector('#eng-max-level-note').textContent = levelReference ? `${levelReference.sourcePath} · ${levelReference.tableTitle}. ${levelReference.conditions} ${levelReference.limitations}` : 'No se infiere capacidad estructural. Ver referencias de la familia y confirmar fabricante/modelo.';
  document.querySelector('#eng-estimate-note').textContent = `${m.loadEstimate.methodNote} ${m.loadEstimate.pendingReason || ''} La carga solicitada es demanda de mercancía, no resistencia. Las referencias candidatas no son capacidades aprobadas.`.trim();
  document.querySelector('#eng-compliance').textContent='MOTOR ESTRUCTURAL NO IMPLEMENTADO';
  document.querySelector('#eng-compliance').className='warn-text';
  document.querySelector('#engNormList').innerHTML=m.checks.map(c=>`<div class="eng-norm warn"><div><strong>${c.title}</strong><small>${c.note}</small></div><span>${c.value}<br><em>${c.limit}</em></span></div>`).join('');
}
function openEngineering(){renderEngineeringPanel();document.querySelector('#engineeringModal').classList.remove('hidden');}
function selectEngineeringSystem(id){const sys=engineeringCatalog.find(s=>s.id===id);if(!sys)return;state.engineering.systemId=id;state.engineering.params={...sys.defaults};renderEngineeringPanel();showToast(`${sys.name} cargado en el panel de ingeniería`);}
function applyEngineeringPreset(index){const sys=currentEngineeringSystem();if(sys.presets[index]){state.engineering.params={...sys.presets[index][1]};renderEngineeringPanel();showToast(`Escenario ${sys.presets[index][0]} aplicado`);}}
function applyEngineeringToPlan() {
  const m = calculateEngineering();
  state.activeTool = 'rack';
  state.engineering.systemId = m.sys.id;
  updateToolButtons();
  document.querySelector('#engineeringModal').classList.add('hidden');
  showToast(`${m.sys.name}: familia activa; haz clic en el plano para colocar un nuevo sistema`);
}
const CATALOG_KEY = 'rackdraft-catalog';
let catalog = null;
try {
  const stored = localStorage.getItem(CATALOG_KEY);
  if (stored) catalog = parseCatalog(stored);
} catch (error) {
  console.warn('Catálogo guardado no válido:', error.message);
}
async function loadCatalogFile(input) {
  const file = input.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    catalog = parseCatalog(text);
    localStorage.setItem(CATALOG_KEY, text);
    refreshExportModal();
    showToast(`Catálogo cargado: ${catalog.name}`);
  } catch (error) {
    showToast(`No se pudo cargar el catálogo: ${error.message}`);
  }
  input.value = '';
}
function bomRows() {
  const racks = state.components.filter(c => c.type === 'rack');
  const conventional = racks.filter(c => c.systemType === 'convencional');
  const q = totalQuantities(conventional.map(c => ({ code: c.code, systemType: c.systemType, bays: c.bays, bayClearMm: c.lengthMm, depthMm: c.depthMm, levels: c.levels, backToBack: c.backToBack })));
  const skipped = racks.filter(c => c.systemType !== 'convencional').map(c => c.code);
  const rackRefs = racks.map(c => c.code).join(', ');
  const sourceRef = catalog
    ? `${catalog.manufacturer} · ${catalog.systemType}/${catalog.model} · ${catalog.sourceDocument} · ${catalog.sourceEdition} · p./tabla ${catalog.sourcePage}`
    : 'Pendiente: fuente de fabricante trazable';
  const material = catalog ? `${catalog.manufacturer} · confirmar modelo` : 'Pendiente de fabricante';
  const row = (mark, code, description, quantity, unit, spec) => ({ mark, code, description, material, unit, quantity, spec, finish: 'Pendiente de fabricante', refs: sourceRef, massKg: null });
  const rows = conventional.length ? [
    row(1, 'EST-01', 'Montantes · cantidad geométrica orientativa', q.uprights, 'ud', catalog?.uprightSpec || 'Sección, espesor y acero pendientes'),
    row(2, 'EST-02', 'Bastidores · cantidad geométrica orientativa', q.frames, 'ud', 'Despiece de celosía y uniones pendiente'),
    row(3, 'EST-03', 'Largueros · cantidad geométrica orientativa', q.beams, 'ud', catalog?.beamSpec || 'Sección, longitud y capacidad pendientes'),
    row(4, 'EST-04', 'Conectores · cantidad geométrica orientativa', q.connectors, 'ud', 'Geometría y sistema de conexión pendientes'),
    row(5, 'EST-05', 'Clavijas de seguridad', q.pins, 'ud', 'Tipo y cantidad por fabricante pendientes'),
    row(6, 'EST-06', 'Placas base', q.basePlates, 'ud', 'Dimensiones, espesor y acabado pendientes'),
    { ...row(7, 'EST-07', 'Anclajes a solera', null, 'ud', 'Tipo, cantidad y capacidad pendientes de cálculo'), quantityLabel: 'Pendiente de fuente y cálculo' },
  ] : [];
  if (catalog && conventional.length) {
    const { total, missing } = bracingTotals(conventional.map(c => ({ code: c.code, systemType: c.systemType, bays: c.bays, bayClearMm: c.lengthMm, depthMm: c.depthMm, levels: c.levels, backToBack: c.backToBack, heightMm: componentDimensions(c).heightMm })), catalog);
    const partial = missing.length ? 'parcial: faltan alturas' : undefined;
    const piece = (mark, code, description, quantity) => ({ ...row(mark, code, description, quantity, 'ud', `Dato importado de ${catalog.sourceDocument}`), quantityLabel: partial && `${quantity} (${partial})` });
    rows.splice(1, 1,
      piece(2, 'CEL-01', 'Diagonales de celosía', total.diagonals),
      piece(2, 'CEL-02', 'Travesaños de celosía', total.horizontals),
      piece(2, 'CEL-03', 'Separadores', total.spacers),
      piece(2, 'CEL-04', 'Tornillería de celosía', total.bracingBolts),
      piece(2, 'CEL-05', 'Tornillería de placas base', total.plateBolts));
    rows.forEach((item, index) => { item.mark = index + 1; });
    if (missing.length) rows.push({ ...row(rows.length + 1, 'SIN-CEL', `Despiece pendiente para ${missing.map(m => `${m.code} (${m.heightMm} mm)`).join(', ')}`, missing.length, 'filas', 'Altura ausente en el catálogo; no se interpola'), refs: missing.map(m => m.code).join(', ') });
  }
  const extras = state.components.filter(c => c.type === 'dock' || c.type === 'guard');
  const extraGroups = new Map();
  extras.forEach(c => {
    const key = c.type;
    const defaults = c.type === 'dock'
      ? { mark: 8, code: 'LOG-01', description: 'Muelle / punto operativo representado', unit: 'ud', spec: 'Especificación del elemento pendiente' }
      : { mark: 9, code: 'SEG-01', description: 'Protección representada en plano', unit: 'ud', spec: 'Modelo, resistencia y anclaje pendientes' };
    const current = extraGroups.get(key) || { ...defaults, material: 'Pendiente de fabricante', finish: 'Pendiente de fabricante', quantity: 0, refs: [], massKg: null };
    current.quantity += 1;
    current.refs.push(c.code);
    extraGroups.set(key, current);
  });
  const pending = skipped.length ? [{ mark: 10, code: 'SIN-BOM', description: 'Despiece específico pendiente para otras familias', material: 'Pendiente de fabricante', unit: 'filas', quantity: skipped.length, spec: skipped.join(', '), finish: 'Pendiente', refs: skipped, massKg: null }] : [];
  return [...rows, ...extraGroups.values(), ...pending];
}
const BOM_WARNING = 'ANTEPROYECTO · PENDIENTE DE INGENIERÍA Y VALIDACIÓN DE FABRICANTE';
const TECHNICAL_OFFER_WARNING = 'DISEÑO PRELIMINAR — PENDIENTE DE REVISIÓN DE INGENIERÍA';
function buildPlanDxf() {
  return toDxf(currentPrims(), 150);
}

function displayQuantity(row) { return row.quantityLabel || (row.quantity == null ? 'Pendiente' : String(row.quantity)); }
function sheetText(parts, x, y, text, height=2.5) { parts.push('0','TEXT','8','ANOTACIONES','10',String(x),'20',String(y),'40',String(height),'1',escapeDxf(text)); }
function buildBomDxf() {
  const parts = dxfStart();
  sheetText(parts,20,300,'RACKDRAFT · LISTA DE MATERIALES (BOM)',5);
  sheetText(parts,20,310,BOM_WARNING,4);
  sheetText(parts,20,290,projectName,2.8);
  sheetText(parts,300,280,'CONFIGURACION DE RACKS · mm',2.5);
  state.components.filter(c => c.type === 'rack').forEach((c,i) => {
    const d = componentDimensions(c);
    sheetText(parts,300,268-i*10,`${c.code} · L${d.lengthMm} D${d.depthMm} H${d.heightMm} · N${c.levels} · carga declarada ${d.loadPerLevelKg == null ? 'sin dato' : `${d.loadPerLevelKg} kg/nivel`}`,2);
  });
  sheetText(parts,20,280,'MARCA / CODIGO',2.5);
  sheetText(parts,70,280,'DENOMINACION',2.5);
  sheetText(parts,155,280,'CANT.',2.5);
  sheetText(parts,185,280,'MATERIAL / PERFIL',2.5);
  bomRows().forEach((row,i)=>{const y=268-i*12; sheetText(parts,20,y,`${row.mark} / ${row.code}`,2.5); sheetText(parts,70,y,row.description,2.5); sheetText(parts,155,y,displayQuantity(row),2.5); sheetText(parts,185,y,`${row.material} · ${row.spec}`,2.5);});
  sheetText(parts,20,120,'MASAS Y ESPECIFICACIONES PENDIENTES DE FUENTE DE FABRICANTE',2.5);
  parts.push('0','ENDSEC','0','EOF');
  return parts.join('\n')+'\n';
}
function downloadFile(filename, content, mime) { const blob = new Blob([content], { type: mime }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function openPrintDocument(title, content, options = {}) {
  const { includeStamp = true, offerSheet = false } = options;
  const win = window.open('', '_blank');
  if (!win) { showToast('Permite ventanas emergentes para generar el PDF'); return; }
  const sheetCss = offerSheet ? '@page{size:A4 portrait;margin:12mm}@page rackOfferSheet{size:A3 landscape;margin:0}@media print{body{padding:0}.offer-sheet-page{page:rackOfferSheet;break-before:page;break-after:page;page-break-before:always;page-break-after:always;width:420mm;height:297mm;margin:0}.offer-sheet-page img{display:block;width:420mm;height:297mm;max-width:none}}' : '';
  const stamp = includeStamp ? '<div class="stamp">RackDraft · Diseño preliminar — pendiente de revisión de ingeniería · Este documento no incluye precios</div>' : '';
  win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:Arial,sans-serif;color:#172329;padding:28px}h1{font-size:20px;border-bottom:2px solid #d18a3e;padding-bottom:10px}h2{font-size:12px;color:#60747c;margin-top:24px}table{width:100%;border-collapse:collapse;font-size:11px;margin-top:12px}th{background:#172329;color:#fff;text-align:left}th,td{border:1px solid #b7c1c0;padding:8px}small{color:#60747c}.stamp{margin-top:30px;font-size:10px;color:#60747c;border-top:1px solid #b7c1c0;padding-top:10px}${sheetCss}</style></head><body>${content}${stamp}</body></html>`);
  win.document.close(); win.focus(); setTimeout(() => win.print(), 350);
}
function planPdf() {
  const rack = viewRack();
  const title = meta.sheetTitle || (state.view === 'Planta' ? 'Planta de implantación' : `${state.view} ${rack?.code ?? ''}`);
  let sheet;
  try {
    sheet = sheetSvg(currentPrims(), { project: projectName, client: meta.client, revision: meta.revision, tolerance: meta.tolerance, title, author: meta.author, scale: meta.scale, date: new Date().toLocaleDateString('es-ES'), warning: BOM_WARNING });
  } catch (error) { showToast(error.message); return; }
  const win = window.open('', '_blank');
  if (!win) { showToast('Permite ventanas emergentes para generar el PDF'); return; }
  win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(projectName)} · ${esc(title)}</title><style>@page{size:A3 landscape;margin:0}body{margin:0}svg{display:block;width:420mm;height:296mm}</style></head><body>${sheet}</body></html>`);
  win.document.close();
  setTimeout(() => win.print(), 350);
}
function rackConfigurationRows() {
  return state.components.filter(c => c.type === 'rack').map(c => {
    const d = componentDimensions(c);
    const declared = d.loadPerLevelKg == null ? 'Sin dato declarado' : `${d.loadPerLevelKg.toLocaleString('es-ES')} kg/nivel declarados (no admisibles)`;
    return `<tr><td>${esc(c.code)}</td><td>${d.lengthMm} × ${d.depthMm} × ${d.heightMm} mm</td><td>${c.levels}</td><td>${declared}</td></tr>`;
  }).join('');
}
function bomPdf() {
  const configurations = rackConfigurationRows() || '<tr><td colspan="4">No hay racks en el plano.</td></tr>';
  const rows = bomRows().map(item => `<tr><td>${item.mark}</td><td>${esc(item.code)}</td><td>${esc(item.description)}</td><td>${esc(item.material)}</td><td>${esc(displayQuantity(item))}</td><td>${esc(item.unit)}</td><td>${esc(item.spec)}</td><td>Pendiente</td></tr>`).join('');
  openPrintDocument('RackDraft · BOM preliminar', `<h1>Desglose preliminar de componentes</h1><p><b>${BOM_WARNING}</b></p><p><b>${esc(projectName)}</b><br><small>Las cantidades convencionales son recuentos geométricos orientativos. Masas, materiales, perfiles, uniones y anclajes quedan pendientes si no existe fuente trazable.</small></p><h2>Configuración de filas</h2><table><thead><tr><th>Elemento</th><th>L × D × H</th><th>Niveles</th><th>Carga declarada por nivel</th></tr></thead><tbody>${configurations}</tbody></table><h2>Componentes</h2><table><thead><tr><th>Marca</th><th>Código</th><th>Denominación</th><th>Fabricante</th><th>Cantidad</th><th>Ud.</th><th>Especificación / fuente</th><th>Masa/pieza</th></tr></thead><tbody>${rows || '<tr><td colspan="8">Sin componentes de estantería desglosables.</td></tr>'}</tbody></table>`);
}
function renderSourceRegistry() {
  const roleNames = {
    material_secundario_requiere_contraste: 'Compendio secundario; contrastar con fuente aplicable',
    referencia_normativa_pendiente_de_verificacion: 'Referencia normativa; versión/página pendiente',
    referencia_normativa_o_guia_pendiente_de_version: 'Normativa/guía; versión pendiente',
    fuente_de_fabricante_pendiente_de_extraccion_y_validacion: 'Fuente de fabricante; dato por extraer/verificar',
  };
  const summary = summarizeTechnicalRegistry(technicalSources, technicalDatumRecords);
  document.querySelector('#sourceRegistryList').innerHTML = `<p>${technicalSources.notice}</p><p><strong>Estado del registro:</strong> ${summary.documentSourceCount} fuentes inventariadas; ${summary.pendingDocumentVerificationCount} con verificación pendiente. ${summary.technicalDatumCount} extractos técnicos estructurados, ${summary.verifiedTechnicalDatumCount} con procedencia y revisión completas. El motor estructural APR está ${summary.structuralCalculationStatus.replaceAll('_', ' ')}; no hay cargas admisibles calculadas.</p><ol>${technicalSources.sources.map(source => `<li><strong>${esc(source.file_name)}</strong><small>${esc(roleNames[source.role] || 'Pendiente de clasificación')} · estado: ${esc(source.verification)}</small></li>`).join('')}</ol>`;
}
function refreshExportModal() {
  const rows = bomRows();
  const configurations = state.components.filter(c => c.type === 'rack').map(c => {
    const d = componentDimensions(c);
    const declared = d.loadPerLevelKg == null ? 'Carga admisible pendiente' : `${d.loadPerLevelKg.toLocaleString('es-ES')} kg/nivel declarados`;
    const height = c.heightMm == null ? 'H pendiente' : `H ${d.heightMm} mm`;
    return `<div class="bom-row"><span class="mono">${esc(c.code)}</span><span>${engineeringSystemNames[c.systemType] || c.systemType} · ${c.bays} módulos · ${c.levels} niveles · L ${d.lengthMm} × P ${d.depthMm} mm · ${height}</span><strong>${declared}</strong></div>`;
  }).join('');
  document.querySelector('#export-component-count').textContent = state.components.length;
  document.querySelector('#export-bom-count').textContent = rows.length;
  document.querySelector('#export-scale-summary').textContent = meta.scale == null ? 'Auto' : `1:${meta.scale}`;
  document.querySelector('#bomPreview').innerHTML = `<p><strong>${BOM_WARNING}</strong></p><p>${catalog ? `Fuente: ${esc(catalog.manufacturer)} · ${esc(catalog.sourceDocument)} · ${esc(catalog.sourceEdition)} · p./tabla ${esc(catalog.sourcePage)}` : 'Sin catálogo de fabricante trazable: perfiles, materiales y masas pendientes.'}</p>${configurations}${rows.map(item => `<div class="bom-row"><span class="mono">${esc(item.code)}</span><span>${esc(item.description)}<small> · masa: pendiente</small></span><strong>${esc(displayQuantity(item))} ${esc(item.unit)}</strong></div>`).join('')}`;
  renderSourceRegistry();
}
function technicalReportModel() {
  const scenario = calculateEngineering();
  const p = scenario.p;
  const summary = buildTechnicalSummary(projectName, state.components, technicalSources.sourceCount, scenario.loadEstimate);
  const unitName = { europalet: 'Europalet EPAL · 800 × 1200 mm', industrial: 'Palet industrial · 1000 × 1200 mm', caja_euro: 'Caja Eurobox · 600 × 400 mm', carga_larga: 'Perfil / haz largo', archivo: 'Bandeja de archivo / documentos' }[p.unit] || p.unit;
  const loadUnitLabel = scenario.sys.id === 'movil' ? 'bandeja' : 'posición';
  const equipmentName = { contrapesada: 'Carretilla contrapesada', retractil: 'Carretilla retráctil', trilateral: 'Trilateral VNA', transelevador: 'Transelevador AS/RS', manual: 'Operario / carro' }[p.equip] || p.equip;
  const layoutName = p.layout === 'doble' ? 'Doble / bloque enfrentado' : 'Simple / adosada a muro';
  const reportRack = viewRack();
  const requestedLoadText = scenario.loadEstimate.requestedGoodsKgPerLevel == null
    ? 'La demanda solicitada por nivel está pendiente de datos suficientes.'
    : `La demanda geométrica solicitada es ${scenario.loadEstimate.requestedGoodsKgPerLevel.toLocaleString('es-ES')} kg/nivel; no representa capacidad resistente.`;
  const dimensionsText = `L ${p.L} mm · H ${p.H == null ? 'pendiente' : `${p.H} mm`} · P ${p.P} mm`;
  const drawnSystems = state.components.filter(c => c.type === 'rack').map(c => {
    const d = componentDimensions(c);
    const familyName = engineeringSystemNames[c.systemType] ?? c.systemType ?? 'Familia pendiente';
    const familyFields = (systemFamilyFields[c.systemType] ?? []).map(def => `${def.label}: ${c.familyParams?.[def.key] == null ? 'pendiente' : `${c.familyParams[def.key]} ${def.unit}`}`).join('; ');
    return `${c.code} ${familyName}: ${c.bays} módulos, ${c.levels} niveles, L ${d.lengthMm} mm, H ${c.heightMm == null ? 'pendiente' : `${d.heightMm} mm`}, P ${d.depthMm} mm${familyFields ? `; ${familyFields}` : ''}`;
  });
  const drawnSystemsText = drawnSystems.length ? ` Sistemas dibujados: ${drawnSystems.join(' | ')}.` : ' No hay sistemas de almacenaje dibujados.';
  const generatedDescription = `Propuesta preliminar ${scenario.sys.name} (${scenario.sys.code}). Configuración del escenario de ingeniería: ${p.M} módulos, ${p.N} niveles, ${dimensionsText}; unidad de carga ${unitName}; disposición ${layoutName}; equipo ${equipmentName}.${drawnSystemsText} ${requestedLoadText} La capacidad admisible y la masa propia de estructura quedan pendientes de fabricante e ingeniería.`;
  const systemDescription = meta.systemDescription.trim()
    ? `${generatedDescription}\n\nAporte técnico: ${meta.systemDescription.trim()}`
    : generatedDescription;
  const noRackNote = [{ t: 'text', layer: 'ANOTACIONES', x: 0, y: 0, text: 'Sin rack de referencia en el plano' }];
  const drawingSheetSvg = offerSheetSvg({
    plan: planView(planItems(), meta.room),
    elevation: reportRack ? elevationView(drawRow(reportRack)) : noRackNote,
    profile: reportRack ? profileView(drawRow(reportRack)) : noRackNote,
    referenceCode: reportRack?.code,
  }, {
    project: projectName, client: meta.client, revision: meta.revision, tolerance: meta.tolerance,
    title: meta.sheetTitle || 'Planta, alzado y perfil', author: meta.author,
    scale: meta.scale, date: new Date().toLocaleDateString('es-ES'), warning: TECHNICAL_OFFER_WARNING,
  });
  const racks = state.components.filter(c => c.type === 'rack').map(c => {
    const d = componentDimensions(c);
    const familyName = engineeringSystemNames[c.systemType] ?? c.systemType ?? 'Pendiente';
    const familyFields = (systemFamilyFields[c.systemType] ?? []).map(def => `${def.label}: ${c.familyParams?.[def.key] == null ? 'pendiente' : `${c.familyParams[def.key]} ${def.unit}`}`).join('; ');
    return { code: c.code, family: familyName, dimensions: `${d.lengthMm} × ${d.depthMm} × ${c.heightMm == null ? 'altura pendiente' : `${d.heightMm} mm`}`, quantity: `${c.bays} módulos · ${c.levels} niveles`, spec: [familyFields, d.loadPerLevelKg == null ? 'Carga por nivel no declarada' : `${d.loadPerLevelKg.toLocaleString('es-ES')} kg/nivel declarados (no admisibles)`].filter(Boolean).join(' · ') };
  });
  const familyRows = Object.entries(summary.familyCounts).map(([family, count]) => ({ family: engineeringSystemNames[family] ?? family, quantity: String(count), status: 'Diseño preliminar · sin validación de capacidad' }));
  const components = bomRows().map(item => ({ code: item.code, description: item.description, quantity: `${displayQuantity(item)} ${item.unit}`, manufacturer: item.material, mass: 'Pendiente', source: item.refs }));
  const sources = technicalSources.sources.map(source => ({ code: source.file_name, role: source.role.replaceAll('_', ' '), status: 'Inventario; aplicabilidad/verificación pendiente' }));
  return {
    projectName,
    date: new Date().toLocaleDateString('es-ES'),
    systemDescription,
    drawingSheetSvg,
    summary,
    scenario: { name: scenario.sys.name, code: scenario.sys.code, lengthMm: p.L, heightMm: p.H, depthMm: p.P, modules: p.M, levels: p.N, unitName, loadUnitLabel, equipmentName, layoutName, declaredLoadPerUnit: p.Q, estimate: scenario.loadEstimate },
    racks,
    familyRows,
    components,
    references: familyLoadReferencesFor(scenario.sys.id),
    pending: summary.pending,
    sources,
  };
}
function technicalReportPdf() {
  try {
    const model = technicalReportModel();
    openPrintDocument('RackDraft · Memoria técnica preliminar', renderTechnicalReportHtml(model), { includeStamp: false, offerSheet: true });
  } catch (error) { showToast(error.message); }
}
async function drawingSvgToPng(svgMarkup) {
  const url = URL.createObjectURL(new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image();
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('No se pudo rasterizar la lámina para Word.')); image.src = url; });
    const canvas = document.createElement('canvas');
    canvas.width = 3000; canvas.height = 2121;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No está disponible el lienzo para preparar la lámina Word.');
    context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw new Error('No se pudo crear la imagen alternativa para Word.');
    return new Uint8Array(await png.arrayBuffer());
  } finally { URL.revokeObjectURL(url); }
}
async function technicalReportWord() {
  try {
    const model = technicalReportModel();
    if (model.drawingSheetSvg) model.drawingPngFallback = await drawingSvgToPng(model.drawingSheetSvg);
    const blob = await buildTechnicalReportDocx(model);
    const safeName = cleanText(projectName).replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-|-$/g, '') || 'rackdraft';
    downloadFile(`${safeName}-memoria-tecnica-preliminar.docx`, blob, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    showToast('Memoria técnica Word descargada con lámina · pendiente de ingeniería');
  } catch (error) {
    showToast(`No se pudo generar el Word: ${error.message}`);
  }
}
function downloadSourceInventory() {
  downloadFile('rackdraft-inventario-fuentes.json', JSON.stringify({ ...technicalSources, technicalDatumRecords }, null, 2), 'application/json');
  showToast('Inventario de fuentes descargado; estados pendientes de verificación');
}
function openExportModal() { refreshExportModal(); document.querySelector('#exportModal').classList.remove('hidden'); }

document.addEventListener('click', e => {
  const actionEl = e.target.closest('[data-action]'); const toolEl = e.target.closest('[data-tool]'); const viewEl = e.target.closest('[data-view]');
  if (toolEl) { state.activeTool = toolEl.dataset.tool; updateToolButtons(); showToast(state.activeTool === 'select' ? 'Herramienta de selección activa' : 'Haz clic en el plano para colocar el elemento'); return; }
  if (viewEl) { updateView(viewEl.dataset.view); return; }
  const layerEl = e.target.closest('[data-toggle-layer]'); if (layerEl) { const key = layerEl.dataset.toggleLayer; state.hiddenLayers[key] = !state.hiddenLayers[key]; renderComponents(); return; }
  const categoryEl = e.target.closest('[data-eng-category]'); if (categoryEl) { state.engineering.category=categoryEl.dataset.engCategory; renderEngineeringPanel(); return; }
  const systemEl = e.target.closest('[data-select-system]'); if (systemEl) { selectEngineeringSystem(systemEl.dataset.selectSystem); return; }
  const presetEl = e.target.closest('[data-eng-preset]'); if (presetEl) { applyEngineeringPreset(Number(presetEl.dataset.engPreset)); return; }
  if (!actionEl) return;
  const action = actionEl.dataset.action;
  if (action === 'grid') { state.grid = !state.grid; document.querySelector('.grid-layer').style.display = state.grid ? 'block' : 'none'; actionEl.classList.toggle('active', state.grid); showToast(state.grid ? 'Rejilla visible' : 'Rejilla oculta'); }
  if (action === 'snap') { state.snap = !state.snap; actionEl.classList.toggle('active', state.snap); showToast(state.snap ? 'Snap de 100 mm activo' : 'Snap desactivado'); }
  if (action === 'zoom-in' || action === 'zoom-out') { state.zoom = Math.max(50, Math.min(150, state.zoom + (action === 'zoom-in' ? 10 : -10))); document.querySelector('.zoom-value').textContent = `${state.zoom}%`; svg.style.transform = `scale(${state.zoom/100})`; showToast(`Zoom ${state.zoom}%`); }
  if (action === 'fit') { state.zoom = 100; svg.style.transform = 'scale(1)'; document.querySelector('.zoom-value').textContent = '100%'; showToast('Plano ajustado a la vista'); }
  if (action === 'undo') undo();
  if (action === 'redo') redo();
  if (action === 'engineering') openEngineering();
  if (action === 'close-engineering') document.querySelector('#engineeringModal').classList.add('hidden');
  if (action === 'apply-engineering') applyEngineeringToPlan();
  if (action === 'layers') { document.querySelector('#layersPanel').classList.toggle('hidden'); }
  if (action === 'close-inspector') document.querySelector('.workspace').classList.add('inspector-collapsed');
  if (action === 'inspector') document.querySelector('.workspace').classList.remove('inspector-collapsed');
  if (action === 'apply') applyProps();
  if (action === 'delete') { const index = state.components.findIndex(c => c.id === state.selectedId); if (index >= 0) { recordHistory(); const removed = state.components.splice(index,1)[0]; state.selectedId = state.components[0]?.id ?? null; renderComponents(); if (state.selectedId) selectComponent(state.selectedId); updateComponentCount(); showToast(`${removed.code} eliminado`); } }
  if (action === 'save') saveProject();
  if (action === 'export') openExportModal();
  if (action === 'close-export') document.querySelector('#exportModal').classList.add('hidden');
  if (action === 'export-plan-pdf') { document.querySelector('#exportModal').classList.add('hidden'); planPdf(); }
  if (action === 'export-plan-dxf') { downloadFile('rackdraft-plano.dxf', buildPlanDxf(), 'application/dxf'); showToast('Plano DXF descargado'); }
  if (action === 'export-bom-pdf') { document.querySelector('#exportModal').classList.add('hidden'); bomPdf(); }
  if (action === 'export-tech-report') { document.querySelector('#exportModal').classList.add('hidden'); technicalReportPdf(); }
  if (action === 'export-tech-word') { document.querySelector('#exportModal').classList.add('hidden'); technicalReportWord(); }
  if (action === 'export-source-inventory') downloadSourceInventory();
  if (action === 'export-project') exportProjectFile();
  if (action === 'export-bom-dxf') { downloadFile('rackdraft-bom.dxf', buildBomDxf(), 'application/dxf'); showToast('BOM DXF descargada'); }
  if (action === 'print') { showToast('Preparando documentación imprimible…'); setTimeout(() => window.print(), 400); }
  if (action === 'legend') {
    const counts = state.components.reduce((a,c) => (a[c.type]=(a[c.type]||0)+1,a), {});
    const labels = {rack:['rack','racks'], aisle:['pasillo','pasillos'], dock:['muelle','muelles'], guard:['protección','protecciones'], annotation:['nota','notas']};
    const summary = Object.entries(labels).filter(([key])=>counts[key]).map(([key,forms])=>`${counts[key]} ${forms[counts[key] === 1 ? 0 : 1]}`).join(' · ');
    showToast(summary || 'Sin elementos en el plano');
  }
  if (action === 'help') { showToast('Atajos: V selección · D cota · N nota · ⌘S guardar · ⌘Z deshacer · ⇧⌘Z rehacer'); }
});

document.addEventListener('focusin', e => {
  if (e.target.matches('#prop-code, #prop-label')) propertyEditSnapshot = snapshotComponents();
});
document.addEventListener('input', e => {
  const c = selected();
  if (!c) return;
  if (e.target.matches('#prop-code')) c.code = e.target.value;
  if (e.target.matches('#prop-label')) {
    c.label = e.target.value;
    document.querySelector('#selected-name').textContent = e.target.value;
  }
  if (e.target.matches('#prop-code, #prop-label')) renderComponents();
  if (e.target.matches('#prop-notes')) c.notes = e.target.value;
  if (e.target.matches('#prop-color')) document.querySelector('#prop-color-value').textContent = e.target.value.toUpperCase();
});
document.addEventListener('focusout', e => {
  if (!e.target.matches('#prop-code, #prop-label') || !propertyEditSnapshot) return;
  if (propertyEditSnapshot !== snapshotComponents()) recordHistory(propertyEditSnapshot);
  propertyEditSnapshot = null;
});
document.addEventListener('input', e => { const key=e.target.dataset.engParam; if(key){ state.engineering.params[key]=e.target.tagName==='SELECT'?e.target.value:(e.target.value===''?null:Number(e.target.value)); } });
document.addEventListener('change', e => {
  if (e.target.matches('#prop-system')) {
    inspectorFamilyType = e.target.value;
    renderFamilyFields(inspectorFamilyType, defaultFamilyParams(inspectorFamilyType));
  }
  const key=e.target.dataset.engParam; const layer=e.target.dataset.engLayer; if(key){ state.engineering.params[key]=e.target.tagName==='SELECT'?e.target.value:(e.target.value===''?null:Number(e.target.value)); renderEngineeringPanel(); } if(layer){ state.engineering.layers[layer]=e.target.checked; } });

document.addEventListener('keydown', e => {
  const editing = e.target.matches('input, textarea, select, [contenteditable="true"]');
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveProject(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !editing) {
    e.preventDefault();
    if (e.shiftKey) redo(); else undo();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y' && !editing) { e.preventDefault(); redo(); return; }
  if (editing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key.toLowerCase() === 'v') { state.activeTool='select'; updateToolButtons(); }
  if (e.key.toLowerCase() === 'd') { state.activeTool='dimension'; updateToolButtons(); showToast('Herramienta de cota activa'); }
  if (e.key.toLowerCase() === 'n') { state.activeTool='annotation'; updateToolButtons(); showToast('Haz clic en el plano para colocar una nota'); }
});

document.querySelector('#catalogFile').addEventListener('change', event => loadCatalogFile(event.target));
document.querySelector('#projectFile').addEventListener('change', event => importProjectFile(event.target));
document.querySelector('#projectName').addEventListener('change', event => {
  projectName = cleanText(event.target.value.trim()) || DEFAULT_NAME;
  event.target.value = projectName;
  autosave();
});
for (const id of ['#roomLength', '#roomWidth']) document.querySelector(id).addEventListener('change', () => {
  const lengthMm = Math.round(Number(document.querySelector('#roomLength').value) * 1000);
  const widthMm = Math.round(Number(document.querySelector('#roomWidth').value) * 1000);
  meta.room = lengthMm >= 1000 && widthMm >= 1000 && lengthMm <= 1_000_000 && widthMm <= 1_000_000 ? { lengthMm, widthMm } : null;
  renderComponents();
  autosave();
});
for (const [id, key] of [['#metaClient', 'client'], ['#metaRevision', 'revision'], ['#metaTolerance', 'tolerance'], ['#metaSheetTitle', 'sheetTitle'], ['#metaAuthor', 'author']]) document.querySelector(id).addEventListener('change', event => {
  meta[key] = cleanText(event.target.value.trim());
  autosave();
});
document.querySelector('#metaSystemDescription').addEventListener('input', event => {
  meta.systemDescription = cleanDescription(event.target.value);
  autosave();
});
document.querySelector('#metaScale').addEventListener('change', event => {
  meta.scale = event.target.value === '' ? null : Number(event.target.value);
  document.querySelector('#export-scale-summary').textContent = meta.scale == null ? 'Auto' : `1:${meta.scale}`;
  autosave();
});
state.components.forEach(sizeItem);
loadSavedProject();
fillMetaInputs();
document.querySelector('#projectName').value = projectName;
renderComponents();
selectComponent(state.selectedId);
updateComponentCount();
renderComponents(); selectComponent(state.selectedId); updateComponentCount(); updateHistoryButtons();

// Autoguardado: solo escribe cuando algo cambia después de abrir.
renderEngineeringPanel();
lastSaved = serialize(state.components, projectName, meta, state.engineering);
setInterval(autosave, 1500);
window.addEventListener('pagehide', autosave);
