# RackDraft — arquitectura y diseño

## Arquitectura
- Aplicación web estática en Vite. Interfaz en JavaScript y lógica geométrica/técnica sin DOM en TypeScript bajo `src/core/`.
- Sin SDK, llamadas de API, analítica, login o almacenamiento de Manus AI en la aplicación empaquetada; build estático de Vite publicable en GitHub Pages y operable sin backend.
- El SVG editable es el espacio central de trabajo; geometría y documentos usan mm.
- El catálogo centralizado conserva diez familias. La estantería móvil IM-55 se modela como archivo, no como estantería paletizada; sus datos de bandeja, tramo, chasis y accionamiento son magnitudes separadas.
- Separar catálogo de sistemas, geometría/cantidades, fuentes y configuración de estimación. Las referencias de fabricante se modelan como registros tipados con familia, fabricante/modelo, documento/edición, página/tabla, magnitud/unidad, intervalo/configuración y limitaciones. No se asignan automáticamente a escenarios incompatibles.
- Separar el inventario de fuentes (`technical-sources.json`) de los registros de datos técnicos. Un dato utilizable exige vínculo a ruta exacta y fabricante/modelo, edición, página/tabla, componente, magnitud/base/unidad, configuración, condiciones, limitaciones, huella del original, revisor y fecha; los campos desconocidos se mantienen `null`. El estado de documento inventariado no promueve por sí mismo un dato.
- El motor actual es de demanda geométrica de mercancía, no estructural. Las referencias de fabricante solo se conservan como candidatas explícitas; no se presentan como capacidad admisible. Un futuro motor APR determinista vive en un módulo separado, consume entradas con procedencia y bloquea resultados si faltan datos obligatorios o la configuración queda fuera del dominio validado.
- Ruta de estados por configuración: `borrador` → `estimación no verificada` → `datos de fabricante verificados` → `cálculo ejecutado no revisado` → `cálculo revisado` → `instalación validada` → `inspección vigente`. Son estados distintos, no una promoción automática. Cualquier cambio en entradas críticas invalida el cálculo/aprobación asociado.
- La primera familia susceptible de tener solver es APR. El solver no se habilita hasta pasar casos de referencia acordados, comparación independiente y revisión de software; RackDraft no genera cálculo estructural APR en el estado actual. Las nueve familias restantes continúan disponibles para dibujo y oferta preliminar sin heredar fórmulas o capacidades APR.
- Las reglas especiales por familia (incluido archivo móvil) no pasan por un cálculo genérico de palets. Ausencias se expresan como `null`/pendiente, nunca como cero.
- El inventario documental vive como metadatos JSON versionados. Los PDFs/DOC originales permanecen fuera del bundle; el registro cita nombres, rol y estado de revisión, sin convertir el inventario en una validación.
- Persistencia local mediante `localStorage`, importación/exportación JSON validadas, plano imprimible, DXF, memoria PDF y exportación de memoria Word `.docx`.
- El catálogo de diez familias alimenta una herramienta de colocación: al elegir una familia y su escenario, el siguiente clic en Planta crea un nuevo elemento, sin reemplazar filas existentes. Cada rack guarda su familia, geometría y propiedades específicas; seleccionar el elemento permite moverlo con el cursor y editarlo en el inspector.
- El inspector combina parámetros geométricos comunes (módulos, niveles y cotas) con campos específicos definidos por familia. El dibujo SVG usa símbolos esquemáticos distintos para los sistemas de flujo, compactación, shuttle, móvil y cantilever; las vistas ortogonales comparten la configuración del elemento seleccionado.
- Las dimensiones gráficas utilizadas cuando falta una altura (p. ej. archivador móvil) son únicamente una representación esquemática separada del dato de ingeniería; el campo continúa pendiente hasta que el técnico introduzca una altura. La persistencia conserva los datos específicos y migra proyectos antiguos a valores predeterminados sin atribuirles fuente.
- Pasillos, muelles, protecciones, cotas y anotaciones siguen siendo herramientas independientes; guardar, deshacer/rehacer e importar/exportar incluyen las propiedades de los sistemas.
- La configuración editable del cajetín y escala se conserva en metadatos validados del proyecto y se aplica a la lámina PDF.
- El contenido de memoria se construye una sola vez en una representación estructurada común y se renderiza tanto a PDF/impresión como a DOCX, para que advertencias, fórmulas, fuentes y pendientes no diverjan.
- El modelo común de oferta incluye una descripción del sistema basada en datos configurados, con texto técnico editable por proyecto y una descripción generada de respaldo; no convierte datos pendientes en prestaciones.
- El anexo gráfico de oferta reutiliza la geometría del plano para una lámina A3 apaisada de tres vistas (planta general, alzado y perfil del rack seleccionado), con escalas indicadas por vista y el mismo cajetín. El HTML/PDF conserva SVG vectorial y el DOCX incorpora la misma lámina como SVG con alternativa PNG.
- Estado del proyecto: borrador o preliminar pendiente de ingeniería. No existe estado validado ni sello de cumplimiento.

## Dirección visual

### Movimiento de diseño
Mesa de ingeniería editorial: precisión de CAD ligero con la calma material de un estudio de arquitectura.

### Principios
1. La geometría manda: el plano es el foco y la interfaz se comporta como herramienta.
2. Medidas, entradas de carga y estado de revisión tienen prioridad visual.
3. Cada resultado distingue demanda, estimación hipotética, referencia de fabricante y dato pendiente.
4. La interfaz mantiene densidad de información técnica sin convertir supuestos en aprobaciones.
5. Fuentes y pendientes aparecen junto a la decisión a la que afectan.

### Color y disposición
Fondo azul-negro de taller, superficies grafito, ámbar topográfico para selección/advertencia, cian para circulación y blanco cálido para lectura. Banco de trabajo asimétrico: barra superior, herramientas a la izquierda, plano central, inspector a la derecha y estado de revisión visible.

### Interacción y tipografía
Selección y herramienta activa quedan visibles; el hover es discreto y el lienzo no se desplaza al cambiar paneles. Inter para interfaz e IBM Plex Mono para medidas, códigos y metadatos.

### Esencia de marca
Tablero técnico para convertir datos de almacén en una propuesta preliminar editable y trazable. Preciso, sereno, explícito.
