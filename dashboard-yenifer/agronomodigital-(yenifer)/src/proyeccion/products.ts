import { CATALOGO } from "./datosCosto";
import { adaptMasterCatalog, type CatalogProduct, type BackendProduct } from "./productAdapter";
import { getJson } from "../services/httpClient";

export async function getMasterCatalog(signal?: AbortSignal): Promise<CatalogProduct[]> {
  const response = await getJson<BackendProduct[]>("/productos?catalogo=maestro", signal);
  return adaptMasterCatalog(CATALOGO, response);
}
