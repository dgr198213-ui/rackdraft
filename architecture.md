# RackDraft — Arquitectura y diseño

## Arquitectura
- Aplicación web estática con Vite y JavaScript modular en `src/main.js`.
- El lienzo se representa con SVG para mantener cotas, etiquetas y geometría nítidas a cualquier zoom.
- El estado del proyecto vive en memoria durante esta primera versión; las interacciones de selección, inserción, propiedades, capas, zoom, rejilla y exportación imprimible son funcionales.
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
