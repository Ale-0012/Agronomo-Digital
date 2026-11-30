import {
  products as localProducts,
  type AgriculturalProduct,
  type ProductCategory,
} from "../data/products";

export type BackendProduct = {
  id_producto: number;
  nombre: string;
  unidad: string;
  tipo_producto: string;
  activo: number;
  producto_id: string | null;
  id_dashboard: number | null;
  nombre_dashboard: string | null;
  categoria_dashboard: string | null;
  unidades_comerciales: string[];
};

const categories = new Set<string>([
  "Granos Básicos",
  "Hortalizas y Frutas",
  "Cultivos Tradicionales y Agroexportación",
  "Sector Lácteo y Ganadería",
]);

function isBackendProduct(value: unknown): value is BackendProduct {
  if (!value || typeof value !== "object") return false;
  const product = value as Partial<BackendProduct>;
  return (
    Number.isInteger(product.id_dashboard) &&
    typeof product.nombre === "string" &&
    typeof product.unidad === "string" &&
    typeof product.tipo_producto === "string" &&
    (typeof product.producto_id === "string" || product.producto_id === null) &&
    typeof product.nombre_dashboard === "string" &&
    typeof product.categoria_dashboard === "string" &&
    Array.isArray(product.unidades_comerciales) &&
    product.unidades_comerciales.every((unit) => typeof unit === "string")
  );
}

export function adaptBackendProducts(response: unknown): AgriculturalProduct[] {
  if (!Array.isArray(response) || response.length !== 15 || !response.every(isBackendProduct)) {
    throw new Error("La respuesta del catálogo tiene un formato inesperado.");
  }

  const seenIds = new Set<number>();
  const adaptedProducts = response.map((backendProduct) => {
    const id = backendProduct.id_dashboard as number;
    if (id < 1 || id > 15 || seenIds.has(id)) {
      throw new Error("El catálogo contiene IDs de Dashboard inválidos o repetidos.");
    }
    seenIds.add(id);

    const localProduct = localProducts.find((product) => product.id === id);
    if (!localProduct || !categories.has(backendProduct.categoria_dashboard as string)) {
      throw new Error(`No se pudo adaptar el producto de catálogo con ID ${id}.`);
    }

    return {
      ...localProduct,
      id,
      backendInternalId: backendProduct.id_producto,
      backendProductId: backendProduct.producto_id,
      backendUnit: backendProduct.unidad,
      backendCommercialUnits: [...backendProduct.unidades_comerciales],
      backendProductType: backendProduct.tipo_producto,
      name: backendProduct.nombre_dashboard as string,
      category: backendProduct.categoria_dashboard as ProductCategory,
    };
  });

  if (seenIds.size !== 15) {
    throw new Error("El catálogo maestro no contiene los 15 IDs esperados.");
  }

  return adaptedProducts;
}
