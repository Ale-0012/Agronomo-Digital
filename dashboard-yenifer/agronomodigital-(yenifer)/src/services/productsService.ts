import type { AgriculturalProduct } from "../data/products";
import { getJson } from "./httpClient";
import { adaptBackendProducts, type BackendProduct } from "../adapters/productAdapter";

export async function fetchMasterProducts(signal?: AbortSignal): Promise<AgriculturalProduct[]> {
  const response = await getJson<BackendProduct[]>("/productos?catalogo=maestro", signal);
  return adaptBackendProducts(response);
}
