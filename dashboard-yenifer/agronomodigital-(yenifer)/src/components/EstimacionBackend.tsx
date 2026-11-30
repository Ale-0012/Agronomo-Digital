"use client";

import { useEffect, useState } from "react";
import { ApiError } from "../services/httpClient";
import {
  createSupplyEstimation as createEstimation,
  getPriceSources,
  getCropRequirements as getProductRequirements,
  type CropRequirement,
  type PriceSource,
  type SupplyEstimation as EstimationResult,
} from "../services/insumosService";
import type { CatalogProduct } from "../proyeccion/productAdapter";

function mensajeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "La sesión no está activa. Inicie sesión nuevamente.";
    if (error.status === 404) return "El producto o la fuente seleccionados ya no están disponibles.";
    if (error.status === 409) return "Todavía no hay dosis o precios vigentes suficientes para esta estimación.";
    if (error.status === 400) return "Revise la superficie, unidad y fuente seleccionadas.";
  }
  return "No se pudo completar la consulta. Inténtelo nuevamente más tarde.";
}

export default function EstimacionBackend({ product, surface }: { product: CatalogProduct; surface: string }) {
  const backendProductId = product.backend?.id_producto;
  const [sources, setSources] = useState<PriceSource[]>([]);
  const [requirements, setRequirements] = useState<CropRequirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState<EstimationResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    setSources([]);
    setRequirements([]);
    setSourceId("");
    setResult(null);
    setSubmitError("");

    const sourceRequest = getPriceSources(controller.signal);
    const requirementsRequest = backendProductId
      ? getProductRequirements(backendProductId, controller.signal)
      : Promise.resolve([] as CropRequirement[]);

    Promise.all([sourceRequest, requirementsRequest])
      .then(([availableSources, productRequirements]) => {
        setSources(availableSources);
        setRequirements(productRequirements);
        setSourceId(availableSources.length ? String(availableSources[0].id_fuente) : "");
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(mensajeError(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [backendProductId]);

  const surfaceNumber = Number(surface);
  const canSubmit = Boolean(
    backendProductId &&
    sources.length > 0 &&
    requirements.length > 0 &&
    sourceId &&
    Number.isFinite(surfaceNumber) &&
    surfaceNumber > 0 &&
    !loading &&
    !submitting
  );

  async function calculate() {
    if (!canSubmit || !backendProductId) return;
    setSubmitting(true);
    setSubmitError("");
    setResult(null);
    try {
      console.info("[AgrónomoDigital] Calculando estimación de insumos.", {
        productoId: backendProductId,
        superficie: surfaceNumber,
        unidadSuperficie: "manzana",
        fuenteId: Number(sourceId),
      });
      const estimation = await createEstimation({
        id_producto: backendProductId,
        superficie: surfaceNumber,
        unidad_superficie: "manzana",
        id_fuente: Number(sourceId),
      });
      console.info("[AgrónomoDigital] Respuesta de estimación de insumos recibida.", {
        totalEstimado: estimation.total_estimado,
        cantidadInsumos: estimation.detalle.length,
      });
      setResult(estimation);
    } catch (error) {
      console.error("[AgrónomoDigital] Error al calcular la estimación de insumos.", error);
      setSubmitError(mensajeError(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="bg-white rounded-2xl shadow-sm p-6 sm:p-8" aria-labelledby="estimation-title">
      <h3 id="estimation-title" className="text-xl font-bold text-gray-800">Estimación de insumos</h3>
      <p className="text-sm text-gray-500 mt-1">
        Consulta separada de los costos locales. Este resultado cubre solo insumos y no se suma a la proyección local.
      </p>
      {loading && <p className="text-sm text-gray-600 mt-4">Consultando fuentes y requerimientos disponibles…</p>}
      {loadError && <p className="text-sm text-red-700 bg-red-50 rounded-lg p-3 mt-4" role="alert">{loadError}</p>}
      {!loading && !loadError && sources.length === 0 && (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3 mt-4">
          La estimación aún no está disponible: no hay fuentes de precio registradas.
        </p>
      )}
      {!loading && !loadError && sources.length > 0 && requirements.length === 0 && (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3 mt-4">
          La estimación aún no está disponible: no hay requerimientos de insumos para este producto.
        </p>
      )}

      <button type="button" onClick={calculate} disabled={!canSubmit} className="mt-4 px-4 py-2 rounded-lg bg-green-700 text-white text-sm font-semibold disabled:bg-gray-300 disabled:cursor-not-allowed">
        {submitting ? "Calculando…" : "Calcular estimación de insumos"}
      </button>
      {submitError && <p className="text-sm text-red-700 mt-3" role="alert">{submitError}</p>}

      {result && (
        <div className="mt-5 border border-green-200 rounded-xl p-4" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-gray-800">Resultado de la estimación</h4>
          </div>
          <p className="text-sm text-gray-600 mt-2">Alcance: solo insumos · Superficie: {result.superficie} {result.unidad_superficie}</p>
          <div className="mt-3 bg-green-700 text-white rounded-lg p-3 flex justify-between gap-3">
            <span className="font-semibold">Total estimado de insumos</span>
            <span className="font-bold">{result.total_estimado.toLocaleString("en-US", { style: "currency", currency: result.moneda || "USD" })}</span>
          </div>
          {result.advertencia && !/ejemplo|prueba|muestra/i.test(result.advertencia) && (
            <p className="text-xs text-amber-800 bg-amber-50 p-3 rounded-lg mt-3">{result.advertencia}</p>
          )}
          <div className="overflow-x-auto mt-3">
            <table className="w-full text-sm">
              <thead><tr className="bg-gray-50 text-left"><th className="p-2">Insumo</th><th className="p-2">Cantidad</th><th className="p-2 text-right">Precio unitario</th><th className="p-2 text-right">Subtotal</th></tr></thead>
              <tbody>{result.detalle.map((item) => <tr key={item.id_insumo} className="border-t"><td className="p-2">{item.insumo}</td><td className="p-2">{item.cantidad} {item.unidad_base}</td><td className="p-2 text-right">{item.precio_unitario.toLocaleString("en-US", { style: "currency", currency: result.moneda || "USD" })}</td><td className="p-2 text-right">{item.subtotal.toLocaleString("en-US", { style: "currency", currency: result.moneda || "USD" })}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
