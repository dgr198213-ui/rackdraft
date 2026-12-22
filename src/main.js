import './style.css';

const svgNS = 'http://www.w3.org/2000/svg';
const layerNames = {
  estructura: 'Estructura',
  cotas: 'Cotas',
  circulacion: 'Circulación',
  seguridad: 'Seguridad',
  anotaciones: 'Anotaciones',
};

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
    { id: 'rack-a', type: 'rack', code: 'R-01', x: 220, y: 168, w: 300, h: 86, levels: 3, load: '3 × 2.400 kg', color: '#d18a3e', layer: 'estructura', label: 'Alineación rack' },
    { id: 'rack-b', type: 'rack', code: 'R-02', x: 220, y: 338, w: 300, h: 86, levels: 3, load: '3 × 2.400 kg', color: '#d18a3e', layer: 'estructura', label: 'Alineación rack' },
    { id: 'rack-c', type: 'rack', code: 'R-03', x: 648, y: 168, w: 260, h: 86, levels: 3, load: '3 × 2.000 kg', color: '#d18a3e', layer: 'estructura', label: 'Alineación rack' },
    { id: 'rack-d', type: 'rack', code: 'R-04', x: 648, y: 338, w: 260, h: 86, levels: 3, load: '3 × 2.000 kg', color: '#d18a3e', layer: 'estructura', label: 'Alineación rack' },
    { id: 'dock', type: 'dock', code: 'M-01', x: 1000, y: 172, w: 100, h: 140, levels: 1, load: 'Carga / descarga', color: '#5bc0be', layer: 'circulacion', label: 'Muelle de carga' },
    { id: 'guard', type: 'guard', code: 'P-01', x: 1002, y: 350, w: 98, h: 70, levels: 1, load: 'Protección', color: '#e0b24d', layer: 'seguridad', label: 'Protección de esquina' },
  ],
  dragging: null,
};

const app = document.querySelector('#app');
app.innerHTML = `
  <div class="app-shell">
    <header class="topbar">
      <div class="brand-block">
        <div class="brand-mark"><span>R</span><i></i><span>D</span></div>
        <div><div class="brand-name">Rack<span>Draft</span></div><div class="brand-sub">almacenaje / ingeniería</div></div>
      </div>
      <div class="project-meta"><span class="status-dot"></span><span>PROYECTO ACTIVO</span><strong>Centro logístico Norte · Fase 02</strong><small>Actualizado hace 4 min</small></div>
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
        <button class="rail-btn" data-action="layers" title="Capas"><span class="rail-icon">◫</span><span>Capas</span></button>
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
          <div class="coordinate-ruler ruler-top"><span>0</span><span>2 m</span><span>4 m</span><span>6 m</span><span>8 m</span><span>10 m</span><span>12 m</span><span>14 m</span></div>
          <div class="coordinate-ruler ruler-left"><span>0</span><span>2 m</span><span>4 m</span><span>6 m</span><span>8 m</span></div>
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
            <g class="zone-labels"><text x="92" y="101">ZONA DE ALMACENAJE · PALETIZACIÓN CONVENCIONAL</text><text x="1015" y="101">E. 1:100</text><text x="92" y="560">Losa de hormigón · tolerancia general ± 3 mm</text></g>
            <g id="aisles-layer"><rect class="aisle-zone" x="168" y="270" width="788" height="52" rx="2"/><text x="540" y="300" text-anchor="middle">PASILLO DE MANIOBRA · g = 3.200 mm</text><rect class="aisle-zone" x="168" y="442" width="788" height="52" rx="2"/><text x="540" y="472" text-anchor="middle">PASILLO DE MANIOBRA · g = 3.200 mm</text></g>
            <g id="dimensions-layer">
              <g class="dimension-line"><path d="M220 130 V147 M520 130 V147 M220 138 H520"/><path d="M220 138 l8 -4 v8 z M520 138 l-8 -4 v8 z" fill="#f0a34b"/><text x="370" y="128" text-anchor="middle">L = 2.700 mm</text></g>
              <g class="dimension-line"><path d="M574 270 V322 M574 270 H592 M574 322 H592 M583 270 V322"/><path d="M583 270 l-4 8 h8 z M583 322 l-4 -8 h8 z" fill="#f0a34b"/><text x="602" y="301">g = 3.200</text></g>
              <g class="dimension-line secondary"><path d="M978 168 V254 M960 168 H978 M960 254 H978 M969 168 V254"/><path d="M969 168 l-4 8 h8 z M969 254 l-4 -8 h8 z" fill="#f0a34b"/><text x="985" y="215">D = 1.100</text></g>
            </g>
            <g id="components-layer"></g>
            <g id="annotations-layer"><g class="callout"><circle cx="175" cy="182" r="12"/><text x="175" y="186" text-anchor="middle">A</text><path d="M187 182 H212"/><text x="130" y="165">Detalle de bastidor</text></g><g class="callout cyan"><circle cx="1045" cy="448" r="12"/><text x="1045" y="452" text-anchor="middle">B</text><path d="M1033 448 H975"/><text x="1036" y="478">Protección de puntal</text></g></g>
            <g id="cursor-crosshair" opacity="0"><path d="M0 0 H1200 M0 0 V640"/></g>
          </svg>
          <div class="canvas-hint">Selecciona un elemento o elige una herramienta para empezar <span>·</span> <b>⌘ S</b> guardar</div>
        </div>
        <div class="canvas-footer"><div class="footer-stat"><span class="footer-icon">⌗</span><span>Coordenadas</span><strong id="coords">X 4.20 m&nbsp;&nbsp; Y 2.75 m</strong></div><div class="footer-stat"><span class="footer-icon">◉</span><span>Elementos</span><strong id="element-count">6 componentes</strong></div><div class="footer-stat"><span class="footer-icon">⌁</span><span>Snap activo</span><strong>50 mm</strong></div><div class="footer-spacer"></div><div class="footer-norm"><span class="green-check">✓</span> Norma de referencia <strong>EN 15620</strong><span class="footer-sep">|</span> Sistema europeo · 1er diedro</div></div>
      </main>
      <aside class="inspector">
        <div class="inspector-head"><div><span class="eyebrow">INSPECTOR</span><h2>Propiedades</h2></div><button class="close-inspector">×</button></div>
        <div class="selection-card"><div class="selection-symbol rack-symbol">▤</div><div><span class="eyebrow amber">SELECCIONADO</span><strong id="selected-name">Alineación rack</strong><span id="selected-code" class="mono muted">R-01 · Estructura</span></div><span class="selection-grip">⋮</span></div>
        <div class="inspector-scroll">
          <section class="form-section"><div class="section-title">Identificación <span>⌄</span></div><label>Identificador<input id="prop-code" value="R-01" /></label><label>Descripción<input id="prop-label" value="Alineación rack" /></label></section>
          <section class="form-section"><div class="section-title">Geometría <span>⌄</span></div><div class="field-grid"><label>Longitud L<input id="prop-length" value="2700" /><em>mm</em></label><label>Profundidad D<input id="prop-depth" value="1100" /><em>mm</em></label><label>Niveles<input id="prop-levels" value="3" /><em>uds</em></label><label>Altura total<input id="prop-height" value="4200" /><em>mm</em></label></div><div class="hint-line">Cota nominal · <span>EN 15620</span></div></section>
          <section class="form-section"><div class="section-title">Prestaciones <span>⌄</span></div><label>Carga por nivel<div class="input-with-suffix"><input id="prop-load" value="2400" /><span>kg</span></div></label><label>Material<div class="select-like">Acero galvanizado <span>⌄</span></div></label></section>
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
        <div class="bom-preview" id="bomPreview"></div>
        <div class="export-options"><button class="export-option" data-action="export-bom-pdf"><span class="file-icon pdf">PDF</span><span><strong>Lista de materiales</strong><small>Cuadro BOM con cantidades y especificaciones</small></span><span class="arrow">↗</span></button><button class="export-option" data-action="export-bom-dxf"><span class="file-icon dxf">DXF</span><span><strong>BOM anotada</strong><small>Tabla técnica como entidades TEXT</small></span><span class="arrow">↓</span></button></div>
        <div class="export-foot"><span class="green-check">✓</span> Incluye referencia EN 15620 · sistema europeo · tolerancia ±3 mm</div>
      </div>
    </div>
    <div class="toast" id="toast"></div>
  </div>
`;

const svg = document.querySelector('#drawingCanvas');
const componentsLayer = document.querySelector('#components-layer');
const toast = document.querySelector('#toast');

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function selected() { return state.components.find(c => c.id === state.selectedId); }
function esc(text) { return String(text).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[ch])); }

function componentMarkup(c) {
  const selectedClass = c.id === state.selectedId ? ' selected' : '';
  if (c.type === 'rack') {
    const colW = c.w / 3;
    let pallets = '';
    for (let i=0;i<3;i++) {
      for (let j=0;j<c.levels;j++) {
        const x = c.x + i * colW + 20, y = c.y + c.h - 17 - j * 22;
        pallets += `<rect class="pallet" x="${x}" y="${y}" width="${colW-40}" height="10" rx="1"/><path class="pallet-lines" d="M${x+6} ${y+10}v4 M${x+colW-46} ${y+10}v4"/>`;
      }
    }
    return `<g class="component rack-component${selectedClass}" data-id="${c.id}" tabindex="0"><rect class="component-hit" x="${c.x-8}" y="${c.y-8}" width="${c.w+16}" height="${c.h+16}"/><path class="rack-frame" d="M${c.x} ${c.y+c.h} V${c.y} M${c.x+c.w} ${c.y+c.h} V${c.y} M${c.x} ${c.y+c.h-8} H${c.x+c.w} M${c.x} ${c.y+c.h-8-22} H${c.x+c.w} M${c.x} ${c.y+c.h-8-44} H${c.x+c.w}"/><path class="rack-brace" d="M${c.x+8} ${c.y+10} L${c.x+c.w/2} ${c.y+c.h-9} M${c.x+c.w/2} ${c.y+10} L${c.x+c.w-8} ${c.y+c.h-9}"/>${pallets}<rect class="component-label-bg" x="${c.x+8}" y="${c.y-27}" width="72" height="18" rx="2"/><text class="component-label" x="${c.x+14}" y="${c.y-14}">${esc(c.code)}</text>${c.id === state.selectedId ? `<rect class="selection-box" x="${c.x-10}" y="${c.y-10}" width="${c.w+20}" height="${c.h+20}"/><circle class="handle" cx="${c.x-10}" cy="${c.y-10}" r="4"/><circle class="handle" cx="${c.x+c.w+10}" cy="${c.y+c.h+10}" r="4"/>` : ''}</g>`;
  }
  if (c.type === 'dock') return `<g class="component dock-component${selectedClass}" data-id="${c.id}"><rect class="component-hit" x="${c.x-8}" y="${c.y-8}" width="${c.w+16}" height="${c.h+16}"/><rect class="dock-shape" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="2"/><path d="M${c.x+15} ${c.y+23} H${c.x+c.w-15} M${c.x+15} ${c.y+43} H${c.x+c.w-15} M${c.x+15} ${c.y+63} H${c.x+c.w-15}"/><path class="dock-arrow" d="M${c.x+50} ${c.y+96} v-30 m0 0 -8 8 m8-8 8 8"/><text x="${c.x+50}" y="${c.y+124}" text-anchor="middle">MUELLE</text><rect class="component-label-bg" x="${c.x+8}" y="${c.y-27}" width="72" height="18" rx="2"/><text class="component-label" x="${c.x+14}" y="${c.y-14}">${esc(c.code)}</text></g>`;
  return `<g class="component guard-component${selectedClass}" data-id="${c.id}"><rect class="component-hit" x="${c.x-8}" y="${c.y-8}" width="${c.w+16}" height="${c.h+16}"/><rect class="guard-shape" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="3"/><path d="M${c.x+22} ${c.y+12}v${c.h-24} M${c.x+50} ${c.y+12}v${c.h-24} M${c.x+78} ${c.y+12}v${c.h-24}"/><text x="${c.x+c.w/2}" y="${c.y+c.h/2+4}" text-anchor="middle">PROTECCIÓN</text><rect class="component-label-bg" x="${c.x+8}" y="${c.y-27}" width="72" height="18" rx="2"/><text class="component-label" x="${c.x+14}" y="${c.y-14}">${esc(c.code)}</text></g>`;
}

function renderComponents() {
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
  document.querySelector('#selected-name').textContent = c.label;
  document.querySelector('#selected-code').textContent = `${c.code} · ${layerNames[c.layer]}`;
  document.querySelector('#prop-code').value = c.code;
  document.querySelector('#prop-label').value = c.label;
  document.querySelector('#prop-levels').value = c.levels;
  document.querySelector('#prop-load').value = (c.load.match(/[\d.]+/) || ['2400'])[0].replace('.', '');
  document.querySelector('.selection-symbol').textContent = c.type === 'rack' ? '▤' : c.type === 'dock' ? '⇥' : '▣';
  renderComponents();
}
function startDrag(e) {
  if (state.activeTool !== 'select') return;
  const target = e.currentTarget;
  const c = state.components.find(item => item.id === target.dataset.id);
  if (!c) return;
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const matrix = svg.getScreenCTM().inverse(); const local = pt.matrixTransform(matrix);
  state.dragging = { id: c.id, dx: local.x - c.x, dy: local.y - c.y };
  target.setPointerCapture(e.pointerId);
  selectComponent(c.id);
  e.preventDefault();
}
svg.addEventListener('pointermove', e => {
  if (!state.dragging) return;
  const c = state.components.find(item => item.id === state.dragging.id); if (!c) return;
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const matrix = svg.getScreenCTM().inverse(); const local = pt.matrixTransform(matrix);
  const snap = state.snap ? 10 : 1;
  c.x = Math.round((local.x - state.dragging.dx) / snap) * snap;
  c.y = Math.round((local.y - state.dragging.dy) / snap) * snap;
  renderComponents();
  document.querySelector('#coords').textContent = `X ${(c.x/100).toFixed(2)} m   Y ${(c.y/100).toFixed(2)} m`;
});
window.addEventListener('pointerup', () => { if (state.dragging) { showToast('Posición actualizada en el plano'); state.dragging = null; } });

function addComponent(type) {
  const templates = { rack: { type:'rack', code:`R-${String(state.components.length+1).padStart(2,'0')}`, x:350, y:235, w:260, h:86, levels:3, load:'3 × 2.400 kg', color:'#d18a3e', layer:'estructura', label:'Nueva alineación rack' }, aisle: { type:'dock', code:`M-${String(state.components.length+1).padStart(2,'0')}`, x:760, y:245, w:100, h:140, levels:1, load:'Circulación', color:'#5bc0be', layer:'circulacion', label:'Nuevo acceso / muelle' }, annotation: { type:'guard', code:`P-${String(state.components.length+1).padStart(2,'0')}`, x:760, y:430, w:98, h:70, levels:1, load:'Protección', color:'#e0b24d', layer:'seguridad', label:'Nueva protección' } };
  const c = { id: `${type}-${Date.now()}`, ...templates[type] };
  state.components.push(c); state.selectedId = c.id; state.activeTool = 'select'; updateToolButtons(); renderComponents(); selectComponent(c.id); showToast(`${c.label} añadido al plano`);
}
function updateToolButtons() { document.querySelectorAll('.rail-btn[data-tool]').forEach(btn => btn.classList.toggle('active', btn.dataset.tool === state.activeTool)); }
function applyProps() { const c = selected(); if (!c) return; c.code = document.querySelector('#prop-code').value || c.code; c.label = document.querySelector('#prop-label').value || c.label; c.levels = Math.max(1, Number(document.querySelector('#prop-levels').value) || 3); c.load = `${document.querySelector('#prop-load').value || '0'} kg`; selectComponent(c.id); showToast('Propiedades aplicadas'); }
function updateView(view) { state.view = view; document.querySelectorAll('.view-tab').forEach(btn => btn.classList.toggle('active', btn.dataset.view === view)); document.querySelector('.zone-labels text').textContent = view === 'Planta' ? 'ZONA DE ALMACENAJE · PALETIZACIÓN CONVENCIONAL' : `${view.toUpperCase()} · ALINEACIÓN R-01`; showToast(`Vista ${view.toLowerCase()} activa`); }

function bomRows() {
  const racks = state.components.filter(c => c.type === 'rack');
  const rackCount = racks.length;
  const levelCount = racks.reduce((sum, c) => sum + (Number(c.levels) || 1), 0);
  const beamCount = levelCount * 2;
  const refs = racks.map(c => c.code).join(', ');
  const rows = [
    { mark: 1, code: 'APR-01', description: 'Puntal principal de bastidor', material: 'Acero S350 GD / S355 JR', unit: 'ud', quantity: rackCount * 2, spec: 'Perfil 48,2 × 63,2 × 1,8 mm', finish: 'Galvanizado / azul RAL 5019', refs },
    { mark: 2, code: 'APR-02', description: 'Diagonal de celosía', material: 'Acero S220 GD', unit: 'bastidor', quantity: rackCount, quantityLabel: 'Según altura', spec: 'Perfil C formado en frío', finish: 'Pregalvanizado', refs },
    { mark: 3, code: 'APR-03', description: 'Larguero de módulo de carga', material: 'Acero S350 GD / S355 JR', unit: 'ud', quantity: beamCount, spec: 'Perfil cajón 72 × 25 × 2,0 mm', finish: 'Epoxi naranja RAL 2004', refs },
    { mark: 4, code: 'APR-04', description: 'Conector / garra', material: 'Acero laminado en frío DC01', unit: 'ud', quantity: beamCount * 2, spec: 'Estampado con ganchos troquelados', finish: 'Soldado al larguero', refs },
    { mark: 5, code: 'APR-05', description: 'Clavija de seguridad CES', material: 'Acero cincado de alta resistencia', unit: 'ud', quantity: beamCount * 2, spec: 'Diámetro adaptado a perforación', finish: 'Cincado brillante', refs },
    { mark: 6, code: 'APR-06', description: 'Placa base de nivelación', material: 'Acero S235 JR', unit: 'ud', quantity: rackCount * 2, spec: '150 × 120 × 6 mm', finish: 'Galvanizado en caliente', refs },
    { mark: 7, code: 'APR-07', description: 'Anclaje estructural a losa', material: 'Acero de expansión M12 / M16', unit: 'ud', quantity: rackCount * 4, spec: 'Longitud según cálculo de losa', finish: 'Cincado', refs },
  ];
  const extras = state.components.filter(c => c.type !== 'rack');
  const extraGroups = new Map();
  extras.forEach(c => {
    const key = c.type;
    const defaults = c.type === 'dock'
      ? { mark: 8, code: 'LOG-01', description: 'Muelle / punto de carga y descarga', material: 'Acero estructural', unit: 'ud', spec: 'Zona operativa señalizada', finish: 'Pintura de seguridad' }
      : { mark: 9, code: 'SEG-01', description: 'Protección de puntal y esquina', material: 'Acero S235 JR', unit: 'ud', spec: 'Anclaje a losa · absorción de impacto', finish: 'Amarillo seguridad' };
    const current = extraGroups.get(key) || { ...defaults, quantity: 0, refs: [] };
    current.quantity += 1; current.refs.push(c.code); extraGroups.set(key, current);
  });
  return [...rows, ...extraGroups.values()];
}
function escapeDxf(value) { return String(value).replace(/[\r\n]+/g, ' ').replace(/[éèê]/g, 'e').replace(/[áàâ]/g, 'a').replace(/[íìî]/g, 'i').replace(/[óòô]/g, 'o').replace(/[úùû]/g, 'u').replace(/ñ/g, 'n'); }
function dxfText(parts, x, y, text, height=2.5) { parts.push('0','TEXT','8','ANOTACIONES','10',String(x),'20',String(y),'40',String(height),'1',escapeDxf(text)); }
function dxfLine(parts, layer, x1, y1, x2, y2) { parts.push('0','LINE','8',layer,'10',String(x1),'20',String(y1),'11',String(x2),'21',String(y2)); }
function dxfRect(parts, layer, x, y, w, h) { dxfLine(parts,layer,x,y,x+w,y); dxfLine(parts,layer,x+w,y,x+w,y+h); dxfLine(parts,layer,x+w,y+h,x,y+h); dxfLine(parts,layer,x,y+h,x,y); }
function buildPlanDxf() {
  const parts = ['0','SECTION','2','HEADER','0','ENDSEC','0','SECTION','2','ENTITIES'];
  dxfRect(parts,'NAVE',70,72,1060,500); dxfText(parts,92,590,'RACKDRAFT · CENTRO LOGISTICO NORTE · PLANTA · E 1:100',3);
  state.components.forEach(c => { const layer = c.type === 'rack' ? 'ESTRUCTURA' : c.type === 'dock' ? 'CIRCULACION' : 'SEGURIDAD'; dxfRect(parts,layer,c.x,c.y,c.w,c.h); dxfText(parts,c.x+8,c.y+c.h+10,`${c.code} ${c.label}`,2.5); if(c.type==='rack'){ for(let i=1;i<3;i++) dxfLine(parts,layer,c.x+(c.w/3)*i,c.y,c.x+(c.w/3)*i,c.y+c.h); dxfLine(parts,layer,c.x,c.y+c.h/3,c.x+c.w,c.y+c.h/3); dxfLine(parts,layer,c.x,c.y+(c.h/3)*2,c.x+c.w,c.y+(c.h/3)*2); } });
  dxfText(parts,370,510,'L = 2.700 mm',2.5); dxfText(parts,600,315,'g = 3.200 mm',2.5); dxfText(parts,985,230,'D = 1.100 mm',2.5); parts.push('0','ENDSEC','0','EOF'); return parts.join('\n')+'\n';
}
function displayQuantity(row) { return row.quantityLabel || String(row.quantity); }
function buildBomDxf() {
  const parts = ['0','SECTION','2','HEADER','0','ENDSEC','0','SECTION','2','ENTITIES']; dxfText(parts,20,300,'RACKDRAFT · LISTA DE MATERIALES (BOM)',5); dxfText(parts,20,290,'CENTRO LOGISTICO NORTE · FASE 02',2.8); dxfText(parts,20,280,'MARCA / CODIGO',2.5); dxfText(parts,70,280,'DENOMINACION',2.5); dxfText(parts,155,280,'CANT.',2.5); dxfText(parts,185,280,'MATERIAL / PERFIL',2.5); bomRows().forEach((row,i)=>{const y=268-i*12; dxfText(parts,20,y,`${row.mark} / ${row.code}`,2.5); dxfText(parts,70,y,row.description,2.5); dxfText(parts,155,y,displayQuantity(row),2.5); dxfText(parts,185,y,`${row.material} · ${row.spec}`,2.5);}); dxfText(parts,20,150,'ACABADO Y REFERENCIAS EN 15620 · EN 15629 · EN 15635',2.5); parts.push('0','ENDSEC','0','EOF'); return parts.join('\n')+'\n';
}
function downloadFile(filename, content, mime) { const blob = new Blob([content], { type: mime }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function openPrintDocument(title, content) { const win = window.open('', '_blank'); if (!win) { showToast('Permite ventanas emergentes para generar el PDF'); return; } win.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:Arial,sans-serif;color:#172329;padding:28px}h1{font-size:20px;border-bottom:2px solid #d18a3e;padding-bottom:10px}h2{font-size:12px;color:#60747c;margin-top:24px}table{width:100%;border-collapse:collapse;font-size:11px;margin-top:12px}th{background:#172329;color:#fff;text-align:left}th,td{border:1px solid #b7c1c0;padding:8px}small{color:#60747c}.stamp{margin-top:30px;font-size:10px;color:#60747c;border-top:1px solid #b7c1c0;padding-top:10px}</style></head><body>${content}<div class="stamp">RackDraft · Sistema europeo · Escala 1:100 · Referencias EN 15620 / EN 15629 / EN 15635</div></body></html>`); win.document.close(); win.focus(); setTimeout(() => win.print(), 350); }
function planPdf() { const svgCopy = document.querySelector('#drawingCanvas').cloneNode(true); svgCopy.querySelector('#components-layer')?.removeAttribute('id'); openPrintDocument('RackDraft · Plano técnico', `<h1>Plano técnico · Centro logístico Norte</h1><p><b>Planta de almacenaje · Fase 02</b><br><small>Escala 1:100 · Tolerancia general ±3 mm · Sistema europeo, primer diedro</small></p><div style="border:1px solid #9aa8a8;padding:10px">${svgCopy.outerHTML.replace('<svg','<svg style="width:100%;height:auto"')}</div>`); }
function bomPdf() { const rows = bomRows().map(row => `<tr><td>${row.mark}</td><td>${row.code}</td><td>${row.description}</td><td>${row.material}</td><td>${displayQuantity(row)}</td><td>${row.unit}</td><td>${row.spec}</td><td>${row.finish}</td></tr>`).join(''); openPrintDocument('RackDraft · BOM', `<h1>Lista de materiales · BOM</h1><p><b>Centro logístico Norte · Fase 02</b><br><small>Despiece normalizado · orden ascendente de marca</small></p><table><thead><tr><th>Marca</th><th>Código</th><th>Denominación</th><th>Material / calidad</th><th>Cant.</th><th>Ud.</th><th>Dimensión / perfil</th><th>Acabado</th></tr></thead><tbody>${rows}</tbody></table>`); }
function refreshExportModal() { const rows = bomRows(); document.querySelector('#export-component-count').textContent = state.components.length; document.querySelector('#export-bom-count').textContent = rows.length; document.querySelector('#bomPreview').innerHTML = rows.map(row => `<div class="bom-row"><span class="mono">${row.code}</span><span>${row.description}</span><strong>${displayQuantity(row)} ${row.unit}</strong></div>`).join(''); }
function openExportModal() { refreshExportModal(); document.querySelector('#exportModal').classList.remove('hidden'); }

document.addEventListener('click', e => {
  const actionEl = e.target.closest('[data-action]'); const toolEl = e.target.closest('[data-tool]'); const viewEl = e.target.closest('[data-view]');
  if (toolEl) { state.activeTool = toolEl.dataset.tool; updateToolButtons(); if (['rack','aisle','annotation'].includes(state.activeTool)) addComponent(state.activeTool); else showToast('Herramienta de selección activa'); return; }
  if (viewEl) { updateView(viewEl.dataset.view); return; }
  if (!actionEl) return;
  const action = actionEl.dataset.action;
  if (action === 'grid') { state.grid = !state.grid; document.querySelector('.grid-layer').style.display = state.grid ? 'block' : 'none'; actionEl.classList.toggle('active', state.grid); showToast(state.grid ? 'Rejilla visible' : 'Rejilla oculta'); }
  if (action === 'snap') { state.snap = !state.snap; actionEl.classList.toggle('active', state.snap); showToast(state.snap ? 'Snap de 50 mm activo' : 'Snap desactivado'); }
  if (action === 'zoom-in' || action === 'zoom-out') { state.zoom = Math.max(50, Math.min(150, state.zoom + (action === 'zoom-in' ? 10 : -10))); document.querySelector('.zoom-value').textContent = `${state.zoom}%`; svg.style.transform = `scale(${state.zoom/100})`; showToast(`Zoom ${state.zoom}%`); }
  if (action === 'fit') { state.zoom = 100; svg.style.transform = 'scale(1)'; document.querySelector('.zoom-value').textContent = '100%'; showToast('Plano ajustado a la vista'); }
  if (action === 'layers') { document.querySelector('#layersPanel').classList.toggle('hidden'); }
  if (action === 'apply') applyProps();
  if (action === 'delete') { const index = state.components.findIndex(c => c.id === state.selectedId); if (index >= 0) { const removed = state.components.splice(index,1)[0]; state.selectedId = state.components[0]?.id; renderComponents(); if (state.selectedId) selectComponent(state.selectedId); showToast(`${removed.code} eliminado`); } }
  if (action === 'save') { localStorage.setItem('rackdraft-project', JSON.stringify(state.components)); showToast('Proyecto guardado localmente'); }
  if (action === 'export') openExportModal();
  if (action === 'close-export') document.querySelector('#exportModal').classList.add('hidden');
  if (action === 'export-plan-pdf') { document.querySelector('#exportModal').classList.add('hidden'); planPdf(); }
  if (action === 'export-plan-dxf') { downloadFile('rackdraft-plano.dxf', buildPlanDxf(), 'application/dxf'); showToast('Plano DXF descargado'); }
  if (action === 'export-bom-pdf') { document.querySelector('#exportModal').classList.add('hidden'); bomPdf(); }
  if (action === 'export-bom-dxf') { downloadFile('rackdraft-bom.dxf', buildBomDxf(), 'application/dxf'); showToast('BOM DXF descargada'); }
  if (action === 'print') { showToast('Preparando documentación imprimible…'); setTimeout(() => window.print(), 400); }
  if (action === 'legend') { showToast('Leyenda: 4 racks · 1 muelle · 1 protección'); }
  if (action === 'help') { showToast('Atajos: V selección · D cota · N nota · ⌘S guardar'); }
});

document.querySelector('#prop-code').addEventListener('input', e => { const c=selected(); if (c) c.code=e.target.value; renderComponents(); });
document.querySelector('#prop-label').addEventListener('input', e => { const c=selected(); if (c) c.label=e.target.value; document.querySelector('#selected-name').textContent=e.target.value; renderComponents(); });
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==='s') { e.preventDefault(); localStorage.setItem('rackdraft-project', JSON.stringify(state.components)); showToast('Proyecto guardado localmente'); } if (e.key.toLowerCase()==='v') { state.activeTool='select'; updateToolButtons(); } if (e.key.toLowerCase()==='d') { state.activeTool='dimension'; updateToolButtons(); showToast('Herramienta de cota activa'); } if (e.key.toLowerCase()==='n') { state.activeTool='annotation'; updateToolButtons(); addComponent('annotation'); } });

renderComponents(); selectComponent(state.selectedId);
