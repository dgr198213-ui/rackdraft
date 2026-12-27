export interface FamilyLoadReference {
  title: string;
  source: string;
  value: string;
  applicability: string;
  limitation: string;
}

/** Referencias documentales interpretadas de NORMATIVA.zip; ninguna está validada por ingeniería. */
export const familyLoadReferences: Record<string, FamilyLoadReference[]> = {
  convencional: [
    { title: 'Capacidad por par de vigas', source: 'Manual Técnico General 6 · Sección E · I-E3 a I-E8', value: 'Ejemplo literal: Sp80 L, viga U60 de 2.000 mm = 1.015 kg por par de vigas.', applicability: 'Requiere modelo exacto de pilar y perfil/longitud de viga; carga supuesta uniformemente distribuida. El manual distingue además tabla de bastidor y tabla de estabilidad.', limitation: 'No equivale a kg/palet, bandeja, nivel, tramo, pilar o chasis. Ejemplo de referencia, no aplicable al escenario por defecto.' },
    { title: 'Criterios documentales', source: 'Manual Técnico General 6 · I-E1', value: 'Flecha de viga L/200; desplome de bastidor H/500; palet suficientemente rígido.', applicability: 'Son hipótesis del manual para sus tablas, no capacidades por sí mismas.', limitation: 'No sustituyen comprobación de cargas, perfil, uniones, estabilidad o configuración.' },
  ],
  compacta: [
    { title: 'Drive-In SP80/SP115 y Carga Pesada DI125/DI150', source: 'Manuales Técnicos Compacta SP80-115 (abril 2005) y Carga Pesada (abril 2002) · II-E', value: 'Las tablas distinguen carga por par de vigas (kg/mm) y carga por nivel/pilar (kg); las tablas numéricas de pilares no se conservaron de forma suficiente en la extracción.', applicability: 'Túnel, pilar, vano, niveles, alturas, arriostramiento y variante deben coincidir exactamente. Los manuales SP80/SP115 y DI125/DI150 no se combinan.', limitation: 'kg/mm, kg/nivel/pilar y kg de bastidor no son intercambiables; no derivar carga total de rack, módulo o tramo.' },
  ],
  pushback: [
    { title: 'Push-back de carros estándar', source: 'Manual Técnico III Dinámicas · enero 2005 · III-E2', value: 'Hasta 1.200 kg por paleta para la versión estándar.', applicability: 'Solo referencia por paleta de la variante de carros; el manual describe configuraciones de 2–4 paletas en profundidad y hasta 4 niveles contando el suelo.', limitation: 'No es kg/nivel, módulo, vigas, bastidor ni chasis. La variante de rodillos y las configuraciones dobles requieren análisis distinto.' },
  ],
  dinamica: [
    { title: 'Rodamientos de Flowtrack/Push-back', source: 'Manual Técnico III Dinámicas · enero 2005 · III-B9 / III-D11', value: 'Rodamientos de 80 o 120 kg según componente.', applicability: 'Capacidad máxima declarada del rodamiento individual.', limitation: 'No es capacidad de paleta, rodillo, nivel, tramo, par de vigas, pilar o chasis. El manual exige dimensionamiento según carga y configuración.' },
    { title: 'Criterio de flecha de largueras', source: 'Manual Técnico III Dinámicas · III-B22 / III-D4', value: 'El manual menciona flecha máxima L/250 para sistemas dobles.', applicability: 'Criterio de diseño indicado para la configuración descrita.', limitation: 'No constituye una carga admisible ni una recomendación de capacidad.' },
  ],
  shuttle: [
    { title: 'Documentación específica de Pallet Shuttle', source: 'NORMATIVA.zip · búsqueda en manual E.G.R. y catálogos Mecalux/Esnova', value: 'No se identificó una tabla de capacidad compatible con Pallet Shuttle.', applicability: 'Los documentos revisados cubren plataformas, racks convencionales y largueros; no acreditan capacidad del carro, carril/canal ni del sistema shuttle.', limitation: 'No trasladar cargas convencionales o de plataformas a esta familia. Máximo por nivel pendiente de documento específico.' },
  ],
  autoportante: [
    { title: 'Diseño estructural AS/RS', source: 'UNE-EN 15512:2021+A1:2024 · alcance y acciones; catálogos Mecalux/Esnova', value: 'No se identificó una capacidad numérica aplicable a un modelo autoportante concreto.', applicability: 'La norma aporta principios y acciones para el diseño, no una tabla de capacidad comercial de instalación.', limitation: 'Acciones, cargas de equipo y referencias de rack convencional no equivalen a capacidad de almacenamiento autoportante.' },
  ],
  cantilever: [
    { title: 'Ménsula atornillada Cantilever Ligero', source: 'Anexo 14ACCLES00 · “Cantilever Ligero” · pág. 5/6', value: 'Carga máxima indicada por ménsula: longitud 400/500/600/700/800/900/1.000 mm → 180/150/120/100/90/80/70 kg.', applicability: 'Solo para ménsula atornillada de Cantilever Ligero y longitud de la tabla; cita recomendación FEM 10.2.09.', limitation: 'No sumar ni multiplicar para inferir carga por nivel, tramo, pilar o chasis. No asignable al Cantilever estándar/pesado sin compatibilidad.' },
  ],
  media: [
    { title: 'SP-1 · cargas citadas para bandejas (alcance pendiente)', source: 'Manual Técnico SP1-SP2 · tabla “CARGAS PARA BANDEJAS SP-1”', value: 'Longitud 750/900/1.050/1.266 mm → 400/300/250/180 kg citados; fondos 300, 450 y 600 mm. El manual cita además 3.200 kg máximo por módulo.', applicability: 'Referencia documental candidata para modelo y dimensiones exactos; el original, fabricante, edición, reparto y alcance de cada valor no están confirmados.', limitation: 'No etiquetar como kg/nivel ni kg/bandeja, ni tratar los 3.200 kg/módulo como capacidad admisible o compatible con el escenario.' },
    { title: 'SP-2 · tabla titulada por nivel (pendiente de verificar)', source: 'Manual Técnico SP1-SP2 · tabla “CARGAS POR NIVEL SP-2”', value: 'Longitud 1.500/1.800/2.100 mm → 700/550/400 kg citados; fondos 450, 600, 750 y 900 mm. El manual cita además 5.500 kg máximo por módulo.', applicability: 'El título sugiere kg/nivel, pero el fabricante, edición, original, configuración y aplicación no están acreditados.', limitation: 'Referencia documental no validada: no equivale a capacidad admisible ni puede transferirse a otro modelo o sistema.' },
    { title: 'SP-55', source: 'Manual Técnico SP-55 · tablas 1–6 · índice pp. 4–6', value: 'Tablas de bastidor en kg con geometría/H; vigas SPEEDY-II en kg por par, L/200, coeficiente 1,5.', applicability: 'Requiere número de módulos/niveles, H, perfil, luz y variante exactos.', limitation: 'Algunas tablas no conservan una asociación numérica fiable en la extracción; no reconstruir valores ambiguos ni intercambiar categorías.' },
  ],
  ligera: [
    { title: 'SP-1/SP-2 · referencias documentales candidatas', source: 'Manual Técnico SP1-SP2 · tablas citadas para bandejas SP-1 y nivel SP-2', value: 'SP-1: 400/300/250/180 kg citados; el alcance por bandeja o nivel queda pendiente. SP-2: 700/550/400 kg citados bajo un título que indica carga por nivel.', applicability: 'Referencias pendientes de confirmar contra el original, fabricante, edición, modelo y configuración exacta.', limitation: 'No son capacidades admisibles ni datos aprobados para dimensionar u ofertar como capacidad del sistema.' },
    { title: 'IMPEX: soportes de bandeja', source: 'Manual Técnico IM-55 MOVIL · apartados técnicos y tablas de cargas', value: 'El soporte individual de bandeja tiene máximo citado de 75 kg; otras tablas describen 70/200 kg por bandeja y 140/400 kg por nivel según configuración.', applicability: 'Las cifras dependen de bandeja, luz y arriostramiento; el manual no permite trasladarlas genéricamente a un diseño móvil concreto.', limitation: 'No multiplicar capacidad del soporte por número de soportes ni conciliar cifras distintas sin confirmar la configuración.' },
  ],
  movil: [
    { title: 'Declaración general de bandeja', source: 'Manual Técnico IM-55 MOVIL · revisión septiembre 2004 · pág. 3', value: '180 kg por bandeja (declaración general); la configuración asociada no queda especificada en el texto.', applicability: 'Se conserva como referencia textual, no asignada a configuración del escenario.', limitation: 'No convertir a kg/nivel, tramo, pilar o carga total de chasis.' },
    { title: 'Otras tablas IMPEX de bandejas/niveles', source: 'Manual Técnico IM-55 MOVIL · pp. 15 y 17', value: '70 kg/bandeja para carga pequeña; 120/150 kg/bandeja para normal en datos técnicos; tablas de arriostramiento citan 70/200 kg/bandeja y 140/400 kg/nivel para vigas de 1.219 mm.', applicability: 'Condicionado a tipo de carga, altura, dimensión, longitud y arriostramiento; no se vincula inequívocamente al ejemplo de dos módulos.', limitation: 'No se promedian ni concilian con 180 kg/bandeja; no asignar a móvil hasta confirmar compatibilidad de modelo y condiciones.' },
    { title: 'Chasis y accionamiento', source: 'Manual Técnico IM-55 MOVIL · pág. 3', value: 'Tirador: hasta 3 m y 3.000 kg de carga; volante: hasta 5,7 m y 6.000 kg.', applicability: 'Datos citados para el chasis/accionamiento respectivo.', limitation: 'No son kg por bandeja o nivel; no sumarlos ni confundirlos con carga admisible de mercancía.' },
  ],
};

export function familyLoadReferencesFor(systemId: string): FamilyLoadReference[] {
  return familyLoadReferences[systemId] ?? [];
}
