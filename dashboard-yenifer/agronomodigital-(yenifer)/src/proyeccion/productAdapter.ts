import type { Producto } from "./datosCosto";

export type BackendProduct = {
  id_producto: number;
  producto_id: string;
  id_dashboard: number;
  unidades_comerciales: string[];
};

export type CatalogProduct = Producto & {
  backend?: {
    id_producto: number;
    producto_id: string;
    id_dashboard: number;
    unidades_comerciales: string[];
  };
};

type StableIdentity = {
  productoId: string;
  idDashboard: number;
};

// Explicit mapping from existing local IDs to the backend's stable product keys.
// These IDs are intentionally not inferred from names, order, or numeric DB IDs.
const LOCAL_IDENTITIES: Record<string, StableIdentity> = {
  "maiz-blanco": { productoId: "prod-maiz-blanco", idDashboard: 1 },
  "maiz-amarillo": { productoId: "prod-maiz-amarillo", idDashboard: 2 },
  frijol: { productoId: "prod-frijol-rojo-seda", idDashboard: 3 },
  arroz: { productoId: "prod-arroz-blanco-grano-de-oro", idDashboard: 4 },
  tomate: { productoId: "prod-tomate-cocina", idDashboard: 5 },
  chile: { productoId: "prod-chile-verde-dulce", idDashboard: 6 },
  loroco: { productoId: "prod-loroco", idDashboard: 7 },
  platano: { productoId: "prod-platano-maduro-verde", idDashboard: 8 },
  naranja: { productoId: "prod-naranja", idDashboard: 9 },
  cafe: { productoId: "prod-cafe-oro", idDashboard: 10 },
  cana: { productoId: "prod-cana-azucar", idDashboard: 11 },
  maicillo: { productoId: "prod-maicillo-sorgo", idDashboard: 12 },
  quesillo: { productoId: "prod-quesillo-especial-pupusero", idDashboard: 13 },
  queso: { productoId: "prod-queso-duro-viejo-malla", idDashboard: 14 },
  leche: { productoId: "prod-leche-cruda", idDashboard: 15 },
};

function isBackendProduct(value: unknown): value is BackendProduct {
  if (!value || typeof value !== "object") return false;
  const product = value as Partial<BackendProduct>;
  return (
    Number.isInteger(product.id_producto) &&
    typeof product.producto_id === "string" &&
    product.producto_id.length > 0 &&
    Number.isInteger(product.id_dashboard) &&
    Array.isArray(product.unidades_comerciales) &&
    product.unidades_comerciales.every((unit) => typeof unit === "string")
  );
}

export function adaptMasterCatalog(
  localCatalog: Producto[],
  response: unknown,
): CatalogProduct[] {
  if (!Array.isArray(response) || response.length !== 15 || !response.every(isBackendProduct)) {
    throw new Error("El catálogo no contiene los 15 productos esperados.");
  }

  const byStableId = new Map<string, BackendProduct>();
  const dashboardIds = new Set<number>();
  for (const product of response) {
    if (byStableId.has(product.producto_id) || dashboardIds.has(product.id_dashboard)) {
      throw new Error("El catálogo contiene identificadores duplicados.");
    }
    byStableId.set(product.producto_id, product);
    dashboardIds.add(product.id_dashboard);
  }

  if (dashboardIds.size !== 15 || Array.from({ length: 15 }, (_, index) => index + 1).some((id) => !dashboardIds.has(id))) {
    throw new Error("El catálogo no contiene todos los IDs Dashboard del 1 al 15.");
  }

  return localCatalog.map((localProduct) => {
    const identity = LOCAL_IDENTITIES[localProduct.id];
    if (!identity) {
      throw new Error(`El producto local ${localProduct.id} no tiene una clave estable configurada.`);
    }

    const backendProduct = byStableId.get(identity.productoId);
    if (!backendProduct || backendProduct.id_dashboard !== identity.idDashboard) {
      throw new Error(`No se encontró una correspondencia válida para ${localProduct.id}.`);
    }

    return {
      ...localProduct,
      backend: {
        id_producto: backendProduct.id_producto,
        producto_id: backendProduct.producto_id,
        id_dashboard: backendProduct.id_dashboard,
        unidades_comerciales: [...backendProduct.unidades_comerciales],
      },
    };
  });
}
