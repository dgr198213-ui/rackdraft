import { unitsAcross, levelLoadKg } from './core/rules';
import { PX_PER_MM, rowLengthMm, rowDepthMm } from './core/model';
import { totalQuantities } from './core/bom';
import { parseCatalog, bracingTotals } from './core/catalog';
import { parseProject, serialize, cleanText, DEFAULT_NAME } from './core/project';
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
  return c;
}
const layerNames = {
  estructura: 'Estructura',
  cotas: 'Cotas',
  circulacion: 'Circulación',
  seguridad: 'Seguridad',
  anotaciones: 'Anotaciones',
};

let projectName = DEFAULT_NAME;
let lastSaved = '';
let autosaveEnabled = true;
const state = {
  activeTool: 'select',
  selectedId: 'rack-a',
  activeLayer: 'estructura',
  view: 'Planta',
  zoom: 100,
  grid: true,
  snap: true,
  layersOpen: false,
  components: [
    { id: 'rack-a', type: 'rack', code: 'R-01', x: 120, y: 150, w: 1, h: 1, bays: 3, backToBack: false, systemType: 'convencional', lengthMm: 2700, depthMm: 1100, heightMm: 4200, levels: 3, loadPerLevelKg: 2400, load: '3 × 2.400 kg', color: '#d18a3e', layer: 'estructura', label: 'Alineación rack' },
    { id: 'rack-b', type: 'rack', code: 'R-02', x: 120, y: 405, w: 1, h: 1, bays: 3, backToBack: false, systemType: 'convencional', lengthMm: 2700, depthMm: 1100, heightMm: 4200, levels: 3, loadPerLevelKg: 2400, load: '3 × 2.400 kg', color: '#d18a3e', layer: 'estructura', label: 'Alineación rack' },
    { id: 'rack-c', type: 'rack', code: 'R-03', x: 600, y: 150, w: 1, h: 1, bays: 3, backToBack: false, systemType: 'convencional', lengthMm: 2340, depthMm: 1100, heightMm: 4200, levels: 3, loadPerLevelKg: 2000, load: '3 × 2.000 kg', color: '#d18a3e', layer: 'estructura', label: 'Alineación rack' },
    { id: 'rack-d', type: 'rack', code: 'R-04', x: 600, y: 405, w: 1, h: 1, bays: 3, backToBack: false, systemType: 'convencional', lengthMm: 2340, depthMm: 1100, heightMm: 4200, levels: 3, loadPerLevelKg: 2000, load: '3 × 2.000 kg', color: '#d18a3e', layer: 'estructura', label: 'Alineación rack' },
    { id: 'aisle-a', type: 'aisle', code: 'PA-01', x: 120, y: 225, w: 1, h: 1, lengthMm: 8370, depthMm: 3200, aisleWidthMm: 3200, levels: 1, color: '#5bc0be', layer: 'circulacion', label: 'Pasillo de maniobra' },
    { id: 'dock', type: 'dock', code: 'M-01', x: 1040, y: 160, w: 60, h: 70, levels: 1, load: 'Carga / descarga', color: '#5bc0be', layer: 'circulacion', label: 'Muelle de carga' },
    { id: 'guard', type: 'guard', code: 'P-01', x: 1040, y: 340, w: 40, h: 30, levels: 1, load: 'Protección', color: '#e0b24d', layer: 'seguridad', label: 'Protección de esquina' },
  ],
  dragging: null,
  engineering: { systemId: 'convencional', category: 'todos', view: 'triple', params: { L: 2700, H: 7500, P: 1100, N: 4, M: 4, Q: 1000, unit: 'europalet', equip: 'retractil', layout: 'doble' }, layers: { steel: true, dims: true, loads: true, equip: true, safety: true, grid: true } },
};

const history = { undo: [], redo: [], limit: 50 };
let propertyEditSnapshot = null;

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
        <button class="rail-btn" data-tool="dimension" title="Cota"><span class="rail-icon dimension-icon">↔</span><span>Cota</span><kbd>D</kbd></button>
        <button class="rail-btn" data-tool="annotation" title="Anotación"><span class="rail-icon">T</span><span>Nota</span><kbd>N</kbd></button>
        <div class="rail-separator"></div>
        <button class="rail-btn" data-action="engineering" title="Ingeniería"><span class="rail-icon">⌬</span><span>Ingeniería</span></button><button class="rail-btn" data-action="layers" title="Capas"><span class="rail-icon">◫</span><span>Capas</span></button>
        <button class="rail-btn" data-action="legend" title="Leyenda"><span class="rail-icon">☷</span><span>Leyenda</span></button>
        <div class="rail-spacer"></div>
        <button class="rail-btn compact" data-action="help" title="Ayuda"><span class="rail-icon">?</span><span>Ayuda</span></button>
        <div class="sync-status"><span class="sync-dot"></span><span>Sincronizado</span></div>
      </aside>
      <main class="canvas-zone">
        <div class="canvas-header">
          <div class="view-tabs"><button class="view-tab active" data-view="Planta">01&nbsp;&nbsp; Planta</button><button class="view-tab" data-view="Alzado">02&nbsp;&nbsp; Alzado</button><button class="view-tab" data-view="Perfil">03&nbsp;&nbsp; Perfil</button></div>
          <div class="canvas-tools"><button class="mini-btn" data-action="fit">Ajustar</button><span class="tiny-divider"></span><button class="zoom-btn" data-action="zoom-out">−</button><span class="zoom-value">100%</span><button class="zoom-btn" data-action="zoom-in">+</button><span class="tiny-divider"></span><button class="mini-btn grid-switch active" data-action="grid">▦ Rejilla</button><button class="mini-btn snap-switch active" data-action="snap">⌁ Snap</button></div>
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
            <g class="axis-labels"><text x="20" y="28">N ↑</text><text x="1125" y="620">E →</text><text x="70" y="600">NAVE 02 / SECTOR A</text></g>
            <g class="building-outline"><rect x="70" y="72" width="1060" height="500" rx="2"/><path d="M70 530 H1130"/><path d="M70 540 H1130" stroke-dasharray="3 5"/></g>
            <g class="zone-labels"><text x="92" y="101">ZONA DE ALMACENAJE · PALETIZACIÓN CONVENCIONAL</text><text x="1015" y="101">LIENZO 24 × 12,8 m</text><text x="92" y="560">Losa de hormigón · tolerancia general ± 3 mm</text></g>
            <g id="aisles-layer"></g>
            <g id="dimensions-layer"></g>
            <g id="components-layer"></g>
            <g id="annotations-layer"></g>
            <g id="cursor-crosshair" opacity="0"><path d="M0 0 H1200 M0 0 V640"/></g>
          </svg>
          <div class="canvas-hint">Selecciona un elemento o elige una herramienta para empezar <span>·</span> <b>⌘ S</b> guardar</div>
        </div>
        <div class="canvas-footer"><div class="footer-stat"><span class="footer-icon">⌗</span><span>Coordenadas</span><strong id="coords">X 4.20 m&nbsp;&nbsp; Y 2.75 m</strong></div><div class="footer-stat"><span class="footer-icon">◉</span><span>Elementos</span><strong id="element-count">6 componentes</strong></div><div class="footer-stat"><span class="footer-icon">⌁</span><span>Snap activo</span><strong>100 mm</strong></div><div class="footer-spacer"></div><div class="footer-norm"><span class="green-check">✓</span> Norma de referencia <strong>EN 15620</strong><span class="footer-sep">|</span> Sistema europeo · 1er diedro</div></div>
      </main>
      <aside class="inspector">
        <div class="inspector-head"><div><span class="eyebrow">INSPECTOR</span><h2>Propiedades</h2></div><button class="close-inspector">×</button></div>
        <div class="selection-card"><div class="selection-symbol rack-symbol">▤</div><div><span class="eyebrow amber">SELECCIONADO</span><strong id="selected-name">Alineación rack</strong><span id="selected-code" class="mono muted">R-01 · Estructura</span></div><span class="selection-grip">⋮</span></div>
        <div class="inspector-scroll">
          <section class="form-section"><div class="section-title">Identificación <span>⌄</span></div><label>Identificador<input id="prop-code" value="R-01" /></label><label>Descripción<input id="prop-label" value="Alineación rack" /></label></section>
          <section class="form-section"><div class="section-title">Geometría <span>⌄</span></div><div class="field-grid"><label>Longitud L<input id="prop-length" type="number" min="900" max="15000" step="50" value="2700" /><em>mm</em></label><label>Módulos<input id="prop-bays" type="number" min="1" max="100" step="1" value="1" /><em>uds</em></label><label>Doble fila<input id="prop-double" type="checkbox" /></label><label>Profundidad D<input id="prop-depth" type="number" min="400" max="10000" step="50" value="1100" /><em>mm</em></label><label>Niveles<input id="prop-levels" type="number" min="1" max="20" step="1" value="3" /><em>uds</em></label><label>Altura total<input id="prop-height" type="number" min="100" max="35000" step="100" value="4200" /><em>mm</em></label></div><div class="hint-line">Cota nominal · <span>EN 15620</span></div></section>
          <section class="form-section"><div class="section-title">Prestaciones <span>⌄</span></div><label>Carga por nivel<div class="input-with-suffix"><input id="prop-load" type="number" min="0" max="100000" step="50" value="2400" /><span>kg</span></div></label><label>Material<div class="select-like">Acero galvanizado <span>⌄</span></div></label></section>
          <section class="form-section"><div class="section-title">Capa y representación <span>⌄</span></div><label>Capa<div class="select-like"><span class="layer-dot structure"></span>Estructura <span>⌄</span></div></label><label>Color<div class="color-row"><span class="color-swatch"></span><span class="mono">#D18A3E</span><button class="small-link">Cambiar</button></div></label></section>
          <section class="notes-section"><div class="section-title">Notas técnicas <span>⌄</span></div><textarea id="prop-notes">Verificar anclaje a losa según cálculo. Holgura vertical mínima 100 mm.</textarea></section>
        </div>
        <div class="inspector-actions"><button class="danger-btn" data-action="delete">Eliminar</button><button class="apply-btn" data-action="apply">Aplicar cambios <span>↵</span></button></div>
      </aside>
    </div>
    <div class="layers-panel hidden" id="layersPanel"><div class="panel-title"><span>Capas del plano</span><button data-action="layers">×</button></div><div class="layers-list">${Object.entries(layerNames).map(([key,name],i)=>`<div class="layer-row"><span class="layer-visibility">◉</span><span class="layer-color layer-${key}"></span><span>${name}</span><span class="layer-count">${i===0?'4':i===1?'3':i===2?'2':i===3?'1':'—'}</span></div>`).join('')}</div></div>
    <div class="export-modal hidden" id="exportModal" role="dialog" aria-modal="true" aria-labelledby="exportTitle">
      <div class="export-card">
        <div class="export-head"><div><span class="eyebrow amber">DOCUMENTACIÓN</span><h2 id="exportTitle">Exportar proyecto</h2><p>Genera entregables con escala, cotas y lista de materiales.</p></div><button class="close-inspector" data-action="close-export">×</button></div>
        <div class="export-summary"><div><span class="export-number" id="export-component-count">6</span><span>componentes en plano</span></div><div><span class="export-number" id="export-bom-count">3</span><span>familias en BOM</span></div><div><span class="export-number">1:100</span><span>escala activa</span></div></div>
        <div class="export-section-title">PLANO TÉCNICO</div>
        <div class="export-options"><button class="export-option" data-action="export-plan-pdf"><span class="file-icon pdf">PDF</span><span><strong>Plano completo</strong><small>Imprimir / guardar como PDF</small></span><span class="arrow">↗</span></button><button class="export-option" data-action="export-plan-dxf"><span class="file-icon dxf">DXF</span><span><strong>Plano CAD</strong><small>Geometría compatible con AutoCAD</small></span><span class="arrow">↓</span></button></div>
        <div class="export-section-title">LISTA DE MATERIALES · BOM</div>
        <div class="catalog-load"><button type="button" data-action="export-project">Descargar copia del proyecto</button> <label>Abrir copia <input type="file" id="projectFile" accept="application/json,.json" /></label></div>
        <label class="catalog-load">Catálogo del fabricante (archivo local) <input type="file" id="catalogFile" accept="application/json,.json" /></label>
        <div class="bom-preview" id="bomPreview"></div>
        <div class="export-options"><button class="export-option" data-action="export-bom-pdf"><span class="file-icon pdf">PDF</span><span><strong>Lista de materiales</strong><small>Cuadro BOM con cantidades y especificaciones</small></span><span class="arrow">↗</span></button><button class="export-option" data-action="export-bom-dxf"><span class="file-icon dxf">DXF</span><span><strong>BOM anotada</strong><small>Tabla técnica como entidades TEXT</small></span><span class="arrow">↓</span></button></div>
        <div class="export-foot"><span class="green-check">✓</span> Incluye referencia EN 15620 · sistema europeo · tolerancia ±3 mm</div>
      </div>
    </div>
    <div class="engineering-modal hidden" id="engineeringModal" role="dialog" aria-modal="true" aria-labelledby="engineeringTitle">
      <div class="engineering-card">
        <div class="engineering-head"><div><span class="eyebrow amber">ANÁLISIS DE INGENIERÍA</span><h2 id="engineeringTitle">Sistemas de almacenaje y racks</h2><p>Explora tipologías, escenarios y criterios de dimensionado antes de llevarlos al plano.</p></div><button class="close-inspector" data-action="close-engineering">×</button></div>
        <div class="engineering-body">
          <div class="catalog-toolbar"><div class="catalog-filters"><button class="catalog-filter active" data-eng-category="todos">Todos <span>9</span></button><button class="catalog-filter" data-eng-category="paletizacion">Paletización</button><button class="catalog-filter" data-eng-category="automatizado">Automatizados</button><button class="catalog-filter" data-eng-category="picking">Picking</button></div><span class="mono muted" id="eng-system-code">ALM-01 · FIFO / Selectivo</span></div>
          <div class="system-catalog" id="systemCatalog"></div>
          <div class="engineering-workbench">
            <section class="engineering-controls"><div class="eng-section-head"><span class="eyebrow">ESCENARIOS TIPO</span><span class="mono muted" id="eng-system-summary"></span></div><div class="preset-grid" id="presetGrid"></div><div class="eng-section-head"><span class="eyebrow">GEOMETRÍA Y CARGA</span><span class="mono muted">mm / kg</span></div><div class="eng-fields"><label>Longitud L<input type="number" data-eng-param="L" min="900" step="50"><em>mm</em></label><label>Altura H<input type="number" data-eng-param="H" min="1800" step="100"><em>mm</em></label><label>Profundidad P<input type="number" data-eng-param="P" min="400" step="50"><em>mm</em></label><label>Niveles N<input type="number" data-eng-param="N" min="2" step="1"><em>uds</em></label><label>Módulos M<input type="number" data-eng-param="M" min="1" step="1"><em>uds</em></label><label>Carga por palet/unidad Q<input type="number" data-eng-param="Q" min="20" step="10"><em>kg</em></label></div><label class="eng-select-label">Unidad de carga<select data-eng-param="unit"><option value="europalet">Europalet EPAL · 800 × 1200</option><option value="industrial">Palet industrial · 1000 × 1200</option><option value="caja_euro">Caja Eurobox · 600 × 400</option><option value="carga_larga">Perfil / haz largo</option></select></label><label class="eng-select-label">Equipo y gálibo<select data-eng-param="equip"><option value="contrapesada">Contrapesada · Ast 3450</option><option value="retractil">Retráctil · Ast 2850</option><option value="trilateral">Trilateral VNA · Ast 1750</option><option value="transelevador">Transelevador AS/RS · Ast 1550</option><option value="manual">Operario / carro · Ast 1200</option></select></label><label class="eng-select-label">Disposición<select data-eng-param="layout"><option value="doble">Doble / bloque enfrentado</option><option value="simple">Simple / adosada a muro</option></select></label></section>
            <section class="engineering-results"><div class="eng-kpis"><div><span>CAPACIDAD</span><strong id="eng-capacity">—</strong><small>unidades de carga</small></div><div><span>LINEAL</span><strong id="eng-linear">—</strong><small id="eng-linear-sub">m · pasillo —</small></div><div><span>DENSIDAD</span><strong id="eng-density">—</strong><small>aprovechamiento útil</small></div><div><span>CARGA</span><strong id="eng-load">—</strong><small>kg por módulo</small></div></div><div class="eng-result-head"><div><span class="eyebrow">CONTROL NORMATIVO</span><strong id="eng-compliance">—</strong></div><span class="mono muted">EN 15620 · EN 15512</span></div><div class="norm-list" id="engNormList"></div><div class="layer-toggles"><span class="eyebrow">CAPAS DE LA LÁMINA</span><div><label><input type="checkbox" data-eng-layer="steel" checked> Estructura</label><label><input type="checkbox" data-eng-layer="dims" checked> Cotas</label><label><input type="checkbox" data-eng-layer="loads" checked> Cargas</label><label><input type="checkbox" data-eng-layer="equip" checked> Gálibo</label><label><input type="checkbox" data-eng-layer="safety" checked> Seguridad</label></div></div></section>
          </div>
        </div>
        <div class="engineering-foot"><span><span class="green-check">✓</span> Parámetros de referencia, no sustituyen el cálculo estructural firmado.</span><button class="apply-engineering" data-action="apply-engineering">Aplicar al plano <span>↗</span></button></div>
      </div>
    </div>
    <div class="toast" id="toast"></div>
  </div>
`;

const svg = document.querySelector('#drawingCanvas');
const componentsLayer = document.querySelector('#components-layer');
const toast = document.querySelector('#toast');

function loadSavedProject() {
  try {
    const saved = localStorage.getItem('rackdraft-project-v2') ?? localStorage.getItem('rackdraft-project');
    if (!saved) return;
    const { components, migrated, name } = parseProject(saved);
    projectName = name;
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
    const text = serialize(state.components, projectName);
    localStorage.setItem('rackdraft-project-v2', text);
    lastSaved = text;
    autosaveEnabled = true;
    document.querySelector('#saveStatus').textContent = `Guardado a las ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
    if (silent !== true) showToast('Proyecto guardado localmente');
  } catch (error) {
    showToast(`No se pudo guardar el proyecto: ${error.message}`);
  }
}

function autosave() {
  if (autosaveEnabled && !state.dragging && serialize(state.components, projectName) !== lastSaved) saveProject(true);
}

function exportProjectFile() {
  const slug = projectName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'proyecto';
  downloadFile(`${slug}.rackdraft.json`, serialize(state.components, projectName), 'application/json');
  showToast('Copia del proyecto descargada');
}

async function importProjectFile(input) {
  const file = input.files?.[0];
  if (!file) return;
  try {
    const { components, name } = parseProject(await file.text());
    recordHistory();
    projectName = name;
    document.querySelector('#projectName').value = name;
    state.components = components.map(sizeItem);
    state.selectedId = state.components[0]?.id ?? null;
    renderComponents();
    selectComponent(state.selectedId);
    updateComponentCount();
    refreshExportModal();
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
  const loadMatch = String(c.load ?? '').match(/[×x]\s*([\d.,]+)/i);
  const parsedLoad = loadMatch ? Number(loadMatch[1].replace(/\./g, '').replace(',', '.')) : 0;
  return {
    lengthMm: Number.isFinite(Number(c.lengthMm)) ? Number(c.lengthMm) : Math.round(c.w / PX_PER_MM),
    depthMm: c.type === 'aisle' && Number.isFinite(Number(c.aisleWidthMm)) ? Number(c.aisleWidthMm) : Number.isFinite(Number(c.depthMm)) ? Number(c.depthMm) : Math.round(c.h / PX_PER_MM),
    heightMm: Number.isFinite(Number(c.heightMm)) ? Number(c.heightMm) : (c.type === 'rack' ? 4200 : Math.round(c.h * 12.8)),
    loadPerLevelKg: Number.isFinite(Number(c.loadPerLevelKg)) ? Number(c.loadPerLevelKg) : parsedLoad,
  };
}

const engineeringCatalog = [
  { id:'convencional', code:'ALM-01', category:'paletizacion', name:'Paletización convencional', flow:'FIFO / Selectivo', meta:'Palets · acceso directo', summary:'Bastidores y largueros para acceso individual a cada paleta.', defaults:{L:2700,H:7500,P:1100,N:4,M:4,Q:1000,unit:'europalet',equip:'retractil',layout:'doble'}, presets:[['Nave logística 7,5 m',{L:2700,H:7500,P:1100,N:4,M:4,Q:1000,unit:'europalet',equip:'retractil',layout:'doble'}],['Pasillo estrecho VNA 11 m',{L:2700,H:11000,P:1100,N:6,M:5,Q:1000,unit:'europalet',equip:'trilateral',layout:'doble'}]], density:48, selectivity:100, minX:75, minY:100},
  { id:'compacta', code:'ALM-02', category:'paletizacion', name:'Compacta Drive-In', flow:'LIFO / FIFO', meta:'Palets masivos', summary:'Bloque compacto sin pasillos internos, con calles de carga profundas.', defaults:{L:1350,H:7200,P:4800,N:4,M:4,Q:1000,unit:'europalet',equip:'contrapesada',layout:'simple'}, presets:[['Cámara frigorífica 4 fondo',{L:1350,H:7200,P:4800,N:4,M:4,Q:1000,unit:'europalet',equip:'contrapesada',layout:'simple'}],['Bloque masivo 6 fondo',{L:1350,H:8800,P:7200,N:5,M:5,Q:1100,unit:'industrial',equip:'retractil',layout:'simple'}]], density:82, selectivity:24, minX:75, minY:100},
  { id:'pushback', code:'ALM-03', category:'paletizacion', name:'Push-Back', flow:'LIFO dinámico', meta:'Palets en carros', summary:'Canales inclinados con carros telescópicos para alta densidad frontal.', defaults:{L:1350,H:7000,P:4800,N:4,M:4,Q:1000,unit:'europalet',equip:'retractil',layout:'doble'}, presets:[['4 palets fondo',{L:1350,H:7000,P:4800,N:4,M:4,Q:1000,unit:'europalet',equip:'retractil',layout:'doble'}],['5 palets fondo pesado',{L:1400,H:8400,P:6000,N:4,M:4,Q:1200,unit:'industrial',equip:'contrapesada',layout:'simple'}]], density:76, selectivity:42, minX:75, minY:120},
  { id:'dinamica', code:'ALM-04', category:'paletizacion', name:'Dinámica por gravedad', flow:'FIFO estricto', meta:'Palets sobre rodillos', summary:'Camas de rodillos con pendiente y frenos para rotación estricta.', defaults:{L:2700,H:6800,P:6200,N:4,M:3,Q:1000,unit:'europalet',equip:'retractil',layout:'simple'}, presets:[['Alimentación 5 fondo',{L:2700,H:6800,P:6200,N:4,M:3,Q:1000,unit:'europalet',equip:'retractil',layout:'simple'}],['Pulmón expedición',{L:2700,H:7400,P:9800,N:4,M:4,Q:900,unit:'europalet',equip:'contrapesada',layout:'simple'}]], density:72, selectivity:45, minX:75, minY:125},
  { id:'shuttle', code:'ALM-05', category:'automatizado', name:'Pallet Shuttle', flow:'FIFO / LIFO', meta:'Carro satélite', summary:'Estructura compacta servida por carro motorizado sobre raíles.', defaults:{L:1400,H:9200,P:9600,N:5,M:4,Q:1200,unit:'europalet',equip:'retractil',layout:'simple'}, presets:[['Calle 8 palets',{L:1400,H:9200,P:9600,N:5,M:4,Q:1200,unit:'europalet',equip:'retractil',layout:'simple'}],['Túnel 12 palets',{L:1400,H:10800,P:14400,N:6,M:4,Q:1000,unit:'europalet',equip:'retractil',layout:'simple'}]], density:88, selectivity:30, minX:75, minY:100},
  { id:'autoportante', code:'ALM-06', category:'automatizado', name:'Autoportante AS/RS', flow:'Automático', meta:'Gran altura', summary:'Estantería que soporta cubierta y cerramientos, operada por transelevador.', defaults:{L:2700,H:22000,P:1100,N:11,M:6,Q:1000,unit:'europalet',equip:'transelevador',layout:'doble'}, presets:[['Silo 22 m',{L:2700,H:22000,P:1100,N:11,M:6,Q:1000,unit:'europalet',equip:'transelevador',layout:'doble'}],['Gran silo 28 m',{L:2700,H:28000,P:1100,N:14,M:8,Q:1200,unit:'industrial',equip:'transelevador',layout:'doble'}]], density:74, selectivity:92, minX:100, minY:125},
  { id:'cantilever', code:'ALM-07', category:'automatizado', name:'Cantilever', flow:'Acceso frontal', meta:'Perfiles y cargas largas', summary:'Columnas con brazos en voladizo para tubos, madera y cargas largas.', defaults:{L:1500,H:5200,P:1200,N:4,M:4,Q:800,unit:'carga_larga',equip:'contrapesada',layout:'doble'}, presets:[['Perfiles acero 6 m',{L:1500,H:5200,P:1200,N:4,M:4,Q:800,unit:'carga_larga',equip:'contrapesada',layout:'doble'}],['Tableros madera',{L:1250,H:4400,P:1400,N:4,M:4,Q:650,unit:'carga_larga',equip:'retractil',layout:'simple'}]], density:54, selectivity:95, minX:100, minY:120},
  { id:'media', code:'ALM-08', category:'picking', name:'Media carga', flow:'Picking manual', meta:'Cajas y entreplanta', summary:'Estantería modular para recambios, archivo, ferretería y entreplantas.', defaults:{L:2000,H:3000,P:800,N:4,M:4,Q:120,unit:'caja_euro',equip:'manual',layout:'doble'}, presets:[['Módulo manual 3 m',{L:2000,H:3000,P:800,N:4,M:4,Q:120,unit:'caja_euro',equip:'manual',layout:'doble'}],['Pasillo elevado',{L:2200,H:5400,P:900,N:7,M:4,Q:110,unit:'caja_euro',equip:'manual',layout:'doble'}]], density:58, selectivity:100, minX:50, minY:75},
  { id:'ligera', code:'ALM-09', category:'picking', name:'Carga ligera / Picking', flow:'FIFO intensivo', meta:'Cajas pequeñas', summary:'Anaqueles o roldanas inclinadas para preparación de pedidos.', defaults:{L:1200,H:2200,P:600,N:5,M:5,Q:35,unit:'caja_euro',equip:'manual',layout:'doble'}, presets:[['Anaquel estándar',{L:1200,H:2200,P:600,N:5,M:5,Q:35,unit:'caja_euro',equip:'manual',layout:'doble'}],['Picking dinámico',{L:1500,H:2400,P:1600,N:4,M:4,Q:40,unit:'caja_euro',equip:'manual',layout:'simple'}]], density:62, selectivity:100, minX:40, minY:60},
];
const engUnits = { europalet:{w:800,d:1200,h:1450}, industrial:{w:1000,d:1200,h:1500}, caja_euro:{w:600,d:400,h:320}, carga_larga:{w:320,d:320,h:280} };
const engEquip = { contrapesada:{name:'Contrapesada',ast:3450,maxH:9500}, retractil:{name:'Retráctil',ast:2850,maxH:13000}, trilateral:{name:'Trilateral VNA',ast:1750,maxH:16000}, transelevador:{name:'Transelevador AS/RS',ast:1550,maxH:35000}, manual:{name:'Operario / carro',ast:1200,maxH:3200} };

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function selected() { return state.components.find(c => c.id === state.selectedId); }
function esc(text) { return String(text).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[ch])); }

function componentViewBox(c) {
  if (state.view === 'Planta') return { x: c.x, y: c.y, w: c.w, h: c.h };
  if (c.type === 'aisle') {
    const dimensions = componentDimensions(c);
    const spanMm = state.view === 'Alzado' ? dimensions.lengthMm : dimensions.depthMm;
    const maxWidth = state.view === 'Alzado' ? 760 : 400;
    return { x: c.x, y: 540, w: Math.max(60, Math.min(maxWidth, spanMm / 9)), h: 8 };
  }
  if (c.type !== 'rack') return { x: c.x, y: c.y, w: c.w, h: c.h };

  const dimensions = componentDimensions(c);
  const rows = [...new Set(state.components.filter(item => item.type === 'rack').map(item => item.y))].sort((a, b) => a - b);
  const row = Math.max(0, rows.indexOf(c.y));
  const height = Math.max(90, Math.min(250, dimensions.heightMm / 22));
  const baseY = 305 + row * 235;
  if (state.view === 'Alzado') {
    return { x: c.x, y: baseY - height, w: Math.max(90, Math.min(760, rowLengthMm({ bays: c.bays, bayClearMm: c.lengthMm }) / 20)), h: height };
  }
  return { x: c.x, y: baseY - height, w: Math.max(60, Math.min(210, dimensions.depthMm / 9)), h: height };
}

function rackProjectionMarkup(c, selectedClass) {
  const d = componentDimensions(c), box = componentViewBox(c), bottom = box.y + box.h;
  const bays = state.view === 'Perfil' ? 1 : c.bays;
  const bayWidth = box.w / bays;
  const levelY = level => bottom - 9 - (level + 1) * ((box.h - 18) / c.levels);
  const beams = Array.from({ length: c.levels }, (_, i) => `M${box.x} ${levelY(i)} H${box.x + box.w}`).join(' ');
  let pallets = '';
  for (let bay = 0; bay < bays; bay++) {
    for (let level = 0; level < c.levels; level++) {
      const inset = Math.max(4, bayWidth * .18);
      pallets += `<rect class="pallet" x="${box.x + bay * bayWidth + inset}" y="${levelY(level) - 8}" width="${Math.max(4, bayWidth - inset * 2)}" height="8" rx="1"/>`;
    }
  }
  return `<g class="component rack-component projected-rack${selectedClass}" data-id="${c.id}" tabindex="0"><title>${esc(c.code)} · ${d.lengthMm} × ${d.depthMm} × ${d.heightMm} mm · ${c.levels} niveles</title><rect class="component-hit" x="${box.x - 8}" y="${box.y - 8}" width="${box.w + 16}" height="${box.h + 16}"/><path class="rack-frame" d="M${box.x} ${bottom} V${box.y} M${box.x + box.w} ${bottom} V${box.y} M${box.x} ${bottom - 8} H${box.x + box.w} ${beams}"/><path class="rack-brace" d="M${box.x + 5} ${box.y + 8} L${box.x + box.w / 2} ${bottom - 8} M${box.x + box.w / 2} ${box.y + 8} L${box.x + box.w - 5} ${bottom - 8}"/>${pallets}<rect class="component-label-bg" x="${box.x + 5}" y="${box.y - 25}" width="116" height="17" rx="2"/><text class="component-label" x="${box.x + 10}" y="${box.y - 13}">${esc(c.code)} · ${state.view.toUpperCase()}</text>${c.id === state.selectedId ? `<rect class="selection-box" x="${box.x - 10}" y="${box.y - 10}" width="${box.w + 20}" height="${box.h + 20}"/>` : ''}</g>`;
}

function componentMarkup(c) {
  const selectedClass = c.id === state.selectedId ? ' selected' : '';
  if (c.type === 'rack' && state.view !== 'Planta') return rackProjectionMarkup(c, selectedClass);
  if (c.type === 'aisle') {
    const box = componentViewBox(c), dimensions = componentDimensions(c), midY = box.y + box.h / 2;
    return `<g class="component aisle-component${selectedClass}" data-id="${c.id}" tabindex="0"><title>${esc(c.code)} · ${esc(c.label)} · ${dimensions.lengthMm} × ${dimensions.depthMm} mm</title><rect class="component-hit" x="${box.x - 7}" y="${box.y - 7}" width="${box.w + 14}" height="${box.h + 14}"/><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="2" fill="rgba(91,192,190,.11)" stroke="#5bc0be" stroke-width="1.5" stroke-dasharray="6 4"/><path d="M${box.x + 8} ${midY} H${box.x + box.w - 8}" stroke="#5bc0be" stroke-width="1" stroke-dasharray="12 6"/><text x="${box.x + box.w / 2}" y="${midY + 4}" text-anchor="middle" fill="#8bd5d0" font-family="monospace" font-size="10">${esc(c.label.toUpperCase())} · ${dimensions.depthMm.toLocaleString('es-ES')} mm</text><text x="${box.x + 6}" y="${box.y - 6}" fill="#e9b15d" font-family="monospace" font-size="9">${esc(c.code)}</text>${c.id === state.selectedId ? `<rect class="selection-box" x="${box.x - 3}" y="${box.y - 3}" width="${box.w + 6}" height="${box.h + 6}"/>` : ''}</g>`;
  }
  if (c.type === 'annotation') {
    const box = componentViewBox(c), cx = box.x + 9, cy = box.y + 10;
    return `<g class="component annotation-component${selectedClass}" data-id="${c.id}" tabindex="0"><title>${esc(c.code)} · ${esc(c.label)}</title><rect class="component-hit" x="${box.x - 8}" y="${box.y - 8}" width="${Math.max(150, box.w + 16)}" height="${Math.max(32, box.h + 16)}"/><circle cx="${cx}" cy="${cy}" r="9" fill="#1b282e" stroke="#f0a34b" stroke-width="1.5"/><text x="${cx}" y="${cy + 3}" text-anchor="middle" fill="#f0a34b" font-family="monospace" font-size="9">N</text><path d="M${cx + 9} ${cy} H${box.x + 24}" stroke="#c28d4c" stroke-width="1"/><text x="${box.x + 28}" y="${cy + 4}" fill="#e9b15d" font-family="Inter, sans-serif" font-size="11">${esc(c.label)}</text><text x="${box.x + 28}" y="${cy + 17}" fill="#82969a" font-family="monospace" font-size="8">${esc(c.code)}</text>${c.id === state.selectedId ? `<rect class="selection-box" x="${box.x - 3}" y="${box.y - 3}" width="${Math.max(155, box.w + 6)}" height="${Math.max(37, box.h + 6)}"/>` : ''}</g>`;
  }
  if (c.type === 'rack') {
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
    return `<g class="component rack-component${selectedClass}" data-id="${c.id}" tabindex="0"><title>${esc(c.code)} · ${dimensions.lengthMm} × ${dimensions.depthMm} × ${dimensions.heightMm} mm · ${c.levels} niveles · ${dimensions.loadPerLevelKg} kg por nivel</title><rect class="component-hit" x="${c.x-8}" y="${c.y-8}" width="${c.w+16}" height="${c.h+16}"/><path class="rack-frame" d="M${c.x} ${c.y+c.h} V${c.y} M${c.x+c.w} ${c.y+c.h} V${c.y} M${c.x} ${c.y+c.h-8} H${c.x+c.w} ${beams}"/><path class="rack-brace" d="M${c.x+8} ${c.y+10} L${c.x+c.w/2} ${c.y+c.h-9} M${c.x+c.w/2} ${c.y+10} L${c.x+c.w-8} ${c.y+c.h-9}"/>${pallets}<rect class="component-label-bg" x="${c.x+8}" y="${c.y-27}" width="136" height="18" rx="2"/><text class="component-label" x="${c.x+14}" y="${c.y-14}">${esc(c.code)}</text>${c.id === state.selectedId ? `<rect class="selection-box" x="${c.x-10}" y="${c.y-10}" width="${c.w+20}" height="${c.h+20}"/><circle class="handle" cx="${c.x-10}" cy="${c.y-10}" r="4"/><circle class="handle" cx="${c.x+c.w+10}" cy="${c.y+c.h+10}" r="4"/>` : ''}</g>`;
  }
  if (c.type === 'dock') return `<g class="component dock-component${selectedClass}" data-id="${c.id}"><rect class="component-hit" x="${c.x-8}" y="${c.y-8}" width="${c.w+16}" height="${c.h+16}"/><rect class="dock-shape" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="2"/><path d="M${c.x+c.w*.15} ${c.y+c.h*.16} H${c.x+c.w*.85} M${c.x+c.w*.15} ${c.y+c.h*.31} H${c.x+c.w*.85} M${c.x+c.w*.15} ${c.y+c.h*.46} H${c.x+c.w*.85}"/><path class="dock-arrow" d="M${c.x+c.w/2} ${c.y+c.h*.82} v-${c.h*.22} m0 0 -8 8 m8-8 8 8"/><text x="${c.x+c.w/2}" y="${c.y+c.h*.9}" text-anchor="middle">MUELLE</text><rect class="component-label-bg" x="${c.x+8}" y="${c.y-27}" width="72" height="18" rx="2"/><text class="component-label" x="${c.x+14}" y="${c.y-14}">${esc(c.code)}</text></g>`;
  return `<g class="component guard-component${selectedClass}" data-id="${c.id}"><rect class="component-hit" x="${c.x-8}" y="${c.y-8}" width="${c.w+16}" height="${c.h+16}"/><rect class="guard-shape" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="3"/><path d="M${c.x+c.w*.22} ${c.y+c.h*.17}v${c.h*.66} M${c.x+c.w*.5} ${c.y+c.h*.17}v${c.h*.66} M${c.x+c.w*.78} ${c.y+c.h*.17}v${c.h*.66}"/><text x="${c.x+c.w/2}" y="${c.y+c.h/2+4}" text-anchor="middle">PROTECCIÓN</text><rect class="component-label-bg" x="${c.x+8}" y="${c.y-27}" width="72" height="18" rx="2"/><text class="component-label" x="${c.x+14}" y="${c.y-14}">${esc(c.code)}</text></g>`;
}

function renderDimension() {
  const c = selected();
  const layer = document.querySelector('#dimensions-layer');
  if (!c || c.type !== 'rack') { layer.innerHTML = ''; return; }
  const y = c.y - 36, end = c.x + c.w;
  layer.innerHTML = `<g class="dimension-line"><path d="M${c.x} ${y - 8} V${c.y} M${end} ${y - 8} V${c.y} M${c.x} ${y} H${end}"/><text x="${c.x + c.w / 2}" y="${y - 6}" text-anchor="middle">${c.bays} × ${c.lengthMm} · total ${Math.round(c.w / PX_PER_MM)} mm · fondo ${Math.round(c.h / PX_PER_MM)} mm</text></g>`;
}
function fitCanvas() {
  if (state.dragging) return; // cambiar el viewBox durante el arrastre desplazaría la pieza
  const right = Math.max(1200, ...state.components.map(c => c.x + c.w + 60));
  const bottom = Math.max(640, ...state.components.map(c => c.y + c.h + 60));
  document.querySelector('#drawingCanvas').setAttribute('viewBox', state.view === 'Planta' ? `0 0 ${right} ${bottom}` : '0 0 1200 640');
}
function renderComponents() {
  fitCanvas();
  renderDimension();
  componentsLayer.innerHTML = state.components.filter(c => c.layer === state.activeLayer || c.id === state.selectedId || state.activeLayer === 'estructura').map(componentMarkup).join('');
  componentsLayer.querySelectorAll('.component').forEach(el => {
    el.addEventListener('pointerdown', startDrag);
    el.addEventListener('click', () => selectComponent(el.dataset.id));
  });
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
  document.querySelector('#prop-length').value = dimensions.lengthMm;
  document.querySelector('#prop-depth').value = dimensions.depthMm;
  document.querySelector('#prop-levels').value = c.levels;
  for (const id of ['#prop-bays', '#prop-double']) document.querySelector(id).closest('label').hidden = c.type !== 'rack';
  document.querySelector('#prop-bays').value = c.bays ?? 1;
  document.querySelector('#prop-double').checked = c.backToBack === true;
  document.querySelector('#prop-height').value = dimensions.heightMm;
  document.querySelector('#prop-load').value = dimensions.loadPerLevelKg;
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
  if (!['rack', 'aisle', 'annotation'].includes(state.activeTool) || e.target.closest('.component')) return;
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
    rack: { prefix:'R', type:'rack', x:350, y:235, w:1, h:1, bays:1, backToBack:false, systemType:'convencional', lengthMm:2340, depthMm:1100, heightMm:4200, levels:3, loadPerLevelKg:2400, load:'3 × 2.400 kg', color:'#d18a3e', layer:'estructura', label:'Nueva alineación rack' },
    aisle: { prefix:'PA', type:'aisle', x:350, y:285, w:1, h:1, lengthMm:3780, depthMm:3200, aisleWidthMm:3200, heightMm:0, levels:1, loadPerLevelKg:0, color:'#5bc0be', layer:'circulacion', label:'Pasillo de maniobra' },
    annotation: { prefix:'N', type:'annotation', x:760, y:430, w:180, h:32, lengthMm:1620, depthMm:400, heightMm:0, levels:1, loadPerLevelKg:0, color:'#e0b24d', layer:'anotaciones', label:'Nueva nota técnica' },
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
    c.x = Math.max(0, Math.min(1200 - c.w, Math.round((position.x - c.w / 2) / snap) * snap));
    c.y = Math.max(0, Math.min(640 - c.h, Math.round((position.y - c.h / 2) / snap) * snap));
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
    heightMm: Number(document.querySelector('#prop-height').value),
    loadPerLevelKg: Number(document.querySelector('#prop-load').value),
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
      !Number.isFinite(values.heightMm) || values.heightMm < 100 || values.heightMm > 35000 ||
      !Number.isFinite(values.loadPerLevelKg) || values.loadPerLevelKg < 0 || values.loadPerLevelKg > 100000))) {
    showToast('Revisa las dimensiones, niveles y carga antes de aplicar.');
    return;
  }

  const bays = Number(document.querySelector('#prop-bays').value);
  if (c.type === 'rack' && (!Number.isInteger(bays) || bays < 1 || bays > 100)) { showToast('Los módulos deben ser un entero entre 1 y 100.'); return; }
  recordHistory();
  if (c.type === 'rack') { c.bays = bays; c.backToBack = document.querySelector('#prop-double').checked; }
  c.code = document.querySelector('#prop-code').value.trim() || c.code;
  c.label = document.querySelector('#prop-label').value.trim() || c.label;
  Object.assign(c, values);
  if (c.type === 'aisle') c.aisleWidthMm = values.depthMm;
  sizeItem(c);
  c.x = Math.max(0, Math.min(1200 - c.w, c.x));
  c.y = Math.max(0, Math.min(640 - c.h, c.y));
  if (c.type === 'rack') {
    c.load = `${c.levels} × ${c.loadPerLevelKg.toLocaleString('es-ES')} kg`;
  }
  selectComponent(c.id);
  showToast('Propiedades aplicadas');
}
function updateView(view) {
  state.view = view;
  svg.dataset.view = view;
  document.querySelectorAll('.view-tab').forEach(btn => btn.classList.toggle('active', btn.dataset.view === view));
  document.querySelector('.zone-labels text').textContent = view === 'Planta'
    ? 'ZONA DE ALMACENAJE · PALETIZACIÓN CONVENCIONAL'
    : view === 'Alzado' ? 'ALZADO FRONTAL · ELEVACIÓN ESQUEMÁTICA' : 'PERFIL · SECCIÓN TRANSVERSAL ESQUEMÁTICA';
  document.querySelector('.zone-labels text:nth-child(2)').textContent = view === 'Planta' ? 'LIENZO 24 × 12,8 m' : 'VISTA ORTOGONAL';
  document.querySelector('#aisles-layer').style.display = view === 'Planta' ? '' : 'none';
  document.querySelector('#dimensions-layer').style.display = view === 'Planta' ? '' : 'none';
  document.querySelector('#annotations-layer').style.display = view === 'Planta' ? '' : 'none';
  document.querySelector('.building-outline').style.display = view === 'Planta' ? '' : 'none';
  document.querySelector('.axis-labels').style.display = view === 'Planta' ? '' : 'none';
  document.querySelectorAll('.coordinate-ruler').forEach(ruler => { ruler.style.display = view === 'Planta' ? '' : 'none'; });
  document.querySelector('.zone-labels text:nth-child(3)').textContent = view === 'Planta'
    ? 'Losa de hormigón · tolerancia general ± 3 mm'
    : 'Representación conceptual · sin escala de fabricación';
  document.querySelector('.canvas-hint').textContent = view === 'Planta'
    ? 'Selecciona un elemento o elige una herramienta para empezar · ⌘ S guardar'
    : 'Proyección esquemática · selecciona para inspeccionar · vuelve a Planta para mover';
  renderComponents();
  showToast(`Vista ${view.toLowerCase()} activa`);
}


function currentEngineeringSystem() { return engineeringCatalog.find(s => s.id === state.engineering.systemId) || engineeringCatalog[0]; }
function calculateEngineering() {
  const sys = currentEngineeringSystem(), p = state.engineering.params, unit = engUnits[p.unit] || engUnits.europalet, equip = engEquip[p.equip] || engEquip.retractil;
  const deep = ['compacta','pushback','dinamica','shuttle'].includes(sys.id), doubleRow = p.layout === 'doble' && !deep;
  const across = deep ? 1 : unitsAcross(p.L, unit.w, sys.minX);
  const deepUnits = deep ? Math.max(2, Math.floor(p.P / (unit.d + 40))) : 1;
  const multiplier = doubleRow ? 2 : 1, capacity = across * deepUnits * p.N * p.M * multiplier;
  const linear = (p.M * p.L + (p.M + 1) * 90) / 1000;
  const aisle = equip.ast + (p.unit === 'carga_larga' ? 400 : 0);
  const footprint = linear * ((doubleRow ? p.P * 2 + 250 : p.P) / 1000), totalArea = linear * (((doubleRow ? p.P * 2 + 250 : p.P) + aisle) / 1000);
  const density = Math.min(94, (footprint / Math.max(totalArea, 1)) * 100), levelPitch = Math.floor((p.H - 150) / p.N), vertical = levelPitch - 120 - unit.h, heightOk = p.H <= equip.maxH;
  const lateral = Math.round((p.L - across * unit.w) / (across + 1)), slenderness = p.H / Math.max(1, (doubleRow ? p.P * 2 + 250 : p.P));
  const checks = [{title:'Holgura lateral X', value:`${lateral} mm`, limit:`Mín. ${sys.minX} mm`, ok:lateral >= sys.minX, note:lateral >= sys.minX?'Separación correcta entre unidad de carga y puntal.':'Aumenta L o reduce el ancho de la unidad.'},{title:'Holgura vertical Y3', value:`${vertical} mm`, limit:`Mín. ${sys.minY} mm`, ok:vertical >= sys.minY, note:vertical >= sys.minY?'Paso libre suficiente entre niveles.':'Aumenta H o reduce N niveles.'},{title:'Equipo y altura', value:`H ${(p.H/1000).toFixed(1)} m · Ast ${aisle}`, limit:`Máx. ${equip.maxH/1000} m`, ok:heightOk, note:heightOk?`${equip.name} cubre altura y gálibo.`:`La altura supera el alcance del equipo.`},{title:'Esbeltez H/P', value:`${slenderness.toFixed(1)} : 1`, limit:'Ref. ≤ 6,5 : 1', ok:slenderness <= 6.5, note:slenderness <= 6.5?'Estabilidad transversal dentro de referencia.':'Requiere arriostramiento o distanciadores.'}];
  const levelLoad = levelLoadKg(across, deepUnits, p.Q);
  return {sys, p, capacity, linear, aisle, density, levelLoad, load: levelLoad * p.N, checks};
}
function renderEngineeringPanel() {
  const sys=currentEngineeringSystem(), m=calculateEngineering(), category=state.engineering.category;
  document.querySelectorAll('.catalog-filter').forEach(b=>b.classList.toggle('active',b.dataset.engCategory===category));
  document.querySelector('#systemCatalog').innerHTML=engineeringCatalog.filter(s=>category==='todos'||s.category===category).map(s=>`<button class="system-tile ${s.id===sys.id?'selected':''}" data-select-system="${s.id}"><span class="mono">${s.code} · ${s.flow}</span><strong>${s.name}</strong><small>${s.meta}</small></button>`).join('');
  document.querySelector('#eng-system-code').textContent=`${sys.code} · ${sys.flow}`; document.querySelector('#eng-system-summary').textContent=sys.summary;
  document.querySelector('#presetGrid').innerHTML=sys.presets.map((pr,i)=>`<button class="preset-card ${i===0?'active':''}" data-eng-preset="${i}"><strong>${pr[0]}</strong><small>Aplicar escenario</small></button>`).join('');
  document.querySelectorAll('[data-eng-param]').forEach(el=>{ if(el.tagName==='SELECT') el.value=state.engineering.params[el.dataset.engParam]; else el.value=state.engineering.params[el.dataset.engParam]; });
  document.querySelectorAll('[data-eng-layer]').forEach(el=>el.checked=state.engineering.layers[el.dataset.engLayer]);
  document.querySelector('#eng-capacity').textContent=m.capacity.toLocaleString('es-ES'); document.querySelector('#eng-linear').textContent=`${m.linear.toFixed(2)} m`; document.querySelector('#eng-linear-sub').textContent=`m · pasillo ${m.aisle.toLocaleString('es-ES')} mm`; document.querySelector('#eng-density').textContent=`${m.density.toFixed(1)}%`; document.querySelector('#eng-load').textContent=`${m.load.toLocaleString('es-ES')} kg`;
  const worst=m.checks.some(c=>!c.ok); document.querySelector('#eng-compliance').textContent=worst?'REVISAR CONFIGURACIÓN':'SIN AVISOS · REQUIERE CÁLCULO TÉCNICO'; document.querySelector('#eng-compliance').className=worst?'warn-text':'ok-text';
  document.querySelector('#engNormList').innerHTML=m.checks.map(c=>`<div class="eng-norm ${c.ok?'ok':'warn'}"><div><strong>${c.title}</strong><small>${c.note}</small></div><span>${c.value}<br><em>${c.limit}</em></span></div>`).join('');
}
function openEngineering(){renderEngineeringPanel();document.querySelector('#engineeringModal').classList.remove('hidden');}
function selectEngineeringSystem(id){const sys=engineeringCatalog.find(s=>s.id===id);if(!sys)return;state.engineering.systemId=id;state.engineering.params={...sys.defaults};renderEngineeringPanel();showToast(`${sys.name} cargado en el panel de ingeniería`);}
function applyEngineeringPreset(index){const sys=currentEngineeringSystem();if(sys.presets[index]){state.engineering.params={...sys.presets[index][1]};renderEngineeringPanel();showToast(`Escenario ${sys.presets[index][0]} aplicado`);}}
function applyEngineeringToPlan(){const m=calculateEngineering();const rack=state.components.find(c=>c.type==='rack');if(rack){recordHistory();rack.lengthMm=m.p.L;rack.depthMm=m.p.P;rack.heightMm=m.p.H;rack.loadPerLevelKg=m.levelLoad;rack.bays=m.p.M;rack.systemType=m.sys.id;rack.backToBack=m.p.layout==='doble'&&!['compacta','pushback','dinamica','shuttle'].includes(m.sys.id);sizeItem(rack);rack.levels=Math.min(20,m.p.N);rack.load=`${rack.levels} × ${rack.loadPerLevelKg.toLocaleString('es-ES')} kg`;rack.x=Math.max(0,Math.min(1200-rack.w,rack.x));rack.y=Math.max(0,Math.min(640-rack.h,rack.y));renderComponents();selectComponent(rack.id);}document.querySelector('.zone-labels text').textContent=`${m.sys.name.toUpperCase()} · ${m.sys.code} `;document.querySelector('#engineeringModal').classList.add('hidden');showToast(`${m.sys.name} aplicado al plano`);}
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
  const q = totalQuantities(racks.map(c => ({ code: c.code, systemType: c.systemType, bays: c.bays, bayClearMm: c.lengthMm, depthMm: c.depthMm, levels: c.levels, backToBack: c.backToBack })));
  const skipped = racks.filter(c => c.systemType !== 'convencional').map(c => c.code);
  const refs = racks.filter(c => c.systemType === 'convencional').map(c => c.code).join(', ');
  const rows = [
    { mark: 1, code: 'APR-01', description: 'Puntal principal de bastidor', material: 'Acero S350 GD / S355 JR', unit: 'ud', quantity: q.uprights, spec: 'Perfil 48,2 × 63,2 × 1,8 mm', finish: 'Galvanizado / azul RAL 5019', refs },
    { mark: 2, code: 'APR-02', description: 'Diagonal de celosía', material: 'Acero S220 GD', unit: 'bastidor', quantity: q.frames, quantityLabel: 'Según altura', spec: 'Perfil C formado en frío', finish: 'Pregalvanizado', refs },
    { mark: 3, code: 'APR-03', description: 'Larguero de módulo de carga', material: 'Acero S350 GD / S355 JR', unit: 'ud', quantity: q.beams, spec: 'Perfil cajón 72 × 25 × 2,0 mm', finish: 'Epoxi naranja RAL 2004', refs },
    { mark: 4, code: 'APR-04', description: 'Conector / garra', material: 'Acero laminado en frío DC01', unit: 'ud', quantity: q.connectors, spec: 'Estampado con ganchos troquelados', finish: 'Soldado al larguero', refs },
    { mark: 5, code: 'APR-05', description: 'Clavija de seguridad CES', material: 'Acero cincado de alta resistencia', unit: 'ud', quantity: q.pins, spec: 'Diámetro adaptado a perforación', finish: 'Cincado brillante', refs },
    { mark: 6, code: 'APR-06', description: 'Placa base de nivelación', material: 'Acero S235 JR', unit: 'ud', quantity: q.basePlates, spec: '150 × 120 × 6 mm', finish: 'Galvanizado en caliente', refs },
    { mark: 7, code: 'APR-07', description: 'Anclaje estructural a losa', material: 'Acero de expansión M12 / M16', unit: 'ud', quantity: q.anchors, spec: 'Longitud según cálculo de losa', finish: 'Cincado', refs },
  ];
  if (catalog) {
    const { total, missing } = bracingTotals(racks.map(c => ({ code: c.code, systemType: c.systemType, bays: c.bays, bayClearMm: c.lengthMm, depthMm: c.depthMm, levels: c.levels, backToBack: c.backToBack, heightMm: componentDimensions(c).heightMm })), catalog);
    rows[0].spec = catalog.uprightSpec;
    rows[2].spec = catalog.beamSpec;
    const partial = missing.length ? 'Parcial: faltan alturas' : undefined;
    const piece = (mark, code, description, quantity) => ({ mark, code, description, material: 'Según fabricante', unit: 'ud', quantity, quantityLabel: partial && `${quantity} (parcial)`, spec: catalog.name, finish: 'Según fabricante', refs });
    rows.splice(1, 1,
      piece(2, 'CEL-01', 'Diagonal de celosía', total.diagonals),
      piece(2, 'CEL-02', 'Transversal de celosía', total.horizontals),
      piece(2, 'CEL-03', 'Casquillo de ajuste', total.spacers),
      piece(2, 'CEL-04', 'Tornillo de celosía', total.bracingBolts),
      piece(2, 'CEL-05', 'Tornillo de placa base', total.plateBolts));
    rows.forEach((row, index) => { row.mark = index + 1; });
    if (missing.length) rows.push({ mark: rows.length + 1, code: 'SIN-CEL', description: `Celosía sin calcular: ${missing.map(m => `${m.code} (${m.heightMm} mm)`).join(', ')}`, material: '—', unit: 'filas', quantity: missing.length, spec: 'Altura no incluida en el catálogo', finish: '—', refs: missing.map(m => m.code) });
  }
  const extras = state.components.filter(c => c.type === 'dock' || c.type === 'guard');
  const extraGroups = new Map();
  extras.forEach(c => {
    const key = c.type;
    const defaults = c.type === 'dock'
      ? { mark: 8, code: 'LOG-01', description: 'Muelle / punto de carga y descarga', material: 'Acero estructural', unit: 'ud', spec: 'Zona operativa señalizada', finish: 'Pintura de seguridad' }
      : { mark: 9, code: 'SEG-01', description: 'Protección de puntal y esquina', material: 'Acero S235 JR', unit: 'ud', spec: 'Anclaje a losa · absorción de impacto', finish: 'Amarillo seguridad' };
    const current = extraGroups.get(key) || { ...defaults, quantity: 0, refs: [] };
    current.quantity += 1; current.refs.push(c.code); extraGroups.set(key, current);
  });
  const pending = skipped.length ? [{ mark: 10, code: 'SIN-BOM', description: 'Filas sin despiece (tipología no convencional)', material: '—', unit: 'filas', quantity: skipped.length, spec: skipped.join(', '), finish: '—', refs: skipped }] : [];
  return [...rows, ...extraGroups.values(), ...pending];
}
const BOM_WARNING = 'BORRADOR: BOM Y CARGAS NO VALIDADAS';
function escapeDxf(value) { return String(value).replace(/[\r\n]+/g, ' ').replace(/[éèê]/g, 'e').replace(/[áàâ]/g, 'a').replace(/[íìî]/g, 'i').replace(/[óòô]/g, 'o').replace(/[úùû]/g, 'u').replace(/ñ/g, 'n'); }
const dx = x => String(Math.round(x / PX_PER_MM));
const dy = y => String(Math.round((640 - y) / PX_PER_MM));
function dxfText(parts, x, y, text, height=2.5) { parts.push('0','TEXT','8','ANOTACIONES','10',dx(x),'20',dy(y),'40',String(height * 60),'1',escapeDxf(text)); }
function dxfLine(parts, layer, x1, y1, x2, y2) { parts.push('0','LINE','8',layer,'10',dx(x1),'20',dy(y1),'11',dx(x2),'21',dy(y2)); }
function dxfRect(parts, layer, x, y, w, h) { dxfLine(parts,layer,x,y,x+w,y); dxfLine(parts,layer,x+w,y,x+w,y+h); dxfLine(parts,layer,x+w,y+h,x,y+h); dxfLine(parts,layer,x,y+h,x,y); }
function buildPlanDxf() {
  const parts = ['0','SECTION','2','HEADER','0','ENDSEC','0','SECTION','2','ENTITIES'];
  dxfRect(parts,'NAVE',70,72,1060,500);
  dxfText(parts,92,590,`RACKDRAFT · CENTRO LOGISTICO NORTE · ${state.view.toUpperCase()} · ${state.view === 'Planta' ? 'PLANTA EN MM' : 'VISTA ESQUEMATICA'}`,3);
  state.components.forEach(c => {
    const box = componentViewBox(c);
    const layer = c.type === 'rack' ? 'ESTRUCTURA' : c.type === 'aisle' || c.type === 'dock' ? 'CIRCULACION' : c.type === 'annotation' ? 'ANOTACIONES' : 'SEGURIDAD';
    if (c.type === 'annotation') {
      dxfText(parts,box.x,box.y,`${c.code} ${c.label}`,2.5);
      return;
    }
    dxfRect(parts,layer,box.x,box.y,box.w,box.h);
    dxfText(parts,box.x+8,box.y+box.h+10,`${c.code} ${c.label}`,2.5);
    if (c.type === 'aisle') {
      dxfText(parts,box.x+8,box.y+box.h/2,`ANCHO ${componentDimensions(c).depthMm} mm`,2);
    }
    if (c.type === 'rack') {
      const dimensions = componentDimensions(c);
      dxfText(parts,box.x+8,box.y+box.h+4,`${state.view === 'Perfil' ? 'D' : 'L'} ${state.view === 'Perfil' ? dimensions.depthMm : dimensions.lengthMm} · H ${dimensions.heightMm} mm · N ${c.levels}`,2);
      const levels = Math.max(1, Number(c.levels) || 1);
      for (let i=1;i<=levels;i++) {
        const y = box.y + box.h - 8 - i * ((box.h - 16) / levels);
        dxfLine(parts,layer,box.x,y,box.x+box.w,y);
      }
      if (state.view === 'Planta') {
        for (let i=1;i<c.bays;i++) dxfLine(parts,layer,box.x+(box.w/c.bays)*i,box.y,box.x+(box.w/c.bays)*i,box.y+box.h);
      }
    }
  });
  parts.push('0','ENDSEC','0','EOF');
  return parts.join('\n')+'\n';
}
function displayQuantity(row) { return row.quantityLabel || String(row.quantity); }
function sheetText(parts, x, y, text, height=2.5) { parts.push('0','TEXT','8','ANOTACIONES','10',String(x),'20',String(y),'40',String(height),'1',escapeDxf(text)); }
function buildBomDxf() {
  const parts = ['0','SECTION','2','HEADER','0','ENDSEC','0','SECTION','2','ENTITIES'];
  sheetText(parts,20,300,'RACKDRAFT · LISTA DE MATERIALES (BOM)',5);
  sheetText(parts,20,310,BOM_WARNING,4);
  sheetText(parts,20,290,'CENTRO LOGISTICO NORTE · FASE 02',2.8);
  sheetText(parts,300,280,'CONFIGURACION DE RACKS · mm',2.5);
  state.components.filter(c => c.type === 'rack').forEach((c,i) => {
    const d = componentDimensions(c);
    sheetText(parts,300,268-i*10,`${c.code} · L${d.lengthMm} D${d.depthMm} H${d.heightMm} · N${c.levels} · Q${d.loadPerLevelKg} kg/nivel`,2);
  });
  sheetText(parts,20,280,'MARCA / CODIGO',2.5);
  sheetText(parts,70,280,'DENOMINACION',2.5);
  sheetText(parts,155,280,'CANT.',2.5);
  sheetText(parts,185,280,'MATERIAL / PERFIL',2.5);
  bomRows().forEach((row,i)=>{const y=268-i*12; sheetText(parts,20,y,`${row.mark} / ${row.code}`,2.5); sheetText(parts,70,y,row.description,2.5); sheetText(parts,155,y,displayQuantity(row),2.5); sheetText(parts,185,y,`${row.material} · ${row.spec}`,2.5);});
  sheetText(parts,20,120,'ACABADO Y REFERENCIAS EN 15620 · EN 15629 · EN 15635',2.5);
  parts.push('0','ENDSEC','0','EOF');
  return parts.join('\n')+'\n';
}
function downloadFile(filename, content, mime) { const blob = new Blob([content], { type: mime }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function openPrintDocument(title, content) { const win = window.open('', '_blank'); if (!win) { showToast('Permite ventanas emergentes para generar el PDF'); return; } win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:Arial,sans-serif;color:#172329;padding:28px}h1{font-size:20px;border-bottom:2px solid #d18a3e;padding-bottom:10px}h2{font-size:12px;color:#60747c;margin-top:24px}table{width:100%;border-collapse:collapse;font-size:11px;margin-top:12px}th{background:#172329;color:#fff;text-align:left}th,td{border:1px solid #b7c1c0;padding:8px}small{color:#60747c}.stamp{margin-top:30px;font-size:10px;color:#60747c;border-top:1px solid #b7c1c0;padding-top:10px}</style></head><body>${content}<div class="stamp">RackDraft · Sistema europeo · Sin escala de impresión · Referencias EN 15620 / EN 15629 / EN 15635</div></body></html>`); win.document.close(); win.focus(); setTimeout(() => win.print(), 350); }
function planPdf() { const svgCopy = document.querySelector('#drawingCanvas').cloneNode(true); svgCopy.querySelector('#components-layer')?.removeAttribute('id'); const viewTitle = state.view === 'Planta' ? 'Planta de almacenaje' : state.view === 'Alzado' ? 'Alzado frontal esquemático' : 'Perfil transversal esquemático'; openPrintDocument(`RackDraft · ${viewTitle}`, `<h1>${viewTitle} · ${esc(projectName)}</h1><p><b>${BOM_WARNING}</b></p><p><small>Tolerancia general ±3 mm · Sistema europeo, primer diedro</small></p><div style="border:1px solid #9aa8a8;padding:10px">${svgCopy.outerHTML.replace('<svg','<svg style="width:100%;height:auto"')}</div>`); }
function rackConfigurationRows() {
  return state.components.filter(c => c.type === 'rack').map(c => {
    const d = componentDimensions(c);
    return `<tr><td>${esc(c.code)}</td><td>${d.lengthMm} × ${d.depthMm} × ${d.heightMm} mm</td><td>${c.levels}</td><td>${d.loadPerLevelKg.toLocaleString('es-ES')} kg</td></tr>`;
  }).join('');
}
function bomPdf() {
  const configurations = rackConfigurationRows() || '<tr><td colspan="4">No hay racks en el plano.</td></tr>';
  const rows = bomRows().map(row => `<tr><td>${row.mark}</td><td>${row.code}</td><td>${row.description}</td><td>${row.material}</td><td>${displayQuantity(row)}</td><td>${row.unit}</td><td>${row.spec}</td><td>${row.finish}</td></tr>`).join('');
  openPrintDocument('RackDraft · BOM', `<h1>Lista de materiales · BOM</h1><p><b>${BOM_WARNING}</b></p><p><b>${esc(projectName)}</b><br><small>Despiece normalizado · orden ascendente de marca</small></p><h2>Configuración de racks</h2><table><thead><tr><th>Elemento</th><th>L × D × H</th><th>Niveles</th><th>Carga por nivel</th></tr></thead><tbody>${configurations}</tbody></table><h2>Despiece de materiales</h2><table><thead><tr><th>Marca</th><th>Código</th><th>Denominación</th><th>Material / calidad</th><th>Cant.</th><th>Ud.</th><th>Dimensión / perfil</th><th>Acabado</th></tr></thead><tbody>${rows}</tbody></table>`);
}
function refreshExportModal() {
  const rows = bomRows();
  const configurations = state.components.filter(c => c.type === 'rack').map(c => {
    const d = componentDimensions(c);
    return `<div class="bom-row"><span class="mono">${esc(c.code)}</span><span>${d.lengthMm} × ${d.depthMm} × ${d.heightMm} mm · ${c.levels} niveles</span><strong>${d.loadPerLevelKg.toLocaleString('es-ES')} kg/nivel</strong></div>`;
  }).join('');
  document.querySelector('#export-component-count').textContent = state.components.length;
  document.querySelector('#export-bom-count').textContent = rows.length;
  document.querySelector('#bomPreview').innerHTML = `<p><strong>${BOM_WARNING}</strong></p><p>${catalog ? `Catálogo: ${catalog.name}` : 'Sin catálogo: celosía no calculada'}</p>${configurations}${rows.map(row => `<div class="bom-row"><span class="mono">${row.code}</span><span>${row.description}</span><strong>${displayQuantity(row)} ${row.unit}</strong></div>`).join('')}`;
}
function openExportModal() { refreshExportModal(); document.querySelector('#exportModal').classList.remove('hidden'); }

document.addEventListener('click', e => {
  const actionEl = e.target.closest('[data-action]'); const toolEl = e.target.closest('[data-tool]'); const viewEl = e.target.closest('[data-view]');
  if (toolEl) { state.activeTool = toolEl.dataset.tool; updateToolButtons(); showToast(state.activeTool === 'select' ? 'Herramienta de selección activa' : 'Haz clic en el plano para colocar el elemento'); return; }
  if (viewEl) { updateView(viewEl.dataset.view); return; }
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
  if (action === 'apply') applyProps();
  if (action === 'delete') { const index = state.components.findIndex(c => c.id === state.selectedId); if (index >= 0) { recordHistory(); const removed = state.components.splice(index,1)[0]; state.selectedId = state.components[0]?.id ?? null; renderComponents(); if (state.selectedId) selectComponent(state.selectedId); updateComponentCount(); showToast(`${removed.code} eliminado`); } }
  if (action === 'save') saveProject();
  if (action === 'export') openExportModal();
  if (action === 'close-export') document.querySelector('#exportModal').classList.add('hidden');
  if (action === 'export-plan-pdf') { document.querySelector('#exportModal').classList.add('hidden'); planPdf(); }
  if (action === 'export-plan-dxf') { downloadFile('rackdraft-plano.dxf', buildPlanDxf(), 'application/dxf'); showToast('Plano DXF descargado'); }
  if (action === 'export-bom-pdf') { document.querySelector('#exportModal').classList.add('hidden'); bomPdf(); }
  if (action === 'export-project') exportProjectFile();
  if (action === 'export-bom-dxf') { downloadFile('rackdraft-bom.dxf', buildBomDxf(), 'application/dxf'); showToast('BOM DXF descargada'); }
  if (action === 'print') { showToast('Preparando documentación imprimible…'); setTimeout(() => window.print(), 400); }
  if (action === 'legend') { showToast('Leyenda: 4 racks · 1 muelle · 1 protección'); }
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
});
document.addEventListener('focusout', e => {
  if (!e.target.matches('#prop-code, #prop-label') || !propertyEditSnapshot) return;
  if (propertyEditSnapshot !== snapshotComponents()) recordHistory(propertyEditSnapshot);
  propertyEditSnapshot = null;
});
document.addEventListener('input', e => { const key=e.target.dataset.engParam; if(key){ state.engineering.params[key]=e.target.tagName==='SELECT'?e.target.value:Number(e.target.value); } });
document.addEventListener('change', e => { const key=e.target.dataset.engParam; const layer=e.target.dataset.engLayer; if(key){ state.engineering.params[key]=e.target.tagName==='SELECT'?e.target.value:Number(e.target.value); renderEngineeringPanel(); } if(layer){ state.engineering.layers[layer]=e.target.checked; } });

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
state.components.forEach(sizeItem);
loadSavedProject();
document.querySelector('#projectName').value = projectName;
renderComponents();
selectComponent(state.selectedId);
updateComponentCount();
renderComponents(); selectComponent(state.selectedId); updateComponentCount(); updateHistoryButtons();

// Autoguardado: solo escribe cuando algo cambia después de abrir.
lastSaved = serialize(state.components, projectName);
setInterval(autosave, 1500);
window.addEventListener('pagehide', autosave);
