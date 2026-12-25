# Requisitos de RackDraft

## Objetivo
Aplicación en español para dibujar y documentar sistemas de almacenaje industrial sobre un plano técnico.

## Requisitos funcionales
- Lienzo técnico interactivo con selección y movimiento de componentes.
- Biblioteca para insertar racks, módulos, pasillos, muelles, protecciones y anotaciones.
- Edición de cotas y unidades métricas.
- Inspector de propiedades con dimensiones, niveles, carga, material, color e identificador.
- Rejilla configurable, zoom y snap.
- Capas para estructura, cotas, circulación, seguridad y anotaciones.
- Leyenda con símbolos, códigos, descripciones y cantidades.
- Exportación/documentación imprimible conservando escala, cotas y leyenda.
- Exportación de plano y BOM en PDF imprimible y DXF descargable.
- Catálogo de tipologías de almacenaje con filtros por familia y presets de escenario.
- Panel de ingeniería con parámetros L/H/P/N/M/Q, unidad de carga, equipo de manutención, disposición, KPIs y validaciones orientativas.

## Criterios derivados del manual adjunto
- Soporte conceptual para planta, alzado y perfil.
- Escala visible 1:100 y referencia a sistema europeo.
- Representación de pasillos, módulos de paletización, cotas L/D/g/h1, protecciones y palet europeo 1200 × 800 mm.
- Referencias visibles a EN 15620, EN 15629 y EN 15635.
- Cuadro de rotulación con instalación, fecha, escala y tolerancia.

## Primera entrega
Se implementa una vista de plano funcional, con datos de ejemplo editables, controles de herramienta y propiedades, junto con un panel de ingeniería de escenarios. La persistencia remota, la colaboración multiusuario y el cálculo estructural firmado no forman parte de esta primera entrega. El botón Guardar conserva los componentes en el almacenamiento local del navegador; las validaciones del panel son orientativas.
