export interface EngineeringParameters {
  L: number;
  H: number | null;
  P: number;
  N: number;
  M: number;
  Q: number | null;
  unit: string;
  equip: string;
  layout: 'simple' | 'doble';
}

export interface EngineeringSourceNote {
  title: string;
  pages: string;
  text: string;
}

export interface EngineeringSystem {
  id: string;
  code: string;
  category: 'paletizacion' | 'automatizado' | 'picking' | 'archivo';
  name: string;
  flow: string;
  meta: string;
  summary: string;
  defaults: EngineeringParameters;
  presets: [string, EngineeringParameters][];
  density: number | null;
  selectivity: number | null;
  minX: number;
  minY: number;
  sourceDocument?: string;
  sourceNotes?: EngineeringSourceNote[];
}

/** Families shown for preliminary scenario selection. These templates do not certify dimensions, loads or capacities. */
export const engineeringCatalog: EngineeringSystem[] = [
  { id:'convencional', code:'ALM-01', category:'paletizacion', name:'Paletización convencional', flow:'FIFO / Selectivo', meta:'Palets · acceso directo', summary:'Bastidores y largueros para acceso individual a cada paleta.', defaults:{L:2700,H:7500,P:1100,N:4,M:4,Q:null,unit:'europalet',equip:'retractil',layout:'doble'}, presets:[['Nave logística 7,5 m',{L:2700,H:7500,P:1100,N:4,M:4,Q:null,unit:'europalet',equip:'retractil',layout:'doble'}],['Pasillo estrecho VNA 11 m',{L:2700,H:11000,P:1100,N:6,M:5,Q:null,unit:'europalet',equip:'trilateral',layout:'doble'}]], density:48, selectivity:100, minX:75, minY:100},
  { id:'compacta', code:'ALM-02', category:'paletizacion', name:'Compacta Drive-In', flow:'LIFO / FIFO', meta:'Palets masivos', summary:'Bloque compacto sin pasillos internos, con calles de carga profundas.', defaults:{L:1350,H:7200,P:4800,N:4,M:4,Q:null,unit:'europalet',equip:'contrapesada',layout:'simple'}, presets:[['Cámara frigorífica 4 fondo',{L:1350,H:7200,P:4800,N:4,M:4,Q:null,unit:'europalet',equip:'contrapesada',layout:'simple'}],['Bloque masivo 6 fondo',{L:1350,H:8800,P:7200,N:5,M:5,Q:null,unit:'industrial',equip:'retractil',layout:'simple'}]], density:82, selectivity:24, minX:75, minY:100},
  { id:'pushback', code:'ALM-03', category:'paletizacion', name:'Push-Back', flow:'LIFO dinámico', meta:'Palets en carros', summary:'Canales inclinados con carros telescópicos para alta densidad frontal.', defaults:{L:1350,H:7000,P:4800,N:4,M:4,Q:null,unit:'europalet',equip:'retractil',layout:'doble'}, presets:[['4 palets fondo',{L:1350,H:7000,P:4800,N:4,M:4,Q:null,unit:'europalet',equip:'retractil',layout:'doble'}],['5 palets fondo pesado',{L:1400,H:8400,P:6000,N:4,M:4,Q:null,unit:'industrial',equip:'contrapesada',layout:'simple'}]], density:76, selectivity:42, minX:75, minY:120},
  { id:'dinamica', code:'ALM-04', category:'paletizacion', name:'Dinámica por gravedad', flow:'FIFO estricto', meta:'Palets sobre rodillos', summary:'Camas de rodillos con pendiente y frenos para rotación estricta.', defaults:{L:2700,H:6800,P:6200,N:4,M:3,Q:null,unit:'europalet',equip:'retractil',layout:'simple'}, presets:[['Alimentación 5 fondo',{L:2700,H:6800,P:6200,N:4,M:3,Q:null,unit:'europalet',equip:'retractil',layout:'simple'}],['Pulmón expedición',{L:2700,H:7400,P:9800,N:4,M:4,Q:null,unit:'europalet',equip:'contrapesada',layout:'simple'}]], density:72, selectivity:45, minX:75, minY:125},
  { id:'shuttle', code:'ALM-05', category:'automatizado', name:'Pallet Shuttle', flow:'FIFO / LIFO', meta:'Carro satélite', summary:'Estructura compacta servida por carro motorizado sobre raíles.', defaults:{L:1400,H:9200,P:9600,N:5,M:4,Q:null,unit:'europalet',equip:'retractil',layout:'simple'}, presets:[['Calle 8 palets',{L:1400,H:9200,P:9600,N:5,M:4,Q:null,unit:'europalet',equip:'retractil',layout:'simple'}],['Túnel 12 palets',{L:1400,H:10800,P:14400,N:6,M:4,Q:null,unit:'europalet',equip:'retractil',layout:'simple'}]], density:88, selectivity:30, minX:75, minY:100},
  { id:'autoportante', code:'ALM-06', category:'automatizado', name:'Autoportante AS/RS', flow:'Automático', meta:'Gran altura', summary:'Estantería que soporta cubierta y cerramientos, operada por transelevador.', defaults:{L:2700,H:22000,P:1100,N:11,M:6,Q:null,unit:'europalet',equip:'transelevador',layout:'doble'}, presets:[['Silo 22 m',{L:2700,H:22000,P:1100,N:11,M:6,Q:null,unit:'europalet',equip:'transelevador',layout:'doble'}],['Gran silo 28 m',{L:2700,H:28000,P:1100,N:14,M:8,Q:null,unit:'industrial',equip:'transelevador',layout:'doble'}]], density:74, selectivity:92, minX:100, minY:125},
  { id:'cantilever', code:'ALM-07', category:'automatizado', name:'Cantilever', flow:'Acceso frontal', meta:'Perfiles y cargas largas', summary:'Columnas con brazos en voladizo para tubos, madera y cargas largas.', defaults:{L:1500,H:5200,P:1200,N:4,M:4,Q:null,unit:'carga_larga',equip:'contrapesada',layout:'doble'}, presets:[['Perfiles acero 6 m',{L:1500,H:5200,P:1200,N:4,M:4,Q:null,unit:'carga_larga',equip:'contrapesada',layout:'doble'}],['Tableros madera',{L:1250,H:4400,P:1400,N:4,M:4,Q:null,unit:'carga_larga',equip:'retractil',layout:'simple'}]], density:54, selectivity:95, minX:100, minY:120},
  { id:'media', code:'ALM-08', category:'picking', name:'Media carga', flow:'Picking manual', meta:'Cajas y entreplanta', summary:'Estantería modular para recambios, archivo, ferretería y entreplantas.', defaults:{L:2000,H:3000,P:800,N:4,M:4,Q:null,unit:'caja_euro',equip:'manual',layout:'doble'}, presets:[['Módulo manual 3 m',{L:2000,H:3000,P:800,N:4,M:4,Q:null,unit:'caja_euro',equip:'manual',layout:'doble'}],['Pasillo elevado',{L:2200,H:5400,P:900,N:7,M:4,Q:null,unit:'caja_euro',equip:'manual',layout:'doble'}]], density:58, selectivity:100, minX:50, minY:75},
  { id:'ligera', code:'ALM-09', category:'picking', name:'Carga ligera / Picking', flow:'FIFO intensivo', meta:'Cajas pequeñas', summary:'Anaqueles o roldanas inclinadas para preparación de pedidos.', defaults:{L:1200,H:2200,P:600,N:5,M:5,Q:null,unit:'caja_euro',equip:'manual',layout:'doble'}, presets:[['Anaquel estándar',{L:1200,H:2200,P:600,N:5,M:5,Q:null,unit:'caja_euro',equip:'manual',layout:'doble'}],['Picking dinámico',{L:1500,H:2400,P:1600,N:4,M:4,Q:null,unit:'caja_euro',equip:'manual',layout:'simple'}]], density:62, selectivity:100, minX:40, minY:60},
  {
    id:'movil', code:'ALM-10', category:'archivo', name:'Estantería móvil de archivo', flow:'Acceso por pasillo móvil',
    meta:'IMPEX IM-55 · tirador o volante',
    summary:'Para documentos y objetos que no requieren acceso continuo. Caso del manual: doble, dos módulos de 1.219 × 400 mm, seis niveles; ejemplo, no diseño validado.',
    defaults:{L:1219,H:null,P:400,N:6,M:2,Q:null,unit:'archivo',equip:'manual',layout:'doble'},
    presets:[['Caso IMPEX IM-55 · 2 módulos',{L:1219,H:null,P:400,N:6,M:2,Q:null,unit:'archivo',equip:'manual',layout:'doble'}],
      ], density:null, selectivity:null, minX:100, minY:125,
    sourceDocument:'IMPEX IM-55 MÓVILES · revisión septiembre 2004 · pp. 3, 10, 15, 17 y 19 · NORMATIVA.zip',
    sourceNotes:[
      { title:'Carga por bandeja · cifras no conciliadas', pages:'pp. 3, 15 y 17', text:'El manual da 180 kg/bandeja (p. 3); 70 kg para carga pequeña y 120/150 kg para normal (p. 15); y 70/200 kg según tipo de arriostramiento, altura y dimensiones (p. 17). No vincula de forma inequívoca todas las cifras a la configuración del ejemplo. No copiar a Q ni declarar capacidad admisible.' },
      { title:'Límite por tramo', pages:'p. 17', text:'Indica hasta 2.000 kg por tramo con los arriostramientos descritos y consulta al servicio técnico para cargas mayores. No es intercambiable con kg/bandeja ni aplicable sin determinar geometría y arriostramiento.' },
      { title:'Carga y esfuerzo del chasis móvil', pages:'p. 3', text:'Tirador: chasis hasta 3 m y 3.000 kg de carga; esfuerzo horizontal reportado 5 kg por 1.000 kg de carga. Volante: hasta 5,7 m y 6.000 kg; esfuerzo inicial reportado 1 kg por 1.000 kg. Son datos de accionamiento/chasis, no carga por bandeja; validar fabricante y condiciones.' },
      { title:'Altura estándar y ejemplo geométrico', pages:'pp. 15 y 19', text:'La p. 15 cita una altura estándar de 1.981 mm y bandeja de 915 mm; la p. 19 ilustra dos módulos de 1.219 × 400 mm, seis niveles y raíles de 4.322 mm. El manual no vincula claramente esa altura estándar al ejemplo de p. 19, por lo que la altura queda sin precargar y debe confirmarse para la configuración elegida.' },
    ],
  },
];

export const engineeringSystemNames = Object.fromEntries(engineeringCatalog.map(system => [system.id, system.name])) as Record<string, string>;
