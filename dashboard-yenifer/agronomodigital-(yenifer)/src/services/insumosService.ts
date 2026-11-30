import { requestJson } from "./httpClient";

export type SupplyCategory = {
  id_categoria_insumo: number;
  nombre: string;
};

export type Supply = {
  id_insumo: number;
  id_categoria_insumo: number;
  categoria: string;
  nombre: string;
  unidad_base: string;
  activo: number;
};

export type PriceSource = {
  id_fuente: number;
  institucion: string;
  titulo: string;
  es_ejemplo: boolean;
  precios: number;
};

export type CropRequirement = {
  id_requerimiento: number;
  id_producto: number;
  id_insumo: number;
  insumo: string;
  unidad_base: string;
  cantidad_por_hectarea: number;
  etapa: string;
  es_ejemplo: boolean;
};

export type SupplyEstimation = {
  id_estimacion: number;
  total_estimado: number;
  moneda: string;
  fuente: string;
  superficie: number;
  unidad_superficie: "hectarea" | "manzana";
  datos_ejemplo: boolean;
  advertencia: string;
  detalle: Array<{
    id_insumo: number;
    insumo: string;
    unidad_base: string;
    cantidad: number;
    precio_unitario: number;
    subtotal: number;
  }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asNumber(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error("La respuesta contiene un número inválido.");
  return parsed;
}

function asBoolean(value: unknown): boolean {
  if (value === true || value === 1) return true;
  if (value === false || value === 0) return false;
  throw new Error("La respuesta contiene un indicador inválido.");
}

export async function getSupplyCategories(signal?: AbortSignal): Promise<SupplyCategory[]> {
  const response = await requestJson<unknown>("/categorias-insumos", { signal });
  if (!Array.isArray(response) || !response.every((item) =>
    isRecord(item) && Number.isInteger(item.id_categoria_insumo) && typeof item.nombre === "string"
  )) {
    throw new Error("La respuesta contiene categorías de insumos inválidas.");
  }
  return response as SupplyCategory[];
}

export async function getSupplies(signal?: AbortSignal): Promise<Supply[]> {
  const response = await requestJson<unknown>("/insumos", { signal });
  if (!Array.isArray(response) || !response.every((item) =>
    isRecord(item) &&
    Number.isInteger(item.id_insumo) &&
    Number.isInteger(item.id_categoria_insumo) &&
    typeof item.categoria === "string" &&
    typeof item.nombre === "string" &&
    typeof item.unidad_base === "string"
  )) {
    throw new Error("La respuesta contiene un catálogo de insumos inválido.");
  }
  return response as Supply[];
}

export async function getPriceSources(signal?: AbortSignal): Promise<PriceSource[]> {
  const response = await requestJson<unknown>("/fuentes-precio", { signal });
  if (!Array.isArray(response)) throw new Error("La respuesta contiene fuentes de precios inválidas.");

  return response.map((item) => {
    if (!isRecord(item)) throw new Error("La respuesta contiene una fuente de precios inválida.");
    return {
      id_fuente: asNumber(item.id_fuente),
      institucion: String(item.institucion),
      titulo: String(item.titulo),
      es_ejemplo: asBoolean(item.es_ejemplo),
      precios: asNumber(item.precios),
    };
  });
}

export async function getCropRequirements(
  productId: number,
  signal?: AbortSignal,
): Promise<CropRequirement[]> {
  const response = await requestJson<unknown>(`/productos/${productId}/requerimientos`, { signal });
  if (!Array.isArray(response)) throw new Error("La respuesta contiene requerimientos inválidos.");

  return response.map((item) => {
    if (!isRecord(item)) throw new Error("La respuesta contiene un requerimiento inválido.");
    return {
      id_requerimiento: asNumber(item.id_requerimiento),
      id_producto: asNumber(item.id_producto),
      id_insumo: asNumber(item.id_insumo),
      insumo: String(item.insumo),
      unidad_base: String(item.unidad_base),
      cantidad_por_hectarea: asNumber(item.cantidad_por_hectarea),
      etapa: String(item.etapa ?? "general"),
      es_ejemplo: asBoolean(item.es_ejemplo),
    };
  });
}

export async function createSupplyEstimation(input: {
  id_producto: number;
  superficie: number;
  unidad_superficie: "hectarea" | "manzana";
  id_fuente: number;
}): Promise<SupplyEstimation> {
  const response = await requestJson<unknown>("/estimaciones", {
    method: "POST",
    authenticated: true,
    body: input,
  });
  if (!isRecord(response) || !Array.isArray(response.detalle)) {
    throw new Error("La respuesta contiene una estimación inválida.");
  }
  return {
    id_estimacion: asNumber(response.id_estimacion),
    total_estimado: asNumber(response.total_estimado),
    moneda: String(response.moneda ?? "USD"),
    fuente: String(response.fuente),
    superficie: asNumber(response.superficie),
    unidad_superficie: response.unidad_superficie === "hectarea" ? "hectarea" : "manzana",
    datos_ejemplo: asBoolean(response.datos_ejemplo),
    advertencia: String(response.advertencia ?? ""),
    detalle: response.detalle.map((item) => {
      if (!isRecord(item)) throw new Error("La respuesta contiene un detalle de estimación inválido.");
      return {
        id_insumo: asNumber(item.id_insumo),
        insumo: String(item.insumo),
        unidad_base: String(item.unidad_base),
        cantidad: asNumber(item.cantidad),
        precio_unitario: asNumber(item.precio_unitario),
        subtotal: asNumber(item.subtotal),
      };
    }),
  };
}
