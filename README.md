# RackDraft

RackDraft es una aplicación web en español para dibujar, explorar y documentar sistemas de almacenaje industrial sobre un plano técnico. Está orientada a la fase de anteproyecto y predimensionado: permite representar racks y elementos auxiliares, revisar sus propiedades, preparar una lista de materiales (BOM) y exportar la documentación en PDF o DXF.

> Las validaciones del panel de ingeniería son orientativas. RackDraft no sustituye el cálculo estructural, la comprobación normativa ni la revisión y firma de un técnico competente.

## Funcionalidades principales

- Lienzo SVG interactivo con vista de **planta** y proyecciones ortogonales esquemáticas de **alzado** y **perfil**.
- Selección, arrastre, inserción y edición de componentes en planta; las elevaciones permiten inspeccionar, pero no mover ni insertar elementos.
- Herramientas diferenciadas: **Estantería** crea racks; **Pasillo** crea un elemento de circulación con longitud y ancho propios; **Nota** crea una anotación editable con identificador y texto. También hay muelles y protecciones de ejemplo.
- Inspector de propiedades con dimensiones, niveles, carga, material, color e identificador.
- Rejilla configurable, zoom y ajuste a rejilla (*snap*).
- Capas independientes para estructura, cotas, circulación, seguridad y anotaciones.
- Catálogo de nueve tipologías de almacenaje:
  - Convencional — ALM-01
  - Compacta — ALM-02
  - Push-back — ALM-03
  - Dinámica — ALM-04
  - Shuttle — ALM-05
  - Autoportante AS/RS — ALM-06
  - Cantilever — ALM-07
  - Media carga — ALM-08
  - Ligera — ALM-09
- Presets de escenario y parámetros de ingeniería `L / H / P / N / M / Q`.
- Selección de unidad de carga, equipo de manutención y disposición.
- KPIs de escenario y cuatro validaciones orientativas.
- BOM basada en el despiece técnico del manual, con puntales, diagonales, largueros, conectores, clavijas, placas base y anclajes.
- Exportación del plano y la BOM en **PDF** y **DXF**.
- Referencias visibles a EN 15620, EN 15629 y EN 15635.

## Requisitos previos

- Node.js 18 o superior.
- npm 9 o superior, o pnpm 8 o superior.
- Navegador moderno con soporte para SVG, Pointer Events y descarga de archivos. Se recomienda Chrome, Chromium, Edge o Firefox actualizado.

Comprueba las versiones instaladas:

```bash
node --version
npm --version
pnpm --version
```

No es necesario instalar una base de datos ni configurar variables de entorno para ejecutar la versión actual.

## Instalación

Clona el repositorio y entra en la carpeta del proyecto:

```bash
git clone https://github.com/dgr198213-ui/rackdraft.git
cd rackdraft
```

Instala las dependencias con pnpm:

```bash
pnpm install
```

También puedes usar npm:

```bash
npm install
```

## Desarrollo local

Inicia el servidor de desarrollo:

```bash
pnpm dev
```

Con npm:

```bash
npm run dev
```

La aplicación estará disponible en:

```text
http://localhost:3000/
```

El servidor solo escucha en `localhost`. Para probar desde otro dispositivo de una red de confianza: `pnpm dev --host`.

## Compilación y vista previa de producción

Genera la compilación optimizada:

```bash
pnpm run build
```

La salida se crea en `dist/`.

Para servir la compilación localmente:

```bash
pnpm run preview
```

La vista previa vuelve a estar disponible normalmente en `http://localhost:4173/`.

## Flujo de uso

### 1. Explorar el plano

Al abrir RackDraft se muestra un plano técnico con escala, rejilla y elementos de ejemplo. **Planta** muestra la distribución en suelo; **Alzado** representa frontalmente los racks, con longitud y altura; **Perfil** los representa transversalmente, con profundidad y altura. Estas dos elevaciones son proyecciones esquemáticas de referencia, no dibujos CAD a escala ni documentación de fabricación. El zoom permite trabajar con el conjunto o acercarse a una zona concreta.

### 2. Insertar componentes

Selecciona una herramienta y haz clic en el lienzo de **Planta** para colocarla. **Pasillo** crea un elemento en la capa Circulación, con ancho inicial de 3.200 mm y longitud editable. **Nota** crea una anotación en la capa Anotaciones; escribe su texto y código en el inspector. Ambos son elementos propios, no sustitutos de racks, muelles o protecciones. Los componentes pueden seleccionarse y arrastrarse en Planta. El ajuste a rejilla ayuda a mantener una disposición ordenada; puede desactivarse cuando se necesite una posición libre.

### 3. Editar propiedades

Selecciona un componente para abrir su inspector. Los campos dependen del tipo de elemento: los racks incluyen dimensiones, niveles y carga; los pasillos, longitud y ancho; las notas, identificador y texto. Según corresponda, también puedes revisar o modificar:

- Identificador y descripción.
- Longitud, profundidad y altura.
- Número de niveles.
- Carga por nivel o por módulo.
- Material, acabado y color.
- Capa de representación.

Los cambios se reflejan en el lienzo y en la documentación generada.

### 4. Usar el panel de ingeniería

Abre **Ingeniería** para consultar el catálogo de tipologías. Puedes filtrar los sistemas, seleccionar una familia y cargar un preset. Después ajusta los parámetros `L`, `H`, `P`, `N`, `M` y `Q`, la unidad de carga, el equipo de manutención y la disposición.

El panel calcula KPIs de referencia y muestra validaciones orientativas relacionadas con capacidad, pasillos, altura y configuración. Con **Aplicar al plano**, la configuración seleccionada se convierte en el sistema de rack activo del dibujo.

### 5. Revisar capas y cotas

Activa o desactiva las capas de estructura, circulación, seguridad, cotas y anotaciones para preparar la vista que quieres documentar. Mantén visibles las capas necesarias antes de exportar.

### 6. Generar la documentación

Usa el control de exportación para generar:

- **PDF**: documentación imprimible de la vista activa, con cuadro de rotulación, leyenda y BOM.
- **DXF**: geometría vectorial de la vista activa. Usa capas como `ESTRUCTURA`, `CIRCULACION`, `ANOTACIONES` y `SEGURIDAD`; hay exportaciones separadas para plano y BOM.

Cada rack es una fila de módulos contiguos (con opción de doble fila); solo la tipología convencional genera despiece. Las piezas de celosía salen de un catálogo local en JSON que se carga desde «Exportar» y no forma parte del repositorio. El proyecto se guarda solo en el navegador; desde «Exportar» se descarga y se abre una copia en JSON. Las filas se pueden girar 90° y se pueden fijar las medidas de la nave. Alzado y perfil se dibujan a escala con cotas, y el PDF del plano es una lámina A3 con cajetín, leyenda y escala normalizada. La BOM se calcula a partir de los racks, muelles y protecciones; pasillos y anotaciones no se cuentan como material de estantería. La Planta se dibuja proporcional en ambos ejes y el DXF de Planta sale en mm; el PDF no garantiza una escala de impresión. Al exportar Alzado o Perfil, la salida indica que se trata de una vista esquemática, sin escala normativa.

## Estructura del proyecto

```text
rackdraft/
├── public/
│   └── manus-routes.json       # Manifiesto de la ruta raíz
├── src/
│   ├── main.js                 # Estado, UI, SVG, ingeniería y exportaciones
│   └── style.css               # Estilos de la aplicación
├── architecture.md             # Decisiones de arquitectura y dirección visual
├── requirements.md             # Requisitos funcionales y criterios del manual
├── .github/workflows/ci-cd.yml # Validación y despliegue automático
├── package.json                # Scripts y dependencias
├── package-lock.json / pnpm-lock.yaml
└── README.md                   # Esta documentación
```

La aplicación utiliza Vite como servidor y empaquetador. La interfaz está implementada con JavaScript modular, HTML generado desde la aplicación y CSS, con un lienzo SVG interactivo. El botón **Guardar** o el atajo `Ctrl+S` / `⌘S` guarda los componentes en el almacenamiento local del navegador y los restaura al volver a abrir la aplicación en ese mismo navegador. **Deshacer** y **Rehacer** (también `Ctrl+Z` / `⌘Z`, `Ctrl+Y` / `⌘Y` y `Ctrl+Shift+Z` / `⌘Shift+Z`) permiten recorrer hasta 50 cambios recientes del plano.

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `pnpm dev` | Inicia Vite en modo desarrollo en el puerto 3000. |
| `pnpm run build` | Genera la compilación de producción en `dist/`. |
| `pnpm run preview` | Sirve localmente la compilación de producción. |
| `pnpm test` | Comprueba la sintaxis de `src/main.js`. |

## Integración y despliegue continuo

El repositorio incluye [GitHub Actions](https://github.com/dgr198213-ui/rackdraft/actions) en `.github/workflows/ci-cd.yml`.

En cada `push` y pull request contra `main`, el flujo:

1. Instala Node.js 20 y pnpm 9.
2. Instala las dependencias con `pnpm install --frozen-lockfile`.
3. Comprueba la sintaxis JavaScript con `pnpm test`.
4. Ejecuta `git diff --check`.
5. Genera la compilación de producción con `pnpm run build`.

Cuando el cambio llega a `main`, el mismo artefacto validado se publica automáticamente en **GitHub Pages** mediante `actions/deploy-pages`. La configuración de Vite usa `/rackdraft/` como base únicamente en GitHub Actions, por lo que la aplicación funciona tanto en desarrollo local como en la URL del repositorio.

Para activar el despliegue la primera vez, entra en **Settings → Pages** del repositorio y selecciona **GitHub Actions** como fuente de compilación. Después de una ejecución correcta, la dirección será normalmente:

```text
https://dgr198213-ui.github.io/rackdraft/
```

Los pull requests solo ejecutan la validación; no publican cambios. El despliegue queda restringido a la rama `main`.

## Validación del proyecto

Antes de entregar cambios, ejecuta:

```bash
node --check src/main.js
pnpm run build
git diff --check
```

Para una comprobación manual rápida, verifica que puedes:

1. Abrir el panel de Ingeniería.
2. Seleccionar una tipología y aplicar un preset.
3. Cambiar un parámetro numérico sin perder el foco.
4. Aplicar la configuración al plano.
5. Seleccionar y arrastrar un componente.
6. Generar un PDF y un DXF.

## Criterios técnicos y alcance

RackDraft toma como referencia conceptual el manual técnico incluido durante el desarrollo y sus criterios sobre vistas, escala, sistema europeo, holguras, circulación y despiece. Las normas mostradas en la interfaz son referencias de diseño:

- EN 15620: tolerancias, deformaciones y holguras.
- EN 15629: especificación de equipos de almacenaje.
- EN 15635: uso y mantenimiento de equipos de almacenaje.

La versión actual no incluye sincronización de proyectos entre dispositivos, autenticación, colaboración multiusuario, conexión con un ERP/WMS ni cálculo estructural firmado. Los componentes se guardan solo en el almacenamiento local del navegador y pueden perderse al borrar sus datos. Los datos de ejemplo y las configuraciones del panel son editables, pero deben revisarse antes de utilizarse en una instalación real.

Las proyecciones de Alzado y Perfil son representaciones esquemáticas de racks para consulta visual. No modelan todas las piezas, holguras, uniones ni condiciones de implantación y no deben utilizarse como planos de fabricación, montaje o validación estructural.

## Desarrollo y contribución

1. Crea una rama de trabajo:

   ```bash
   git checkout -b feat/nombre-del-cambio
   ```

2. Instala dependencias y ejecuta el servidor de desarrollo.
3. Realiza el cambio manteniendo la interfaz en español y las unidades métricas.
4. Ejecuta las comprobaciones indicadas en **Validación del proyecto**.
5. Revisa la exportación PDF/DXF si el cambio afecta al lienzo, la BOM o las capas.
6. Crea un commit descriptivo y abre una solicitud de cambios.

Repositorio oficial:

<https://github.com/dgr198213-ui/rackdraft>

## Licencia

El proyecto es privado actualmente. La licencia y las condiciones de redistribución deben definirse antes de publicar el repositorio o reutilizar el código fuera del entorno autorizado.
