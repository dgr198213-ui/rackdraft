# Requisitos de RackDraft — oferta de diseño preliminar

## Objetivo
Aplicación web en español para que el técnico prepare una oferta de diseño e implantación de sistemas de almacenamiento, edite planos y genere una memoria técnica y desglose de cantidades/pesos. El proyecto preliminar podrá continuar en ingeniería después de la aprobación comercial. No incluir precios.

## Alcance funcional
- Mantener las diez familias identificadas en el catálogo y el ZIP: convencional, compacta, push-back, dinámica, shuttle, autoportante, cantilever, media carga, ligera/picking y estantería móvil de archivo.
- Conservar el plano editable en mm: nave, racks, pasillos, muelles, protecciones, cotas y anotaciones; ofrecer planta, alzado y perfil.
- Permitir elegir cualquiera de las diez familias como herramienta de dibujo, colocar múltiples sistemas en el plano sin sobrescribir otros elementos y editar cada sistema de forma independiente.
- Al seleccionar un sistema, ofrecer parámetros de geometría generales (módulos, niveles, altura, profundidad, primera cota y paso entre niveles cuando aplique) y opciones específicas de su familia; la descripción generada debe reflejar la configuración guardada.
- Permitir seleccionar y mover elementos con el cursor en planta, y cambiar sus parámetros en el inspector; familia, propiedades y posición deben sobrevivir a guardar, exportar e importar el proyecto.
- Conservar las herramientas de pasillos, muelles, protecciones, cotas y anotaciones, además de configurar el cajetín (título, cliente, revisión, tolerancias, responsable) y la escala. Si la escala manual no cabe, advertir y no sustituirla en silencio.
- Distinguir dimensiones de nave, geometría de rack, unidad y masa de carga, equipo de manutención y configuración del sistema.
- Exportar plano imprimible en PDF, plano en DXF compatible con AutoCAD, memoria técnica en PDF y Word (.docx), BOM técnica y proyecto editable JSON.
- La oferta/memoria PDF y Word incluirá una descripción del sistema basada en el escenario y geometría configurados, con campos desconocidos marcados como pendientes y sin inferir prestaciones no verificadas; permitirá añadir una descripción técnica editable.
- La oferta incorporará una lámina A3 apaisada con planta general, alzado y perfil del rack de referencia/seleccionado, identificados en un cajetín editable (proyecto, cliente, título, revisión, responsable, fecha, tolerancias y escala). Si la escala manual no cabe, la exportación avisará en vez de cambiarla en silencio.
- Excluir precios, costes, márgenes, descuentos e importes de pantallas, exportaciones y archivos de proyecto.

## Estimaciones y trazabilidad de cargas
- Calcular y mostrar, cuando los datos lo permitan, la **carga de mercancía solicitada por nivel** a partir de la masa declarada por unidad/carga y del número geométrico estimado de unidades por nivel. Mostrar la fórmula, los factores, las unidades, los datos de entrada y la configuración asumida. La demanda calculada no es capacidad resistente.
- Mostrar por separado: (1) demanda solicitada por nivel, (2) referencia documental candidata o estimación hipotética de predimensionado cuando exista método y base suficientes, y (3) capacidad admisible, que permanece pendiente de fabricante/ingeniería.
- No exigir ni inventar un «máximo recomendado» cuando falte una fuente aplicable o un método explícito. Toda referencia o estimación para oferta debe mostrar familia, fabricante/fuente, documento, edición, página/tabla, magnitud/base, compatibilidad, método, supuestos y estado de verificación; nunca se presenta como capacidad admisible. No mezclar marcas, modelos ni configuraciones.
- Usar datos de una tabla de fabricante solo cuando se respeten su unidad (bandeja, nivel, par de vigas, pilar, tramo, ménsula, chasis), modelo y condiciones. No interpolar tablas, no convertir una carga por bandeja en carga por nivel sin contar apoyos/elementos, y no usar cargas de ensayo o acciones normativas como capacidad de trabajo.
- Cuando no haya correspondencia verificable con una configuración exacta, la aplicación podrá presentar una **estimación explícitamente hipotética de predimensionado**, separada de las referencias documentales, con método y supuestos visibles, etiqueta de incertidumbre y confirmación pendiente. Nunca se presenta como dato de fabricante. Si los datos no alcanzan ni para esa estimación (por ejemplo, falta una unidad o una magnitud base), el resultado queda pendiente con explicación, no se inventa un cero.
- Distinguir masa de mercancía de masa propia de estructura. Estimar peso estructural solo desde masas de piezas o tablas trazables y aplicables; en su ausencia, mostrar pendiente, no cero.
- En estantería móvil de archivo, no aplicar las fórmulas de palets. Estimar bandejas por nivel solo con una hipótesis explícita de módulos/caras, y distinguir carga por bandeja, carga por nivel/tramo, chasis y accionamiento. Las diferentes cifras del IM-55 se conservan contextualizadas y no se concilian por conjetura.
- Guardar en el proyecto los datos de entrada, parámetros de estimación y referencias versionadas necesarias para reproducir las cifras.

## Ruta de validación técnica
- Mantener las diez familias disponibles para diseño e implantación preliminar. Desarrollar y habilitar la verificación estructural por familia, comenzando por rack APR; ninguna fórmula APR se reutiliza como capacidad de otra familia.
- El inventario documental y una referencia extraída no equivalen a dato de fabricante verificado. Cada dato técnico estructurado debe enlazar una ruta exacta de fuente y registrar fabricante, modelo, documento/edición, página/tabla, componente, magnitud y base de unidad, configuración, condiciones, limitaciones, huella del original y revisor/fecha. Ausencias quedan `null`/pendientes.
- Solo una revisión explícita puede promover un registro de «pendiente» a «dato de fabricante verificado». Coincidencia nominal, OCR, presencia en el ZIP o cumplimiento de campos por sí solos no lo verifican. Datos incompletos, incompatibles o fuera de dominio no alimentan estimaciones.
- Para iniciar un cálculo APR, el expediente por configuración debe exigir, como mínimo: unidad de carga, masa y dimensiones; distribución/posición de carga; geometría y niveles; fabricante/modelos de montantes, vigas, uniones y arriostramientos; materiales; placas base/anclajes; equipo de manutención; emplazamiento y acciones aplicables; y datos de losa/apoyo dentro del alcance. Cada dato incluye unidad, procedencia y responsable; los faltantes bloquean el cálculo.
- Los estados del expediente son independientes: `borrador`, `estimación no verificada`, `datos de fabricante verificados`, `cálculo ejecutado no revisado`, `cálculo revisado`, `instalación validada` e `inspección vigente`. Ningún estado posterior se infiere del anterior; capacidad admisible y aprobación siguen pendientes hasta completar sus puertas de revisión.
- El motor APR debe ser determinista y versionado, producir estado explícito (`no iniciado`, `bloqueado por datos`, `resultado no revisado`, `revisión aprobada`), registrar hipótesis, combinaciones, resultados y exclusiones, e invalidar el resultado si cambia una entrada crítica. Solo se habilita tras casos de referencia revisados independientemente y revisión técnica del software.
- Mientras no exista ese motor y su validación independiente, RackDraft no presenta cargas APR como calculadas. Las otras familias siguen en anteproyecto; pueden conservar estimaciones y referencias explícitamente preliminares cuando haya base documental aplicable, sin presentar capacidad admisible o cálculo estructural.

## Documentación y revisión
- Toda pantalla, plano y documento debe identificar «Diseño preliminar — pendiente de revisión de ingeniería» y explicar que las estimaciones no son cálculo validado, capacidad admisible, certificación ni autorización de montaje. Mostrar los datos faltantes y la recomendación de confirmar configuración/capacidades con el fabricante.
- Memoria técnica: proyecto y cajetín, implantación, sistema y configuración, cargas solicitadas y estimadas por nivel, máximo recomendado preliminar y fundamento, desglose de elementos/pesos (separando mercancía y estructura), fuentes aplicables, supuestos, advertencias y pendientes.
- Mantener registro de las 52 entradas inventariadas del ZIP; indicar roles/estado de revisión. No distribuir los documentos originales con la aplicación ni atribuir verificación a su mera presencia en el inventario.
- No incluir estado “validado”, sello de conformidad o afirmaciones de cálculo completo.

## Persistencia
- Mantener guardado local, importación/exportación JSON, validación de límites/tipos, compatibilidad con proyectos anteriores y conservación del escenario, unidades, parámetros y trazabilidad de estimaciones.
- Proyectos anteriores sin configuración familiar específica deben abrir con valores por defecto seguros; campos desconocidos (incluidas cargas y altura cuando la fuente la deja pendiente) no se convertirán en datos verificados por el dibujo.
- La configuración de cajetín y escala pertenece al proyecto y se refleja en el PDF de plano.
- Los documentos originales del ZIP permanecen fuera del bundle; solo se guardan metadatos/referencias y estado de revisión.

## Independencia de plataforma
- La aplicación ejecutable y su compilación deben funcionar de forma autónoma, sin SDK, API, autenticación, analítica ni almacenamiento externo.
- Mantener Vite y los paquetes versionados del proyecto como dependencias de compilación; el resultado estático debe poder publicarse y usarse desde GitHub Pages o cualquier servidor estático compatible.
- No incluir manifiestos ni rutas exclusivas de un proveedor en el bundle publicado.

## Límites explícitos
RackDraft es solo una herramienta de trabajo para preparar diseño/implantación y una oferta técnica preliminar; puede publicarse como aplicación, pero nunca se dará como cálculo válido para proyecto. No sustituye cálculo estructural conforme a norma ni comprobaciones de solera/cimentación, anclajes, acción sísmica, estabilidad, tolerancias o condiciones locales. El ingeniero competente y el fabricante deben revisar, ajustar y aprobar el proyecto posterior.
