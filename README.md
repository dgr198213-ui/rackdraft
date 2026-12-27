# RackDraft · anteproyecto de almacenaje

Aplicación web en español para que un técnico configure un escenario de almacenaje, dibuje y edite una implantación preliminar y genere documentación técnica sin precios. El comercial puede incorporar precios fuera de la aplicación; el proyecto exportado mantiene geometría, escenario e información de trazabilidad para que ingeniería continúe el trabajo.

**Estado del resultado: anteproyecto, no diseño de fabricación.** Las capacidades admisibles, masas estructurales, perfiles, anclajes, holguras, gálibos y cumplimiento normativo quedan pendientes cuando no existe una fuente aplicable, trazable y verificada. Las posiciones mostradas son estimaciones geométricas; no son capacidades estructurales. No se deben presentar como verificados datos inferidos de catálogos o compendios sin comprobar fabricante, modelo, documento, edición y página/tabla.

## Funciones

- Lienzo SVG editable con vistas de planta, alzado y perfil; inserción, selección, arrastre, cotas, anotaciones, capas, rejilla y zoom.
- Panel de escenario con diez familias identificadas en el catálogo y el ZIP: convencional, compacta, push-back, dinámica, shuttle, autoportante AS/RS, cantilever, media carga, ligera/picking y móvil de archivo IM-55. La variante móvil no es paletizada; el ejemplo IM-55 de p. 19 es una plantilla documental, mientras que raíles, accionamiento, bloqueos, seguridad, cargas y masas quedan pendientes de fabricante e ingeniería.
- Configuración de geometría, mercancía declarada, unidad de carga, equipo de manutención y disposición. Calcula la demanda solicitada de mercancía por nivel y total cuando los datos alcanzan; muestra fórmula e hipótesis, y la separa de cualquier referencia documental y de la capacidad admisible.
- Referencias SP-1/SP-2 solo como candidatas cuando longitud y fondo coinciden exactamente con sus tablas; no se extrapola ni se infiere que el escenario tenga ese modelo. Otras capacidades y masas estructurales permanecen pendientes si falta una fuente compatible.
- Memoria técnica preliminar PDF y Word (.docx), además de desglose de componentes; masas y cantidades no sustentadas se marcan pendientes. No hay precios.
- Exportaciones PDF y DXF del plano, PDF de BOM, memoria técnica PDF/Word, inventario JSON de fuentes y copia JSON del proyecto.
- Catálogo de fabricante opcional en JSON. Para aceptarlo se exige procedencia: fabricante, familia/modelo, documento, edición y página o tabla.
- Autosave local en el navegador; importación y exportación de proyectos JSON incluyen el escenario de ingeniería.

## Fuentes y estado de verificación

El inventario derivado de `NORMATIVA.zip` identifica 52 documentos por sus metadatos y clasificación preliminar. La aplicación no distribuye copias de esos documentos y el inventario **no significa que su contenido esté extraído ni verificado**. Se revisó por separado «Manual Técnico IM-55 MOVIL.doc» (IMPEX, revisión septiembre de 2004, pp. 3, 15 y 17): menciona 180 kg/bandeja; 70 kg/bandeja para carga pequeña; 120/150 kg/bandeja para carga normal; 70/200 kg/bandeja según configuración; hasta 2.000 kg/tramo; y chasis de 3.000 kg con tirador o 6.000 kg con volante. El manual no permite vincular sin ambigüedad esas cifras a una configuración única. `Q` permanece vacío por defecto y no se declara capacidad admisible. La aplicación estima bandejas por nivel bajo la hipótesis explícita de una bandeja por módulo y nivel, sin duplicar caras; si se introduce Q, obtiene una demanda solicitada, no una capacidad. No utiliza para móvil la fórmula genérica de palés. El caso de p. 19 —dos módulos de 1.219 × 400 mm, seis niveles, raíles de 4.322 mm, chasis con volante— sirve solo como ejemplo documental.

Las referencias de capacidad que sí se muestran están delimitadas por su magnitud y contexto documental; no se presentan como capacidades validadas de la configuración elegida:

- **Convencional:** Manual General 6 diferencia kg por bastidor y kg por par de vigas (p. ej., 1.015 kg por par para Sp80 L, U60 y 2.000 mm). No se transforma en kg/nivel o kg/palet.
- **Compacta:** tablas SP80/SP115 y DI125/DI150 corresponden a diseños distintos; no se intercambian ni se convierten a capacidad general.
- **Push-back:** Manual de Dinámicas, III-E2, cita hasta 1.200 kg por paleta para carros estándar; no es carga por nivel o módulo.
- **Dinámica:** 80/120 kg describe rodamientos y L/250 un criterio de flecha, no carga admisible.
- **Shuttle y autoportante:** no se identificó una tabla de capacidad compatible en los documentos revisados; dato pendiente.
- **Cantilever ligero:** anexo 14ACCLES00 indica 180/150/120/100/90/80/70 kg por ménsula para longitudes 400/500/600/700/800/900/1.000 mm. No se suman para inferir capacidad de nivel o tramo.
- **Media carga y ligera/picking:** tablas SP-1 (400/300/250/180 kg/nivel para 750/900/1.050/1.266 mm) y SP-2 (700/550/400 kg/nivel para 1.500/1.800/2.100 mm) solo generan una referencia candidata ante coincidencia exacta de longitud y fondo. El modelo y la compatibilidad del producto deben confirmarse con el fabricante; máximos citados de 3.200/5.500 kg por módulo no se suman a la carga por nivel.
- **Móvil IMPEX:** se conservan por separado las distintas referencias de bandeja, nivel, tramo y chasis; no se concilian ni se asignan automáticamente a un escenario.

En las diez familias la **capacidad admisible** y la **masa propia de estructura** permanecen pendientes de confirmación de fabricante e ingeniería. Antes de convertir cualquier referencia en regla o dato de cálculo, hay que revisar la configuración aplicable y la fuente original; si falta respaldo, el dato permanece pendiente.

## Ejecución local

Requisitos: Node.js y pnpm compatibles con las versiones fijadas en `package.json`.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Vite sirve la aplicación en el puerto 3000. Para compilar y validar:

```bash
pnpm test
pnpm build
```

`pnpm test` comprueba la sintaxis JavaScript, tipos TypeScript y pruebas unitarias Vitest.

## Guardado y límites

Los proyectos se guardan en el almacenamiento local del navegador y pueden descargarse en JSON para trasladarlos manualmente. No hay sincronización entre dispositivos, autenticación, colaboración multiusuario ni almacenamiento central. No se incluye cálculo estructural, certificación, validación de instalación ni firma técnica. El catálogo y las configuraciones tipo son ayudas de predimensionado, no autorización para construir o instalar.

Las elevaciones y el desglose de familias distintas de la convencional son preliminares y esquemáticos. Las cantidades calculadas son recuentos geométricos orientativos; no son una lista de suministro validada. La memoria reserva como pendientes capacidad admisible, masa propia, especificaciones y comprobaciones que carezcan de respaldo suficiente.
