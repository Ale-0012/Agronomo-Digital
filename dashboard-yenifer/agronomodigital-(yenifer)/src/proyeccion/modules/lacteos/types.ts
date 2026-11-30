export type EstadoDato = "verificado" | "estimado" | "historico" | "pendiente" | "noAplica";

export type FuenteDato = {
  institucion: string;
  documento: string;
  url?: string;
  periodo?: string;
  fechaConsulta?: string;
  identificadorDocumento?: string;
};

export type ValorConFuente<T> = {
  valor: T | null;
  estado: EstadoDato;
  fuente: FuenteDato | null;
};

/** Cantidades base y costos unitarios corresponden a la unidad/período indicado. */
export type ConceptoCosto = {
  id: string;
  nombre: string;
  unidad: string;
  cantidadBase: ValorConFuente<number>;
  costoUnitario: ValorConFuente<number>;
  obligatorio: boolean;
};

export type SeccionCosto = {
  id: string;
  titulo: string;
  conceptos: ConceptoCosto[];
};

export type CargoCosto = {
  nombre: string;
  porcentaje: ValorConFuente<number>;
  base: "costoDirecto" | "porUnidadProducida" | "porLote" | null;
};

export type ReferenciaHistorica = {
  valor: number;
  unidad: string;
  nota: string;
  fuente: FuenteDato;
};

export type RendimientoReferencia = {
  valor: number;
  unidad: string;
  estado: "pendiente";
  etiqueta: string;
  fuente: FuenteDato | null;
};

export type CategoriaReferenciaEconomica = "costoProduccion" | "precioMercado" | "rendimientoReferencia" | "pendienteVerificacion";

export type ReferenciaEconomica = {
  id?: string;
  producto?: "leche" | "quesillo" | "queso";
  categoria: CategoriaReferenciaEconomica;
  descripcion: string;
  proveedor?: string;
  valor: number | null;
  unidad: string;
  fuente: FuenteDato | null;
  /** Fecha de publicación de la oferta; null cuando la fuente no la indica. */
  fecha: string | null;
  /** Vigencia de la oferta; null cuando no está informada. */
  vigencia?: string | null;
  estado: EstadoDato;
};

export type EstimacionRendimientoQueso = {
  litrosLecheLote: number | null;
  librasObtenidas: number | null;
  litrosPorLibra: number | null;
  estado: "estimado" | "pendiente";
};

export type EntradasProduccionLeche = {
  vacasEnProduccion: number | null;
  litrosPorVacaAlDia: number | null;
};

export type EstimacionProduccionLeche = {
  diaria: number | null;
  semanal: number | null;
  mensual: number | null;
};

export type EstimacionQuesillo = {
  litrosLecheLote: number | null;
  librasEstimadas: number | null;
  rendimiento: RendimientoReferencia;
};

export type ProductoLacteo = {
  id: "leche" | "quesillo" | "queso";
  nombre: string;
  unidadVenta: string;
  secciones: SeccionCosto[];
  rendimientoLeche: ValorConFuente<number> | null;
  cargos: CargoCosto[];
  alquiler: ValorConFuente<number>;
  alquilerBase: "porUnidadProducida" | "porLote" | "porPeriodo" | null;
  referenciaHistorica?: ReferenciaHistorica;
};

export type DatosLechePropia = {
  unidadProduccion: "litro";
  volumenProducidoPeriodo: ValorConFuente<number>;
  unidadPeriodo: string;
  secciones: SeccionCosto[];
};

export type DatosLecheComprada = {
  precioPorLitro: ValorConFuente<number>;
  precioPorBotella: ValorConFuente<number>;
  capacidadBotellaLitros: ValorConFuente<number>;
  costosAdicionalesPorUnidad: SeccionCosto[];
};

export type DatosLacteos = {
  lechePropia: DatosLechePropia;
  lecheComprada: DatosLecheComprada;
  productos: Record<"leche" | "quesillo" | "queso", ProductoLacteo>;
};

export type OrigenLeche = "propia" | "comprada";
export type UnidadCompraLeche = "litro" | "botella";

export type EntradasProyeccion = {
  cantidadProducida: number | null;
  cantidadVendida: number | null;
  precioVenta: number | null;
  origen: OrigenLeche;
  unidadCompra: UnidadCompraLeche;
  cantidadLecheComprada: number | null;
  litrosLecheUtilizados?: number | null;
  cantidadesProceso: Record<string, number | null>;
  cantidadesCostos?: Record<string, number | null>;
  costosUnitarios?: Record<string, number | null>;
  costosNoAplican?: Record<string, boolean>;
  volumenLechePropiaPeriodo?: number | null;
  costoLecheComprada?: number | null;
  capacidadBotellaLitros?: number | null;
  litrosLecheLoteQueso?: number | null;
  librasObtenidasLoteQueso?: number | null;
};

export type FilaResultado = {
  id: string;
  concepto: string;
  cantidad: number | null;
  unidad: string;
  costoUnitario: number | null;
  subtotal: number | null;
  estado: EstadoDato;
  fuente: FuenteDato | null;
  obligatorio: boolean;
};

export type SeccionResultado = {
  id: string;
  titulo: string;
  filas: FilaResultado[];
  subtotalParcial: number | null;
  completa: boolean;
};

export type ResultadoProyeccion = {
  producto: ProductoLacteo;
  litrosLecheRequeridos: number | null;
  litrosLecheAsignados: number | null;
  repartoLecheValido: boolean | null;
  secciones: SeccionResultado[];
  costoDirectoParcial: number | null;
  cargos: { nombre: string; monto: number | null; noAplica: boolean }[];
  alquilerAplicado: number | null;
  costoTotal: number | null;
  costoUnitario: number | null;
  ingresos: number | null;
  utilidad: number | null;
  margenPorcentaje: number | null;
  costoCompleto: boolean;
  razonesIncompleta: string[];
  advertenciaInventario: string | null;
  estadoEconomico: "verificado" | "estimado" | "pendiente";
  rendimientoQuesoLote: EstimacionRendimientoQueso | null;
};
