// Fuente: MAG, "Costos de producción de cultivos agrícolas 2019-2020".

// Los costos originales del MAG son por manzana (7,000 m²), en dólares.

// Las referencias adicionales tienen sus propias unidades y antigüedad.

// [concepto, cantidad, costo unitario, costo parcial]

export type Fila = [string, string, number | null, number];

export type Seccion = { titulo: string; subtotal: number; filas: Fila[] };

export type Costo = {

  nombre: string;

  rendimiento: number;

  secciones: Seccion[];

  admin: number;

  imprev: number;

  interes: number;

  alquiler: number;

  directo?: number;

  total?: number;

  unidadReferencia?: string;

  tipoCosto?: "agricola" | "procesamiento" | "unitario";

  notaFuente?: string;
  precioVenta?: number;
  notaPrecio?: string;
  unidadRendimiento?: string;

};

export const COSTOS: Record<string, Costo> = {

  maiz: {

    nombre: "Maíz tecnificado",

    rendimiento: 70.81,

    admin: 3,

    imprev: 2,

    interes: 4,

    alquiler: 62.86,

    secciones: [

      {

        titulo: "Insumos",

        subtotal: 370.18,

        filas: [

          ["Semilla", "25.91 lb", 2.49, 64.52],

          ["Fertilizante formulado", "4.78 qq", 24.91, 119.07],

          ["Sulfato de amonio", "5.81 qq", 12.88, 74.83],

          ["Urea", "2.50 qq", 24.33, 60.83],

          ["Pesticidas y foliares", "", null, 50.94],

        ],

      },

      {

        titulo: "Labores de cultivo",

        subtotal: 156.74,

        filas: [

          ["Chapoda", "5 jornales", 6.67, 33.35],

          ["Siembra", "5 jornales", 6.69, 33.45],

          ["Fertilización (3 aplic.)", "5 jornales", 6.64, 33.20],

          ["Aplicación de pesticidas (4 aplic.)", "3 jornales", 6.69, 20.07],

          ["Limpias (3 aplic.)", "4 jornales", 7.50, 30.00],

          ["Caporal de cultivo", "1 jornal", 6.67, 6.67],

        ],

      },

      {

        titulo: "Labores mecánicas",

        subtotal: 82.32,

        filas: [

          ["Rastra pesada o liviana", "1 pase", 35.00, 35.00],

          ["Surqueado", "1 pase", 22.82, 22.82],

          ["Cultivo (aporco)", "1 pase", 24.50, 24.50],

        ],

      },

      {

        titulo: "Cosecha y transporte interno",

        subtotal: 196.26,

        filas: [

          ["Dobla", "5 jornales", 7.00, 35.00],

          ["Tapizca", "7 jornales", 6.71, 46.97],

          ["Destuce y desgranado", "70.81 qq", 0.52, 36.82],

          ["Transporte interno", "70.81 qq", null, 70.80],

          ["Caporal de cosecha", "1 jornal", 6.67, 6.67],

        ],

      },

    ],

  },

  frijol: {

    nombre: "Frijol de invierno",

    rendimiento: 17.72,

    admin: 3,

    imprev: 2,

    interes: 4,

    alquiler: 55.83,

    directo: 572.33,

    secciones: [

      {

        titulo: "Insumos",

        subtotal: 189.46,

        filas: [

          ["Semilla", "98.30 lb", 0.67, 65.86],

          ["Fertilizante formulado", "2.45 qq", 32.38, 79.33],

          ["Pesticidas y foliares", "", null, 44.27],

        ],

      },

      {

        titulo: "Labores de cultivo",

        subtotal: 241.77,

        filas: [

          ["Chapoda", "8 jornales", 7.37, 58.96],

          ["Siembra", "7 jornales", 7.43, 52.01],

          ["Fertilización (1 aplic.)", "4 jornales", 7.50, 30.00],

          ["Aplicación de pesticidas", "5 jornales", 7.56, 37.80],

          ["Limpias (1 aplic.)", "9 jornales", 7.00, 63.00],

        ],

      },

      {

        titulo: "Cosecha y transporte interno",

        subtotal: 141.09,

        filas: [

          ["Corte o arrancado", "8 jornales", 7.43, 59.44],

          ["Aporreo y aventado", "8 jornales", 7.43, 59.44],

          ["Secado y ensacado", "2 jornales", 6.50, 13.00],

          ["Transporte interno", "17.72 qq", 0.52, 9.21],

        ],

      },

    ],

  },

  arroz: {

    nombre: "Arroz tecnificado",

    rendimiento: 168.64,

    admin: 3,

    imprev: 2,

    interes: 4,

    alquiler: 230.97,

    secciones: [

      {

        titulo: "Insumos",

        subtotal: 543.23,

        filas: [

          ["Semilla", "1.19 qq", 69.50, 82.71],

          ["Fertilizante formulado", "3.87 qq", 24.58, 95.12],

          ["Sulfato de amonio", "7.56 qq", 13.00, 98.28],

          ["Urea", "2.00 qq", 22.25, 44.50],

          ["Pesticidas y foliares", "", null, 188.77],

          ["Cuota de agua", "", null, 33.85],

        ],

      },

      {

        titulo: "Labores de cultivo",

        subtotal: 361.16,

        filas: [

          ["Chapoda", "6 jornales", 7.67, 46.02],

          ["Transplante", "12 jornales", 8.75, 105.00],

          ["Fertilización (3 aplic.)", "6 jornales", 7.80, 46.80],

          ["Aplicación de pesticidas", "5 jornales", 7.80, 39.00],

          ["Riego al cultivo (7 aplic.)", "10 jornales", 7.75, 77.50],

          ["Pajaritero", "4 jornales", 7.75, 31.00],

          ["Caporal de cultivo", "2 jornales", 7.92, 15.84],

        ],

      },

      {

        titulo: "Preparación de la tierra y labor mecánica",

        subtotal: 124.67,

        filas: [

          ["Rastra pesada o liviana", "2 pases", 35.00, 70.00],

          ["Pulida (rota vator)", "1 pase", 54.67, 54.67],

        ],

      },

      {

        titulo: "Cosecha y transporte interno",

        subtotal: 175.00,

        filas: [

          ["Corte y trillado", "1", 175.00, 175.00],

        ],

      },

      {

        titulo: "Semillero",

        subtotal: 38.75,

        filas: [

          ["Hechura y desinfección", "1 jornal", 7.75, 7.75],

          ["Siembra", "1 jornal", 7.75, 7.75],

          ["Limpias", "1 jornal", 7.75, 7.75],

          ["Riego", "1 jornal", 7.75, 7.75],

          ["Aplicación de pesticidas y foliares", "1 jornal", 7.75, 7.75],

        ],

      },

    ],

  },

  tomate: {

    nombre: "Tomate, campo abierto",

    rendimiento: 576.54,

    admin: 3,

    imprev: 2,

    interes: 10,

    alquiler: 165.25,

    secciones: [

      {

        titulo: "Insumos",

        subtotal: 3944.02,

        filas: [

          ["Semilla (plantas)", "14,900", 0.12, 1788.00],

          ["Fertilizante formulado", "7.68 qq", 31.15, 239.23],

          ["Sulfato de amonio", "16.90 qq", 13.75, 232.38],

          ["Pesticidas y foliares", "", null, 700.26],

          ["Pita", "22.20 rollos", 10.08, 223.78],

          ["Tutores", "3,600", 0.20, 720.00],

          ["Agua", "", null, 40.38],

        ],

      },

      {

        titulo: "Labores de cultivo",

        subtotal: 1297.22,

        filas: [

          ["Chapoda", "10 jornales", 6.93, 69.30],

          ["Transplante", "13 jornales", 6.89, 89.57],

          ["Ahoyado", "19 jornales", 6.88, 130.72],

          ["Tutoreo", "19 jornales", 6.85, 130.15],

          ["Tendido de pita (3 aplic.)", "19 jornales", 6.87, 130.53],

          ["Fertilización (6 aplic.)", "22 jornales", 6.85, 150.70],

          ["Aplicación de pesticidas (9 aplic.)", "27 jornales", 6.82, 184.14],

          ["Limpia al suelo (3 aplic.)", "18 jornales", 6.94, 124.92],

          ["Limpia al cultivo (3 aplic.)", "15 jornales", 7.15, 107.25],

          ["Cultivo (aporco)", "15 jornales", 6.50, 97.50],

          ["Riego al cultivo (36 aplic.)", "12 jornales", 6.87, 82.44],

        ],

      },

      {

        titulo: "Preparación de la tierra",

        subtotal: 51.25,

        filas: [

          ["Rastra pesada o liviana", "1 pase", 31.25, 31.25],

          ["Surqueado (animal)", "1 pase", 20.00, 20.00],

        ],

      },

      {

        titulo: "Cosecha y transporte interno",

        subtotal: 555.28,

        filas: [

          ["Corte y acarreo (hombres)", "71 jornales", 6.31, 448.01],

          ["Corte y acarreo (mujeres)", "17 jornales", 6.31, 107.27],

        ],

      },

    ],

  },

  loroco: {

    nombre: "Loroco, mantenimiento",

    rendimiento: 5500,
    unidadRendimiento: "libras",

    admin: 0,

    imprev: 0,

    interes: 0,

    alquiler: 0,

    directo: 3400,

    total: 3400,

    secciones: [

      {

        titulo: "Mantenimiento anual (año 2 en adelante)",

        subtotal: 3400,

        filas: [

          ["Mantenimiento, cosecha y manejo anual (referencia)", "1 manzana", 3400, 3400],

        ],

      },

    ],

  },

  chile: {

    nombre: "Chile dulce, campo abierto",

    rendimiento: 517.89,

    admin: 3,

    imprev: 2,

    interes: 10,

    alquiler: 225.00,

    secciones: [

      {

        titulo: "Insumos",

        subtotal: 3152.12,

        filas: [

          ["Semilla (plantines)", "17,111", 0.09, 1539.99],

          ["Fertilizante formulado", "8.60 qq", 25.78, 221.71],

          ["Tutores", "3,403", 0.14, 476.42],

          ["Materiales (alambre galvanizado, pita, etc.)", "", null, 189.41],

          ["Pesticidas y foliares", "", null, 674.59],

          ["Agua", "", null, 50.00],

        ],

      },

      {

        titulo: "Labores de cultivo",

        subtotal: 1128.87,

        filas: [

          ["Chapoda", "10 jornales", 8.40, 84.00],

          ["Transplante", "13 jornales", 8.17, 106.21],

          ["Fertilización (4 aplic.)", "19 jornales", 8.17, 155.23],

          ["Aplicación de pesticidas y foliares", "19 jornales", 8.30, 157.70],

          ["Limpias al suelo (2 aplic.)", "14 jornales", 7.80, 109.20],

          ["Limpia al cultivo (4 aplic.)", "26 jornales", 6.00, 156.00],

          ["Cultivo (aporco) (1 aplic.)", "8 jornales", 6.00, 48.00],

          ["Ahoyado", "9 jornales", 8.40, 75.60],

          ["Tutoreo", "13 jornales", 8.17, 106.21],

          ["Tendido de alambre/pita", "16 jornales", 8.17, 130.72],

        ],

      },

      {

        titulo: "Preparación de la tierra",

        subtotal: 315.00,

        filas: [

          ["Picado con azadón", "15 jornales", 9.00, 135.00],

          ["Hechura de camas", "18 jornales", 10.00, 180.00],

        ],

      },

      {

        titulo: "Cosecha y transporte interno",

        subtotal: 704.00,

        filas: [

          ["Corte y acarreo (hombres)", "71 jornales", 8.00, 568.00],

          ["Corte y acarreo (mujeres)", "17 jornales", 8.00, 136.00],

        ],

      },

    ],

  },

  platano: {

    nombre: "Plátano, mantenimiento",

    rendimiento: 418.18,
    unidadRendimiento: "cientos",

    admin: 2,

    imprev: 3,

    interes: 10,

    alquiler: 193.27,

    total: 1746.98,

    secciones: [

      {

        titulo: "Insumos",

        subtotal: 474.10,

        filas: [

          ["Fertilizante formulado", "5.97 qq", 25.27, 150.86],

          ["Sulfato de amonio", "4.95 qq", 12.54, 62.07],

          ["Urea", "3.57 qq", 22.71, 81.07],

          ["Pesticidas y foliares", "", null, 120.26],

          ["Cuota de agua", "", null, 59.83],

        ],

      },

      {

        titulo: "Labores de cultivo",

        subtotal: 459.37,

        filas: [

          ["Fertilización (4 aplic.)", "9 jornales", 6.11, 54.99],

          ["Aplicación de pesticidas (4 aplic.)", "5 jornales", 6.10, 30.50],

          ["Limpia al suelo (2 aplic.)", "12 jornales", 6.22, 74.64],

          ["Raleo o deshije (4 aplic.)", "11 jornales", 6.06, 66.66],

          ["Placeado (4 aplic.)", "9 jornales", 6.00, 54.00],

          ["Limpia al cultivo (4 aplic.)", "11 jornales", 6.12, 67.32],

          ["Riego al cultivo", "10 jornales", 6.00, 60.00],

          ["Mantenimiento de calles y cercas", "5 jornales", 6.25, 31.25],

          ["Caporal de cultivo", "3 jornales", 6.67, 20.01],

        ],

      },

      {

        titulo: "Cosecha",

        subtotal: 417.58,

        filas: [

          ["Corte y acarreo (hombres)", "36 jornales", 6.52, 234.72],

          ["Corte y acarreo (mujeres)", "26 jornales", 6.52, 169.52],

          ["Caporal de corte", "2 jornales", 6.67, 13.34],

        ],

      },

    ],

  },

  naranja: {

    nombre: "Naranja, mantenimiento",

    rendimiento: 150,
    unidadRendimiento: "cientos",

    admin: 2,

    imprev: 3,

    interes: 10,

    alquiler: 198.66,

    total: 1260.63,

    secciones: [

      {

        titulo: "Insumos",

        subtotal: 239.08,

        filas: [

          ["Fertilizante formulado", "3.20 qq", 24.32, 77.82],

          ["Sulfato de amonio", "2.86 qq", 14.68, 41.98],

          ["Urea", "1.52 qq", 25.00, 38.00],

          ["Pesticidas y foliares", "", null, 54.60],

          ["Cuota de agua", "", null, 26.67],

        ],

      },

      {

        titulo: "Labores de cultivo",

        subtotal: 351.92,

        filas: [

          ["Fertilización (2 aplic.)", "5 jornales", 6.63, 33.15],

          ["Aplicación de pesticidas (2 aplic.)", "8 jornales", 6.71, 53.68],

          ["Podas al cultivo (1 aplic.)", "7 jornales", 6.65, 46.55],

          ["Limpia al suelo (2 aplic.)", "8 jornales", 6.61, 52.88],

          ["Placeado (3 aplic.)", "8 jornales", 6.80, 54.40],

          ["Riego al cultivo", "12 jornales", 6.88, 82.56],

          ["Mantenimiento de calles y cercas", "2 jornales", 6.70, 13.40],

          ["Caporal de cultivo", "2 jornales", 7.65, 15.30],

        ],

      },

      {

        titulo: "Cosecha",

        subtotal: 332.45,

        filas: [

          ["Corte y acarreo (hombres)", "29 jornales", 6.51, 188.79],

          ["Corte y acarreo (mujeres)", "20 jornales", 6.51, 130.20],

          ["Caporal de corte", "2 jornales", 6.73, 13.46],

        ],

      },

    ],

  },

  sorgo: {

    nombre: "Sorgo tradicional (maicillo)",

    rendimiento: 25.74,

    admin: 3,

    imprev: 2,

    interes: 4,

    alquiler: 52.90,

    directo: 284.89,

    total: 363.42,

    secciones: [

      {

        titulo: "Insumos",

        subtotal: 121.16,

        filas: [

          ["Semilla", "13.52 lb", 0.38, 5.14],

          ["Fertilizante formulado", "2.26 qq", 24.04, 54.33],

          ["Sulfato de amonio", "2.07 qq", 12.76, 26.41],

          ["Pesticidas y foliares", "", null, 35.28],

        ],

      },

      {

        titulo: "Labores de cultivo",

        subtotal: 135.41,

        filas: [

          ["Chapoda", "4 jornales", 6.50, 26.00],

          ["Siembra", "4 jornales", 6.44, 25.76],

          ["Fertilización (1 aplic.)", "2 jornales", 6.36, 12.72],

          ["Aplicación de pesticidas (2 aplic.)", "3 jornales", 6.35, 19.05],

          ["Limpias (1 aplic.)", "6 jornales", 6.38, 38.28],

          ["Pajaritero", "2 jornales", 6.80, 13.60],

        ],

      },

      {

        titulo: "Cosecha y transporte interno",

        subtotal: 28.31,

        filas: [

          ["Corte", "7 jornales", null, 0],

          ["Aporreo o desgrane", "25.74 qq", 0.75, 19.31],

          ["Transporte interno", "25.74 qq", 0.35, 9.01],

        ],

      },

    ],

  },

  // Referencias históricas o unitarias.

  // No son costos MAG por manzana ni deben confundirse con costos agrícolas actuales.

  cafe: {
    nombre: "Café cereza (referencia de costos 2026)",
    rendimiento: 60,
    admin: 3,
    imprev: 5,
    interes: 0,
    alquiler: 0,
    directo: 1679.80,
    total: 1814.18,
    unidadReferencia: "manzana",
    tipoCosto: "agricola",
    precioVenta: 239.05,
    notaFuente: "Costos de referencia proporcionados por el usuario para El Salvador, periodo 2025-2026. Rendimiento de referencia: 60 qq de café cereza por manzana. Insumos: $539.80; labores: $540.00; recolección: $600.00. Los precios de varios insumos son estimaciones de mercado y deben actualizarse según proveedor y zona.",
    notaPrecio: "Precio de venta de $239.05 por quintal, proporcionado por la compañera del usuario como estimación ISC de julio de 2026. Verificar que corresponda específicamente a café cereza fresco antes de usarlo como precio real de venta.",
    secciones: [
      {
        titulo: "Insumos agrícolas (referencia 2025-2026)",
        subtotal: 539.80,
        filas: [
          ["Análisis de suelo", "1 unidad", 26.00, 26.00],
          ["Urea 46%", "2 sacos de 45 kg", 23.40, 46.80],
          ["Fertilizante de crecimiento", "8 sacos", 30.00, 240.00],
          ["Cloruro de potasio (KCl)", "2 sacos", 30.00, 60.00],
          ["Maxi Grow", "1 litro", 30.00, 30.00],
          ["Zinc Plus", "1 litro", 12.00, 12.00],
          ["Boro Plus", "1 litro", 10.00, 10.00],
          ["Fosfacel 800", "1 kg", 35.00, 35.00],
          ["Cupravit 50 WP", "1 kg", 15.00, 15.00],
          ["Silvacur Combi", "250 ml", 25.00, 25.00],
          ["Insecticida", "1 litro", 20.00, 20.00],
          ["Adherente", "1 litro", 10.00, 10.00],
          ["Sacos", "10 unidades", 1.00, 10.00],
        ],
      },
      {
        titulo: "Labores de cultivo y mantenimiento",
        subtotal: 540.00,
        filas: [
          ["Limpias durante el año", "36 tareas", 10.00, 360.00],
          ["Fertilizaciones granulares", "12 jornales", 10.00, 120.00],
          ["Aplicaciones foliares y controles fitosanitarios", "6 jornales", 10.00, 60.00],
        ],
      },
      {
        titulo: "Cosecha y recolección de café cereza",
        subtotal: 600.00,
        filas: [
          ["Recolección de café cereza", "60 qq", 10.00, 600.00],
        ],
      },
    ],
  },
  cana: {

    nombre: "Caña de Azúcar (referencia histórica)",

    rendimiento: 64,
    unidadRendimiento: "toneladas",

    admin: 0,

    imprev: 0,

    interes: 0,

    alquiler: 0,

    directo: 685.71,

    total: 685.71,

    unidadReferencia: "manzana",

    tipoCosto: "agricola",

    notaFuente: "Estudio UES, zafra 2001-2002. Referencia histórica.",

    secciones: [

      {

        titulo: "Costo de producción (referencia histórica)",

        subtotal: 685.71,

        filas: [

          ["Costo reportado por estudio UES, zafra 2001-2002", "1 manzana", 685.71, 685.71],

        ],

      },

    ],

  },

  quesillo: {

    nombre: "Quesillo (costo local de referencia)",

    rendimiento: 0,

    admin: 0,

    imprev: 0,

    interes: 0,

    alquiler: 0,

    directo: 3.10,

    total: 3.10,

    unidadReferencia: "libra",

    tipoCosto: "procesamiento",

    notaFuente: "Costo unitario local de referencia solicitado: $3.10 por libra. Se escala linealmente con la cantidad del lote y no sustituye un costo documentado del productor.",

    secciones: [

      {

        titulo: "Costo local de referencia por libra",

        subtotal: 1.43,

        filas: [

          ["Costo de materia prima e insumos (referencia)", "1 libra", 3.10, 3.10],

        ],

      },

    ],

  },

  queso: {

    nombre: "Queso Duro Viejo / Malla (referencia industrial histórica)",

    rendimiento: 0,

    admin: 0,

    imprev: 0,

    interes: 0,

    alquiler: 0,

    directo: 2.65,

    total: 2.65,

    unidadReferencia: "libra",

    tipoCosto: "procesamiento",

    notaFuente: "Costo industrial histórico 2004-2009; no necesariamente corresponde al queso duro viejo/malla actual.",

    secciones: [

      {

        titulo: "Costo industrial (referencia histórica)",

        subtotal: 2.65,

        filas: [

          ["Costo industrial reportado (2004-2009)", "1 libra", 2.65, 2.65],

        ],

      },

    ],

  },

  leche: {

    nombre: "Leche Cruda (costo promedio local de referencia por botella)",

    rendimiento: 0,

    admin: 0,

    imprev: 0,

    interes: 0,

    alquiler: 0,

    directo: 0.35,

    total: 0.35,

    unidadReferencia: "botella",

    tipoCosto: "unitario",

    notaFuente: "Costo promedio local de referencia solicitado: $0.35 por botella. Se escala linealmente con la proyección diaria y no sustituye un costo documentado de la finca. No convertir a litros sin documentar capacidad.",

    secciones: [

      {

        titulo: "Costo unitario de referencia",

        subtotal: 0.42,

        filas: [

          ["Costo promedio de referencia", "1 botella", 0.35, 0.35],

        ],

      },

    ],

  },

};

export type Producto = {

  id: string;

  nombre: string;

  categoria: string;

  unidad: string;

  costo?: string;

  pdf?: boolean;

};

export const CATALOGO: Producto[] = [

  { id: "maiz-blanco", nombre: "Maíz Blanco", categoria: "Granos Básicos", unidad: "Quintal (100 lb)", costo: "maiz" },

  { id: "maiz-amarillo", nombre: "Maíz Amarillo", categoria: "Granos Básicos", unidad: "Quintal (100 lb)", costo: "maiz" },

  { id: "frijol", nombre: "Frijol Rojo / Seda", categoria: "Granos Básicos", unidad: "Quintal (100 lb)", costo: "frijol" },

  { id: "arroz", nombre: "Arroz Blanco (Grano de Oro)", categoria: "Granos Básicos", unidad: "Quintal (100 lb)", costo: "arroz" },

  { id: "maicillo", nombre: "Maicillo", categoria: "Granos Básicos", unidad: "Quintal (100 lb)", costo: "sorgo" },

  { id: "tomate", nombre: "Tomate de Cocina", categoria: "Hortalizas y Frutas", unidad: "Caja", costo: "tomate" },

  { id: "chile", nombre: "Chile Verde Dulce", categoria: "Hortalizas y Frutas", unidad: "Caja", costo: "chile" },

  { id: "loroco", nombre: "Loroco", categoria: "Hortalizas y Frutas", unidad: "Libra", costo: "loroco" },

  { id: "platano", nombre: "Plátano Maduro o Verde", categoria: "Hortalizas y Frutas", unidad: "Ciento", costo: "platano" },

  { id: "naranja", nombre: "Naranja", categoria: "Hortalizas y Frutas", unidad: "Ciento", costo: "naranja" },

  { id: "cafe", nombre: "Café Cereza", categoria: "Cultivos Tradicionales y Agroexportación", unidad: "Quintal (100 lb)", costo: "cafe" },

  { id: "cana", nombre: "Caña de Azúcar", categoria: "Cultivos Tradicionales y Agroexportación", unidad: "Tonelada", costo: "cana" },

  { id: "quesillo", nombre: "Quesillo (Especial Pupusero)", categoria: "Sector Lácteo y Ganadería", unidad: "Libra" },

  { id: "queso", nombre: "Queso Duro Viejo / Malla", categoria: "Sector Lácteo y Ganadería", unidad: "Libra" },

  { id: "leche", nombre: "Leche Cruda", categoria: "Sector Lácteo y Ganadería", unidad: "Botella" },

];
