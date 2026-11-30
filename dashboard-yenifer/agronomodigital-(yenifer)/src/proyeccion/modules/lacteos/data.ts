import type {
  CargoCosto,
  ConceptoCosto,
  DatosLacteos,
  EstadoDato,
  FuenteDato,
  ReferenciaEconomica,
  ProductoLacteo,
  SeccionCosto,
  ValorConFuente,
} from "./types";

const fuentePendiente: FuenteDato = {
  institucion: "Pendiente",
  documento: "Falta documentación de costo o registro productivo.",
};

export const FUENTES_LACTEOS = {
  magPrecios: {
    institucion: "Ministerio de Agricultura y Ganadería de El Salvador",
    documento: "Retrospectiva mensual de precios de productos lácteos e insumos agropecuarios",
    url: "https://www.mag.gob.sv/retrospectiva-mensual-de-precios-de-productos-agropecuarios/",
    periodo: "Series históricas hasta 2024",
  },
  uesCostos: {
    institucion: "Universidad de El Salvador",
    documento: "Sistema de costos por proceso en Lácteos Hernández (estudio 2015, trabajo de grado 2016)",
    url: "https://repositorio.ues.edu.sv/server/api/core/bitstreams/98f59daa-0f3c-4180-b19f-202c11f52937/content",
    periodo: "2015–2016",
  },
  uesYutathui: {
    institucion: "Universidad de El Salvador",
    documento: "Sistema de gestión de calidad ISO-22000 para Cooperativa Yutathui",
    url: "https://repositorio.ues.edu.sv/items/e051651a-4b90-4665-a0cd-d1a5cc5baf8c/full",
    periodo: "2012",
  },
  uesQuesos: {
    institucion: "Universidad de El Salvador",
    documento: "Estudio de procesos artesanales de quesos frescos y duros",
    url: "https://repositorio.ues.edu.sv/items/2af16580-aaf9-431a-b9f5-db1f3a9b0501/full",
    periodo: "2015",
  },
  conamype: {
    institucion: "CONAMYPE",
    documento: "Directorio de proveedores de productos lácteos",
    url: "https://productos.conamype.gob.sv/producto/ver?id=135",
    periodo: "Ofertas por proveedor; vigencia requiere confirmación",
  },
  conamypeQuesillo: {
    institucion: "CONAMYPE",
    documento: "Ficha de proveedores de quesillo",
    url: "https://productos.conamype.gob.sv/producto/ver?id=137",
    fechaConsulta: "2026-11-28",
  },
  conamypeQuesoDuroViejo: {
    institucion: "CONAMYPE",
    documento: "Ficha de proveedores de queso duro viejo",
    url: "https://productos.conamype.gob.sv/producto/ver?id=139",
    fechaConsulta: "2026-11-28",
  },
  prial: {
    institucion: "Prial S.A. de C.V.",
    documento: "Catálogo de insumos para industria alimentaria y láctea; solicitar cotización",
    url: "https://prial.com.sv/",
  },
  reporteGanadero: {
    institucion: "La Prensa Gráfica",
    documento: "El Niño ya golpea a ganaderos de El Salvador y encarece sus costos",
    url: "https://www.laprensagrafica.com/economia/el-nino-ya-golpea-a-ganaderos-de-el-salvador-y-encarece-sus-costos-20260709-0033.html",
    periodo: "9 de julio de 2026; valores coyunturales",
  },
} satisfies Record<string, FuenteDato>;

/** Rendimiento de referencia solicitado para la estimación; no validado como dato productivo. */
export const RENDIMIENTO_REFERENCIA_QUESILLO = {
  valor: 7.14,
  unidad: "litros de leche por libra de quesillo",
  estado: "pendiente",
  etiqueta: "REFERENCIA PENDIENTE DE VALIDACIÓN",
  fuente: null,
} as const;

/** Inventario de referencias históricas y datos pendientes; no transforma referencias en precios vigentes. */
export const REFERENCIAS_ECONOMICAS_LACTEOS: ReferenciaEconomica[] = [
  { id: "leche-costo-historico-2026", producto: "leche", categoria: "costoProduccion", descripcion: "Costo de producción de leche en invierno normal reportado por prensa; no es precio comercial ni costo verificado para una finca.", valor: 0.42, unidad: "USD/botella", fuente: FUENTES_LACTEOS.reporteGanadero, fecha: "2026-07-09", estado: "historico" },
  { id: "quesillo-costo-historico-2004-2009", producto: "quesillo", categoria: "costoProduccion", descripcion: "Costo industrial histórico heredado; no representa costo actual ni se usa en el cálculo.", valor: 1.43, unidad: "USD/libra", fuente: { institucion: "Fuente consignada en datos heredados", documento: "Costo industrial histórico 2004–2009; documento original pendiente de identificar", periodo: "2004–2009" }, fecha: null, estado: "historico" },
  { id: "queso-costo-historico-2004-2009", producto: "queso", categoria: "costoProduccion", descripcion: "Costo industrial histórico heredado; no representa costo actual ni se usa en el cálculo.", valor: 2.65, unidad: "USD/libra", fuente: { institucion: "Fuente consignada en datos heredados", documento: "Costo industrial histórico 2004–2009; documento original pendiente de identificar", periodo: "2004–2009" }, fecha: null, estado: "historico" },
  { id: "leche-precio-comercial-pendiente", producto: "leche", categoria: "precioMercado", descripcion: "Precio comercial específico de leche cruda pendiente de una referencia verificable.", valor: null, unidad: "USD/litro", fuente: FUENTES_LACTEOS.magPrecios, fecha: null, estado: "pendiente" },
  { id: "quesillo-conamype-copigac", producto: "quesillo", categoria: "precioMercado", descripcion: "Referencia comercial consultada; no es precio actual verificado.", proveedor: "COPIGAC de R.L.", valor: 1.85, unidad: "USD/libra", fuente: FUENTES_LACTEOS.conamypeQuesillo, fecha: null, vigencia: null, estado: "historico" },
  { id: "quesillo-conamype-san-antonio", producto: "quesillo", categoria: "precioMercado", descripcion: "Referencia comercial consultada; no es precio actual verificado.", proveedor: "Lácteos San Antonio (Producción en El Jobo)", valor: 2.00, unidad: "USD/libra", fuente: FUENTES_LACTEOS.conamypeQuesillo, fecha: null, vigencia: null, estado: "historico" },
  { id: "queso-conamype-san-antonio", producto: "queso", categoria: "precioMercado", descripcion: "Referencia comercial consultada; no es precio actual verificado.", proveedor: "Lácteos San Antonio (Producción en El Jobo)", valor: 4.00, unidad: "USD/libra", fuente: FUENTES_LACTEOS.conamypeQuesoDuroViejo, fecha: null, vigencia: null, estado: "historico" },
  { id: "queso-conamype-chicita", producto: "queso", categoria: "precioMercado", descripcion: "Referencia comercial consultada; no es precio actual verificado.", proveedor: "Lácteos Chicita", valor: 4.50, unidad: "USD/libra", fuente: FUENTES_LACTEOS.conamypeQuesoDuroViejo, fecha: null, vigencia: null, estado: "historico" },
  { id: "quesillo-rendimiento-pendiente", producto: "quesillo", categoria: "rendimientoReferencia", descripcion: "Rendimiento indicado para quesillo; requiere validación productiva y no se usa como valor confirmado.", valor: RENDIMIENTO_REFERENCIA_QUESILLO.valor, unidad: RENDIMIENTO_REFERENCIA_QUESILLO.unidad, fuente: null, fecha: null, estado: "pendiente" },
  { id: "leche-costo-propio-pendiente", producto: "leche", categoria: "pendienteVerificacion", descripcion: "Costo de producción propio de leche, respaldado por gastos del período y litros producidos.", valor: null, unidad: "USD/litro", fuente: null, fecha: null, estado: "pendiente" },
  { id: "leche-costo-compra-pendiente", producto: "leche", categoria: "pendienteVerificacion", descripcion: "Costo de compra de leche y costos de recepción/transporte según unidad comercial.", valor: null, unidad: "USD/litro o USD/botella", fuente: null, fecha: null, estado: "pendiente" },
  { id: "queso-rendimiento-pendiente", producto: "queso", categoria: "rendimientoReferencia", descripcion: "Rendimiento del queso duro viejo/malla pendiente de verificación; se calcula por lote con los datos ingresados.", valor: null, unidad: "litros/libra", fuente: null, fecha: null, estado: "pendiente" },
];

const valorPendiente = <T,>(): ValorConFuente<T> => ({ valor: null, estado: "pendiente", fuente: fuentePendiente });

const conceptoPendiente = (id: string, nombre: string, unidad: string, obligatorio = true): ConceptoCosto => ({
  id,
  nombre,
  unidad,
  cantidadBase: valorPendiente<number>(),
  costoUnitario: valorPendiente<number>(),
  obligatorio,
});

const seccion = (id: string, titulo: string, filas: [string, string, string, boolean?][]): SeccionCosto => ({
  id,
  titulo,
  conceptos: filas.map(([key, name, unit, required]) => conceptoPendiente(key, name, unit, required ?? true)),
});

const porcentajePendiente = (nombre: string): CargoCosto => ({
  nombre,
  porcentaje: valorPendiente<number>(),
  base: null,
});

const cargosPendientes = (): CargoCosto[] => [
  porcentajePendiente("Administración"),
  porcentajePendiente("Imprevistos"),
  porcentajePendiente("Intereses"),
];

const alquilerPendiente = () => valorPendiente<number>();

const historico = (valor: number, unidad: string, nota: string, fuente: FuenteDato): ProductoLacteo["referenciaHistorica"] => ({
  valor,
  unidad,
  nota,
  fuente,
});

const productos: Record<"leche" | "quesillo" | "queso", ProductoLacteo> = {
  leche: {
    id: "leche",
    nombre: "Leche cruda",
    unidadVenta: "litro",
    secciones: [],
    rendimientoLeche: null,
    cargos: cargosPendientes(),
    alquiler: alquilerPendiente(),
    alquilerBase: null,
    referenciaHistorica: historico(
      0.42,
      "USD/botella",
      "Costo de producción normal de invierno reportado en 2026; no es costo unitario verificado para esta finca ni precio de mercado. La unidad reportada es botella y no se convierte a litros sin capacidad documentada.",
      { ...FUENTES_LACTEOS.reporteGanadero, periodo: "Referencia normal de invierno citada el 9 de julio de 2026", },
    ),
  },
  quesillo: {
    id: "quesillo",
    nombre: "Quesillo especial pupusero",
    unidadVenta: "libra",
    rendimientoLeche: valorPendiente<number>(),
    cargos: cargosPendientes(),
    alquiler: alquilerPendiente(),
    alquilerBase: null,
    referenciaHistorica: historico(1.43, "USD/libra", "Referencia industrial 2004–2009; no representa el costo actual del quesillo pupusero.", {
      institucion: "Fuente consignada en los datos heredados",
      documento: "Costo industrial histórico 2004–2009; documento original pendiente de identificar",
      periodo: "2004–2009",
    }),
    secciones: [
      seccion("materia-prima", "Materia prima", [
        ["cuajo", "Cuajo", "unidad pendiente"], ["sal", "Sal", "unidad pendiente"],
        ["citrato", "Citrato de sodio", "unidad pendiente", false], ["crema", "Crema incorporada", "unidad pendiente", false],
        ["otros-ingredientes", "Otros ingredientes documentados", "unidad pendiente", false],
      ]),
      seccion("proceso", "Proceso", [
        ["agua", "Agua", "unidad pendiente"], ["energia", "Energía y combustible", "unidad pendiente"],
        ["mano-obra", "Mano de obra", "jornal u hora"], ["limpieza", "Limpieza y desinfección", "unidad pendiente"],
      ]),
      seccion("empaque-operacion", "Empaque y operación", [
        ["empaque", "Bolsas y empaques", "unidad pendiente"], ["transporte", "Transporte", "unidad pendiente", false],
        ["mantenimiento", "Mantenimiento", "servicio o período", false], ["depreciacion", "Depreciación de equipos", "período", false],
      ]),
    ],
  },
  queso: {
    id: "queso",
    nombre: "Queso duro viejo / malla",
    unidadVenta: "libra",
    rendimientoLeche: valorPendiente<number>(),
    cargos: cargosPendientes(),
    alquiler: alquilerPendiente(),
    alquilerBase: null,
    referenciaHistorica: historico(2.65, "USD/libra", "Referencia industrial 2004–2009; no representa el costo actual del queso duro viejo/malla.", {
      institucion: "Fuente consignada en los datos heredados",
      documento: "Costo industrial histórico 2004–2009; documento original pendiente de identificar",
      periodo: "2004–2009",
    }),
    secciones: [
      seccion("materia-prima", "Materia prima", [
        ["cuajo", "Cuajo", "unidad pendiente"], ["sal", "Sal", "unidad pendiente"],
        ["otros-ingredientes", "Otros ingredientes documentados", "unidad pendiente", false],
      ]),
      seccion("proceso", "Proceso", [
        ["cuajado", "Cuajado", "unidad pendiente"], ["molido-salado", "Molido y salado", "unidad pendiente"],
        ["prensado", "Prensado", "unidad pendiente"], ["malla-moldes", "Malla, moldes y materiales", "unidad pendiente"],
        ["mano-obra", "Mano de obra", "jornal u hora"], ["agua", "Agua", "unidad pendiente"], ["energia", "Energía", "unidad pendiente"],
      ]),
      seccion("maduracion-almacenamiento", "Maduración y almacenamiento", [
        ["maduracion", "Maduración (duración por documentar)", "día"], ["refrigeracion", "Refrigeración", "unidad pendiente"],
        ["almacenamiento", "Almacenamiento", "unidad pendiente"], ["merma", "Merma o pérdida de peso (por documentar)", "%"],
        ["empaque", "Empaque", "unidad pendiente"], ["transporte", "Transporte", "unidad pendiente", false],
        ["mantenimiento-depreciacion", "Mantenimiento y depreciación", "período", false],
      ]),
    ],
  },
};

export const DATOS_LACTEOS: DatosLacteos = {
  lechePropia: {
    unidadProduccion: "litro",
    volumenProducidoPeriodo: valorPendiente<number>(),
    unidadPeriodo: "período documentado (p. ej. mes o ciclo)",
    secciones: [
      seccion("alimentacion", "Alimentación", [
        ["pasto-forraje", "Pasto y forraje", "unidad de compra/producción"], ["concentrado", "Concentrado", "kg o saco"],
        ["sales", "Sales minerales", "kg o saco"], ["suplementos", "Suplementos", "unidad documentada", false],
        ["otros-alimentos", "Otros alimentos documentados", "unidad documentada", false],
      ]),
      seccion("mano-obra", "Mano de obra", [
        ["ordeno", "Ordeño", "jornal u hora"], ["cuidado", "Alimentación y cuidado", "jornal u hora"],
        ["limpieza", "Limpieza", "jornal u hora"], ["personal-adicional", "Personal adicional", "jornal u hora", false],
      ]),
      seccion("sanidad", "Sanidad y reproducción", [
        ["medicamentos", "Medicamentos", "unidad documentada"], ["vacunas", "Vacunas", "dosis"],
        ["desparasitantes", "Desparasitantes", "dosis"], ["veterinaria", "Atención veterinaria", "servicio"],
        ["reproduccion", "Inseminación o reproducción", "servicio", false],
      ]),
      seccion("operacion", "Mantenimiento y operación", [
        ["agua", "Agua", "m³ o unidad documentada"], ["electricidad", "Electricidad", "kWh"],
        ["combustible", "Combustible", "litro u otra unidad"], ["mantenimiento", "Mantenimiento de instalaciones y equipos", "servicio/período"],
        ["depreciacion", "Depreciación de equipos", "período"],
      ]),
    ],
  },
  lecheComprada: {
    precioPorLitro: valorPendiente<number>(),
    precioPorBotella: valorPendiente<number>(),
    capacidadBotellaLitros: valorPendiente<number>(),
    costosAdicionalesPorUnidad: [seccion("recepcion", "Transporte y recepción", [
      ["transporte", "Transporte", "por litro o botella", false],
      ["recepcion", "Otros gastos de recepción", "por litro o botella", false],
    ])],
  },
  productos,
};

export function valorDatoVerificado<T>(valor: ValorConFuente<T>): valor is ValorConFuente<T> & { valor: T; fuente: FuenteDato } {
  if (valor.estado !== "verificado" || valor.valor === null || !valor.fuente) return false;
  const fuente = valor.fuente;
  const tieneRastroVerificable = Boolean(
    fuente.url?.startsWith("https://") ||
    (fuente.identificadorDocumento && (fuente.fechaConsulta || fuente.periodo)),
  );
  return Boolean(fuente.institucion.trim() && fuente.documento.trim() && tieneRastroVerificable);
}

export function estadoDato<T>(valor: ValorConFuente<T>): EstadoDato {
  return valor.estado;
}
