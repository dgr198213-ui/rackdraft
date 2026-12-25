# RackDraft — Arquitectura y diseño

## Arquitectura
- Aplicación web estática con Vite y JavaScript modular en `src/main.js`.
- El lienzo se representa con SVG para mantener cotas, etiquetas y geometría nítidas a cualquier zoom.
- El estado de edición vive en memoria; el usuario puede guardar los componentes en `localStorage` y recuperarlos en el mismo navegador. El historial local admite hasta 50 cambios del plano.
- La herramienta Pasillo crea componentes `aisle` en la capa de circulación con longitud y ancho propios; Nota crea componentes `annotation` en anotaciones, con código y texto editables. No se reutilizan tipos de rack, muelle o protección para representar estos elementos.
- Las interacciones de selección, inserción, propiedades, capas, zoom, rejilla, deshacer/rehacer y exportación imprimible están disponibles en esta primera versión.
- `componentViewBox` y `rackProjectionMarkup` conservan la geometría en planta y generan proyecciones esquemáticas: Alzado mapea longitud/altura y Perfil profundidad/altura. No son vistas CAD normativas ni aptas para fabricación. En estas vistas se permite inspeccionar, pero la edición de posición e inserción queda reservada a Planta.
- Las exportaciones de plano PDF/DXF siguen la vista activa; las cotas de planta y su escala se limitan a Planta. La BOM incluye familias de rack y auxiliares contabilizadas, no pasillos ni notas.
- El panel de ingeniería añade un catálogo local de 9 tipologías, presets, parámetros métricos y validaciones orientativas; su salida puede aplicarse al componente rack del plano.
- `public/manus-routes.json` documenta la vista raíz estable.

## Dirección visual

### Movimiento de diseño
Mesa de ingeniería editorial: precisión de CAD ligero con la calma material de un estudio de arquitectura.

### Principios
1. La geometría manda: el canvas es el foco y la interfaz se comporta como herramienta, no como dashboard genérico.
2. La información crítica tiene jerarquía: medidas, niveles, cargas y estado de revisión se ven antes que los metadatos secundarios.
3. Cada control deja rastro: selección, snap, capas activas y herramienta actual se indican con señales visuales persistentes.
4. La densidad es intencional: paneles compactos, pero con aire alrededor de las decisiones importantes.
5. La exploración de escenarios está separada del plano para no contaminar la lectura del dibujo.

### Filosofía de color
Fondo azul-negro de taller para reducir fatiga visual; superficies grafito para separar instrumentos; ámbar de topografía como color propio para cotas, selección y acción; cian reservado a flujo y circulación; blanco cálido para lectura técnica.

### Paradigma de layout
Un banco de trabajo asimétrico: barra superior mínima, rail de herramientas a la izquierda, plano dominante en el centro, inspector vertical a la derecha y una cinta inferior de estados. El lienzo ocupa la mayor parte del área, con paneles que se sienten acoplados al plano.

### Elementos firma
- Retícula fina con ejes y marcadores métricos, como una lámina de replanteo.
- Etiquetas monoespaciadas de medidas y chips de estado en ámbar.
- Barra inferior de “salud del plano” con norma, escala, unidades y snap.

### Interacción y animación
El hover ilumina bordes con una transición de 160 ms. Los elementos seleccionados muestran un halo ámbar y handles discretos. El zoom se aplica con transición breve; los cambios de panel no desplazan el canvas. No hay animación decorativa.

### Tipografía
Inter para interfaz y lectura; IBM Plex Mono para cotas, códigos, coordenadas y metadatos de ingeniería. Jerarquía compacta: títulos 18–22 px, etiquetas 10–11 px en mayúsculas espaciadas, valores 12–14 px.

### Esencia de marca
El tablero de dibujo operativo para convertir una distribución de almacén en un plano claro, verificable y documentable. Preciso, sereno, industrial.

### Voz
Directa y experta, sin burocracia. “Define el módulo. El plano calcula el resto.” / “Cada pasillo cuenta: deja la holgura visible.”

### Wordmark y marca
Un monograma `RD` construido como dos perfiles verticales y un larguero horizontal, acompañado del wordmark RackDraft.

### Color distintivo
Ámbar topográfico `#F0A34B`.
