export { DairyProjection as default, DairyProjection } from "./DairyProjection";
export { DATOS_LACTEOS, FUENTES_LACTEOS, REFERENCIAS_ECONOMICAS_LACTEOS, RENDIMIENTO_REFERENCIA_QUESILLO } from "./data";
export { calcularProyeccionLactea, costoLecheCompradaPorLitro, costoLechePropiaPorLitro, datoParticipaEnCosto, estimarProduccionLeche, estimarProduccionQuesillo, estimarRendimientoQueso, redondearDinero } from "./calculations";
export type {
  CargoCosto,
  ConceptoCosto,
  CategoriaReferenciaEconomica,
  DatosLacteos,
  EstadoDato,
  EntradasProyeccion,
  EntradasProduccionLeche,
  EstimacionProduccionLeche,
  EstimacionQuesillo,
  EstimacionRendimientoQueso,
  FuenteDato,
  OrigenLeche,
  ProductoLacteo,
  ReferenciaEconomica,
  ResultadoProyeccion,
  RendimientoReferencia,
  SeccionCosto,
  SeccionResultado,
  UnidadCompraLeche,
  ValorConFuente,
} from "./types";
export type { DairyProjectionProps } from "./DairyProjection";
