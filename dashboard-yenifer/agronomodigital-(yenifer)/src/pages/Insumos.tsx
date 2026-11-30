import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Beaker, Calculator, Search, Sprout } from "lucide-react";
import type { AgriculturalProduct } from "../data/products";
import { fetchMasterProducts } from "../services/productsService";
import { ApiError } from "../services/httpClient";
import {
  createSupplyEstimation,
  getCropRequirements,
  getPriceSources,
  getSupplies,
  getSupplyCategories,
  type CropRequirement,
  type PriceSource,
  type Supply,
  type SupplyCategory,
  type SupplyEstimation,
} from "../services/insumosService";

function errorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) {
    return "Tu sesión venció. Inicia sesión nuevamente para calcular una estimación.";
  }
  return error instanceof Error ? error.message : "No se pudo completar la consulta.";
}

function currency(value: number, currencyCode = "USD") {
  return value.toLocaleString("en-US", { style: "currency", currency: currencyCode });
}

export default function Insumos() {
  const [products, setProducts] = useState<AgriculturalProduct[]>([]);
  const [categories, setCategories] = useState<SupplyCategory[]>([]);
  const [supplies, setSupplies] = useState<Supply[]>([]);
  const [sources, setSources] = useState<PriceSource[]>([]);
  const [requirementsState, setRequirementsState] = useState<{
    productId: number;
    items: CropRequirement[];
  } | null>(null);
  const [requirementsFailure, setRequirementsFailure] = useState<{
    productId: number;
    message: string;
  } | null>(null);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [surface, setSurface] = useState("1");
  const [surfaceUnit, setSurfaceUnit] = useState<"hectarea" | "manzana">("manzana");
  const [categoryId, setCategoryId] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [estimateError, setEstimateError] = useState("");
  const [estimating, setEstimating] = useState(false);
  const [result, setResult] = useState<SupplyEstimation | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchMasterProducts(controller.signal),
      getSupplyCategories(controller.signal),
      getSupplies(controller.signal),
      getPriceSources(controller.signal),
    ])
      .then(([masterProducts, availableCategories, availableSupplies, availableSources]) => {
        setProducts(masterProducts);
        setCategories(availableCategories);
        setSupplies(availableSupplies);
        setSources(availableSources);
        const firstProduct = masterProducts.find((product) => product.backendInternalId);
        if (firstProduct?.backendInternalId) setSelectedProductId(String(firstProduct.backendInternalId));
        if (availableSources[0]) setSourceId(String(availableSources[0].id_fuente));
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setPageError(errorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedProductId) return;
    const productId = Number(selectedProductId);
    const controller = new AbortController();

    getCropRequirements(productId, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setRequirementsState({ productId, items });
          setRequirementsFailure(null);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setRequirementsFailure({ productId, message: errorMessage(error) });
        }
      });

    return () => controller.abort();
  }, [selectedProductId]);

  const currentProductId = Number(selectedProductId);
  const requirements = requirementsState?.productId === currentProductId
    ? requirementsState.items
    : [];
  const requirementsError = requirementsFailure?.productId === currentProductId
    ? requirementsFailure.message
    : "";
  const requirementsLoading = Boolean(
    selectedProductId &&
    requirementsState?.productId !== currentProductId &&
    requirementsFailure?.productId !== currentProductId,
  );
  const selectedProduct = products.find(
    (product) => product.backendInternalId === Number(selectedProductId),
  );
  const visibleSupplies = useMemo(() => supplies.filter((supply) => {
    const matchesCategory = categoryId === "all" || String(supply.id_categoria_insumo) === categoryId;
    return matchesCategory && supply.nombre.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
  }), [categoryId, search, supplies]);

  async function submitEstimate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProduct?.backendInternalId || !sourceId || requirements.length === 0) return;
    setEstimating(true);
    setEstimateError("");
    setResult(null);

    try {
      setResult(await createSupplyEstimation({
        id_producto: selectedProduct.backendInternalId,
        superficie: Number(surface),
        unidad_superficie: surfaceUnit,
        id_fuente: Number(sourceId),
      }));
    } catch (error) {
      setEstimateError(errorMessage(error));
    } finally {
      setEstimating(false);
    }
  }

  const canEstimate = Boolean(
    selectedProduct?.backendInternalId &&
    requirements.length > 0 &&
    sources.length > 0 &&
    sourceId &&
    Number.isFinite(Number(surface)) &&
    Number(surface) > 0 &&
    !requirementsLoading &&
    !estimating,
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <header>
        <p className="text-sm font-semibold text-[#1B5E20]">Costos agrícolas</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-800 md:text-3xl">Insumos</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
          Consulta el catálogo y estima el costo de los insumos registrados para cada cultivo.
        </p>
      </header>

      {loading && <p className="text-sm text-slate-500" role="status">Conectando con el catálogo de insumos…</p>}
      {pageError && <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{pageError}</p>}

      {!loading && !pageError && (
        <>
          <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm md:p-6">
            <div className="flex items-start gap-3">
              <span className="rounded-xl bg-green-50 p-3 text-[#1B5E20]"><Calculator size={22} /></span>
              <div>
                <h2 className="text-lg font-bold text-slate-800">Estimar costo por cultivo</h2>
                <p className="mt-1 text-sm text-slate-500">
                  El resultado solo incluye insumos; no suma mano de obra, maquinaria ni otros gastos.
                </p>
              </div>
            </div>

            <form className="mt-5 space-y-4" onSubmit={submitEstimate}>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                <label className="text-sm font-semibold text-slate-700">
                  Producto
                  <select
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 font-normal"
                    value={selectedProductId}
                    onChange={(event) => {
                      setSelectedProductId(event.target.value);
                      setEstimateError("");
                      setResult(null);
                    }}
                    required
                  >
                    {products.map((product) => (
                      <option key={product.id} value={product.backendInternalId}>{product.name}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-semibold text-slate-700">
                  Superficie
                  <input
                    className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 font-normal"
                    type="number"
                    min="0.01"
                    step="any"
                    value={surface}
                    onChange={(event) => setSurface(event.target.value)}
                    required
                  />
                </label>
                <label className="text-sm font-semibold text-slate-700">
                  Unidad de superficie
                  <select
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 font-normal"
                    value={surfaceUnit}
                    onChange={(event) => setSurfaceUnit(event.target.value as "hectarea" | "manzana")}
                  >
                    <option value="manzana">Manzana</option>
                    <option value="hectarea">Hectárea</option>
                  </select>
                </label>
              </div>

              {requirementsLoading && <p className="text-sm text-slate-500" role="status">Consultando dosis registradas…</p>}
              {requirementsError && <p className="text-sm text-red-700" role="alert">{requirementsError}</p>}
              {!requirementsLoading && !requirementsError && selectedProduct && requirements.length === 0 && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  Aún no hay dosis de insumos registradas para {selectedProduct.name}; no se puede calcular una estimación confiable.
                </p>
              )}
              {sources.length === 0 && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  No hay fuentes de precios registradas.
                </p>
              )}

              <button
                type="submit"
                disabled={!canEstimate}
                className="rounded-xl bg-[#1B5E20] px-5 py-3 text-sm font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {estimating ? "Calculando…" : "Calcular estimación"}
              </button>
              {estimateError && <p className="text-sm text-red-700" role="alert">{estimateError}</p>}
            </form>

            {result && (
              <section className="mt-5 rounded-xl border border-green-200 p-4" aria-live="polite">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-800">Resultado de la estimación</h3>
                </div>
                <p className="mt-2 text-sm text-slate-500">
                  Superficie: {result.superficie} {result.unidad_superficie}
                </p>
                <div className="mt-4 flex justify-between gap-4 rounded-xl bg-[#1B5E20] p-4 text-white">
                  <span className="font-semibold">Total de insumos</span>
                  <strong>{currency(result.total_estimado, result.moneda)}</strong>
                </div>
                {result.advertencia && <p className="mt-3 text-sm text-amber-800">{result.advertencia}</p>}
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[35rem] text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr><th className="p-3">Insumo</th><th className="p-3">Cantidad</th><th className="p-3 text-right">Precio unitario</th><th className="p-3 text-right">Subtotal</th></tr>
                    </thead>
                    <tbody>
                      {result.detalle.map((item) => (
                        <tr className="border-t border-slate-100" key={item.id_insumo}>
                          <td className="p-3">{item.insumo}</td>
                          <td className="p-3">{item.cantidad} {item.unidad_base}</td>
                          <td className="p-3 text-right">{currency(item.precio_unitario, result.moneda)}</td>
                          <td className="p-3 text-right font-semibold">{currency(item.subtotal, result.moneda)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-xl font-bold text-slate-800">Catálogo de insumos</h2>
                <p className="mt-1 text-sm text-slate-500">{supplies.length} insumos registrados</p>
              </div>
              <label className="relative block w-full sm:max-w-xs">
                <span className="sr-only">Buscar insumos</span>
                <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm"
                  placeholder="Buscar insumo"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setCategoryId("all")}
                className={`rounded-full px-4 py-2 text-sm font-medium ${categoryId === "all" ? "bg-[#1B5E20] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}
              >
                Todas
              </button>
              {categories.map((category) => (
                <button
                  type="button"
                  key={category.id_categoria_insumo}
                  onClick={() => setCategoryId(String(category.id_categoria_insumo))}
                  className={`rounded-full px-4 py-2 text-sm font-medium ${categoryId === String(category.id_categoria_insumo) ? "bg-[#1B5E20] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}
                >
                  {category.nombre}
                </button>
              ))}
            </div>

            {visibleSupplies.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {visibleSupplies.map((supply) => (
                  <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm" key={supply.id_insumo}>
                    <div className="flex items-start justify-between gap-3">
                      <span className="rounded-xl bg-green-50 p-3 text-[#1B5E20]"><Beaker size={20} /></span>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">{supply.categoria}</span>
                    </div>
                    <h3 className="mt-4 font-bold text-slate-800">{supply.nombre}</h3>
                    <p className="mt-1 text-sm text-slate-500">Unidad base: {supply.unidad_base}</p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-slate-100 bg-white p-6 text-sm text-slate-500">
                {supplies.length === 0 ? "El catálogo de insumos aún no tiene datos." : "No hay insumos que coincidan con la búsqueda."}
              </p>
            )}
          </section>
          <p className="flex items-center gap-2 text-xs text-slate-500">
            <Sprout size={14} /> Las dosis y precios se muestran según la fuente seleccionada y pueden ser demostrativos.
          </p>
        </>
      )}
    </div>
  );
}
