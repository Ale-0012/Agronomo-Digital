"use client";

import { Fragment, useMemo, useState } from "react";
import { DATOS_LACTEOS, REFERENCIAS_ECONOMICAS_LACTEOS } from "./data";
import { calcularProyeccionLactea, estimarProduccionQuesillo } from "./calculations";
import type { ConceptoCosto, DatosLacteos, OrigenLeche, SeccionCosto, UnidadCompraLeche } from "./types";

const dinero = (value: number | null) => value === null
  ? "Pendiente"
  : "$" + value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (value: number | null) => value === null ? "Pendiente" : value.toLocaleString("es-SV", { maximumFractionDigits: 3 });
const leerNumero = (value: string): number | null => {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};
const inputClass = "mt-1 w-full border border-gray-300 rounded-lg p-2.5 bg-white text-sm";
const groupClass = "rounded-xl border border-gray-200 bg-white";

type ExtraGasto = { id: string; nombre: string };
type CategoriaGasto = "materia" | "proceso" | "empaque";
type Extras = Record<string, ExtraGasto[]>;

const pendiente = () => ({ valor: null, estado: "pendiente" as const, fuente: null });
const crearConceptoExtra = (gasto: ExtraGasto): ConceptoCosto => ({
  id: gasto.id,
  nombre: gasto.nombre || "Gasto adicional",
  unidad: "importe por lote/período",
  cantidadBase: pendiente(),
  costoUnitario: pendiente(),
  obligatorio: true,
});
const crearSeccionExtra = (id: string, titulo: string, conceptos: ConceptoCosto[]): SeccionCosto => ({ id, titulo, conceptos });
const agregarConceptos = (secciones: SeccionCosto[], id: string, titulo: string, conceptos: ConceptoCosto[]) => {
  if (!conceptos.length) return;
  const existente = secciones.find((seccion) => seccion.id === id);
  if (existente) existente.conceptos.push(...conceptos);
  else secciones.push(crearSeccionExtra(id, titulo, conceptos));
};

export type DairyProjectionProps = {
  productId: "leche" | "quesillo" | "queso";
  className?: string;
};

export function DairyProjection({ productId, className = "" }: DairyProjectionProps) {
  const [producidaText, setProducidaText] = useState("");
  const [vendidaText, setVendidaText] = useState("");
  const [precioText, setPrecioText] = useState("");
  const [origen, setOrigen] = useState<OrigenLeche>("propia");
  const [unidadCompra, setUnidadCompra] = useState<UnidadCompraLeche>("litro");
  const [compradaText, setCompradaText] = useState("");
  const [litrosUtilizadosText, setLitrosUtilizadosText] = useState("");
  const [periodoText, setPeriodoText] = useState("");
  const [volumenPropioText, setVolumenPropioText] = useState("");
  const [importeCompraText, setImporteCompraText] = useState("");
  const [capacidadBotellaText, setCapacidadBotellaText] = useState("");
  const [gastosText, setGastosText] = useState<Record<string, string>>({});
  const [costosNoAplican, setCostosNoAplican] = useState<Record<string, boolean>>({});
  const [extras, setExtras] = useState<Extras>({});

  const product = DATOS_LACTEOS.productos[productId];
  const cantidadProducida = leerNumero(producidaText);
  const cantidadVendida = leerNumero(vendidaText);
  const precioVenta = leerNumero(precioText);
  const cantidadComprada = leerNumero(compradaText);
  const estimacionQuesillo = estimarProduccionQuesillo(leerNumero(litrosUtilizadosText));

  const datosCalculo = useMemo(() => {
    const datos: DatosLacteos = structuredClone(DATOS_LACTEOS);
    const extrasOwnMateria = (extras["own-materia"] ?? []).map(crearConceptoExtra);
    const extrasOwnProceso = (extras["own-proceso"] ?? []).map(crearConceptoExtra);
    const extrasOwnEmpaque = (extras["own-empaque"] ?? []).map(crearConceptoExtra);
    agregarConceptos(datos.lechePropia.secciones, "extra-own-materia", "Gastos adicionales", extrasOwnMateria);
    agregarConceptos(datos.lechePropia.secciones, "extra-own-proceso", "Gastos adicionales", extrasOwnProceso);
    agregarConceptos(datos.lechePropia.secciones, "extra-own-empaque", "Gastos adicionales", extrasOwnEmpaque);
    const extrasCompra = (extras["bought-extra"] ?? []).map(crearConceptoExtra);
    agregarConceptos(datos.lecheComprada.costosAdicionalesPorUnidad, "extra-bought", "Gastos adicionales de compra", extrasCompra);

    const producto = datos.productos[productId];
    agregarConceptos(producto.secciones, "materia-prima", "Materia prima e ingredientes", (extras[`${productId}-materia`] ?? []).map(crearConceptoExtra));
    agregarConceptos(producto.secciones, "proceso", "Procesamiento y mano de obra", (extras[`${productId}-proceso`] ?? []).map(crearConceptoExtra));
    agregarConceptos(producto.secciones, "empaque-operacion", "Empaque y distribución", (extras[`${productId}-empaque`] ?? []).map(crearConceptoExtra));
    return datos;
  }, [productId, extras]);

  const ownInputs = useMemo(() => Object.fromEntries(
    Object.entries(gastosText).filter(([key]) => key.startsWith("own-")).flatMap(([key, text]) => {
      const id = key.slice(4);
      const quantity = leerNumero(text) === null ? null : 1;
      return [[id, quantity], [`own-${id}`, quantity]];
    }),
  ), [gastosText]);
  const processInputs = useMemo(() => Object.fromEntries(
    Object.entries(gastosText).filter(([key]) => key.startsWith("process-")).map(([key, text]) => [key.slice("process-".length), leerNumero(text) === null ? null : 1]),
  ), [gastosText]);
  const boughtExtras = useMemo(() => Object.fromEntries(
    Object.entries(gastosText).filter(([key]) => key.startsWith("buy-")).map(([key, text]) => {
      const total = leerNumero(text);
      return [`buy-${key.slice(4)}`, total];
    }),
  ), [gastosText]);
  const importeCompra = leerNumero(importeCompraText);
  const costoLecheCompradaUnidad = importeCompra !== null && cantidadComprada !== null && cantidadComprada > 0
    ? importeCompra / cantidadComprada
    : null;
  const costosDirectos = useMemo(() => Object.fromEntries(
    Object.entries(gastosText).filter(([key]) => key.startsWith("process-") || key.startsWith("own-")).flatMap(([key, text]) => {
      const own = key.startsWith("own-");
      const id = own ? key.slice(4) : key.slice("process-".length);
      const amount = leerNumero(text);
      return own ? [[id, amount], [`own-${id}`, amount]] : [[id, amount]];
    }),
  ), [gastosText]);
  const effectiveNoAplican = useMemo(() => ({
    ...costosNoAplican,
    ...(productId === "leche" && origen === "propia"
      ? Object.fromEntries(Object.entries(costosNoAplican).filter(([key, value]) => key.startsWith("own-") && value).map(([key]) => [key.slice(4), true]))
      : {}),
    ...Object.fromEntries(product.cargos.map((_, index) => [`cargo-${index}`, true])),
    alquiler: true,
  }), [costosNoAplican, product.cargos, productId, origen]);
  const resultado = useMemo(() => calcularProyeccionLactea(productId, {
    cantidadProducida,
    cantidadVendida,
    precioVenta,
    origen,
    unidadCompra,
    cantidadLecheComprada: cantidadComprada,
    litrosLecheUtilizados: productId === "leche" ? null : leerNumero(litrosUtilizadosText),
    cantidadesProceso: processInputs,
    cantidadesCostos: ownInputs,
    costosUnitarios: { ...costosDirectos, ...boughtExtras },
    costosNoAplican: effectiveNoAplican,
    volumenLechePropiaPeriodo: leerNumero(volumenPropioText),
    costoLecheComprada: costoLecheCompradaUnidad,
    capacidadBotellaLitros: leerNumero(capacidadBotellaText),
    litrosLecheLoteQueso: leerNumero(litrosUtilizadosText),
    librasObtenidasLoteQueso: cantidadProducida,
  }, datosCalculo), [productId, cantidadProducida, cantidadVendida, precioVenta, origen, unidadCompra, cantidadComprada, litrosUtilizadosText, processInputs, ownInputs, costosDirectos, boughtExtras, effectiveNoAplican, volumenPropioText, costoLecheCompradaUnidad, capacidadBotellaText, datosCalculo]);

  const toggleNoAplica = (key: string, checked: boolean) => setCostosNoAplican((old) => ({ ...old, [key]: checked }));
  const agregarExtra = (key: string) => setExtras((old) => ({
    ...old,
    [key]: [...(old[key] ?? []), { id: `extra-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, nombre: "" }],
  }));
  const actualizarExtra = (key: string, id: string, nombre: string) => setExtras((old) => ({
    ...old,
    [key]: (old[key] ?? []).map((extra) => extra.id === id ? { ...extra, nombre } : extra),
  }));
  const eliminarExtra = (key: string, id: string) => {
    setExtras((old) => ({ ...old, [key]: (old[key] ?? []).filter((extra) => extra.id !== id) }));
    setGastosText((old) => { const next = { ...old }; delete next[`${key.startsWith("own-") ? "own-" : key === "bought-extra" ? "buy-" : "process-"}${id}`]; return next; });
  };

  const renderExtraRows = (key: string, prefix: "own" | "buy" | "process") => (extras[key] ?? []).map((extra) => {
    const inputKey = `${prefix}-${extra.id}`;
    return <tr key={extra.id} className="border-t border-gray-100">
      <td className="p-2">
        <input aria-label="Nombre del gasto adicional" type="text" value={extra.nombre} onChange={(e) => actualizarExtra(key, extra.id, e.target.value)} placeholder="Nombre del gasto" className="w-full min-w-36 rounded-lg border border-gray-300 bg-white p-2 text-sm" />
      </td>
      <td className="p-2"><input aria-label={`${extra.nombre || "Gasto adicional"}: importe total`} type="number" min="0" step="0.01" value={gastosText[inputKey] ?? ""} onChange={(e) => setGastosText((old) => ({ ...old, [inputKey]: e.target.value }))} className="w-full min-w-28 rounded-lg border border-gray-300 bg-white p-2 text-sm" /></td>
      <td className="p-2 text-right"><button type="button" onClick={() => eliminarExtra(key, extra.id)} className="rounded px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50">Quitar</button></td>
    </tr>;
  });

  const esLeche = productId === "leche";
  const unidad = esLeche ? "litros" : product.unidadVenta;
  const ownCostSections = datosCalculo.lechePropia.secciones;
  const categories: { id: CategoriaGasto; title: string; groupKey: string }[] = [
    { id: "materia", title: "Materia prima e ingredientes", groupKey: `${productId}-materia` },
    { id: "proceso", title: "Procesamiento y mano de obra", groupKey: `${productId}-proceso` },
    { id: "empaque", title: "Empaque y distribución", groupKey: `${productId}-empaque` },
  ];
  const ownCategorySections = (category: CategoriaGasto) => category === "materia"
    ? ownCostSections.filter((s) => s.id === "alimentacion" || s.id === "extra-own-materia")
    : category === "proceso"
      ? ownCostSections.filter((s) => ["mano-obra", "sanidad", "operacion", "extra-own-proceso"].includes(s.id))
      : ownCostSections.filter((s) => s.id === "extra-own-empaque");
  const ownExtraKey = (category: CategoriaGasto) => `own-${category}`;
  const boughtExtraKey = "bought-extra";

  const renderAmountConcept = (concept: ConceptoCosto, inputPrefix: "own" | "process" | "buy") => {
    const id = `${inputPrefix}-${concept.id}`;
    const notApplicableKey = `${inputPrefix === "process" ? "" : `${inputPrefix}-`}${concept.id}`;
    const notApplicable = costosNoAplican[notApplicableKey] === true;
    return <tr key={id} className="border-t border-gray-100">
      <td className="p-2 text-sm text-gray-700">{concept.nombre}</td>
      <td className="p-2"><input aria-label={`${concept.nombre}: importe total`} type="number" min="0" step="0.01" disabled={notApplicable} value={gastosText[id] ?? ""} onChange={(e) => setGastosText((old) => ({ ...old, [id]: e.target.value }))} className="w-full min-w-28 rounded-lg border border-gray-300 bg-white p-2 text-sm" /></td>
      <td className="p-2"><label className="flex items-center justify-end gap-1.5 whitespace-nowrap text-xs text-gray-600"><input type="checkbox" checked={notApplicable} onChange={(e) => toggleNoAplica(notApplicableKey, e.target.checked)} />No aplica</label></td>
    </tr>;
  };

  return <section className={`bg-white rounded-2xl shadow-sm p-5 sm:p-7 space-y-5 ${className}`}>
    <header>
      <h2 className="text-xl sm:text-2xl font-bold text-gray-800">{product.nombre}</h2>
      <p className="text-sm text-gray-500 mt-1">Registra los datos del lote y los gastos realmente realizados.</p>
    </header>

    <section className="rounded-xl border border-green-200 bg-green-50 p-4 sm:p-5 space-y-3">
      <h3 className="font-bold text-green-800">1. Datos de producción</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <label className="block text-sm font-semibold text-gray-700">Cantidad obtenida ({unidad})
          <input aria-label={`Cantidad producida (${unidad})`} type="number" min="0" step="0.01" value={producidaText} onChange={(e) => setProducidaText(e.target.value)} className={inputClass} />
        </label>
        {!esLeche && <label className="block text-sm font-semibold text-gray-700">Litros de leche utilizados
          <input aria-label="Litros de leche utilizados" type="number" min="0" step="0.01" value={litrosUtilizadosText} onChange={(e) => setLitrosUtilizadosText(e.target.value)} className={inputClass} />
        </label>}
        <label className="block text-sm font-semibold text-gray-700">Período <span className="font-normal text-gray-500">opcional</span>
          <input type="text" value={periodoText} onChange={(e) => setPeriodoText(e.target.value)} placeholder="Ej. mes o ciclo" className={inputClass} />
        </label>
      </div>
      {productId === "quesillo" && <details className="rounded-lg border border-gray-200 p-3">
        <summary className="cursor-pointer text-sm font-medium text-gray-700">Ver estimación de rendimiento pendiente</summary>
        <div className="mt-3 space-y-2">
          <p className="text-xs text-amber-800">{estimacionQuesillo.rendimiento.etiqueta}: {numero(estimacionQuesillo.rendimiento.valor)} {estimacionQuesillo.rendimiento.unidad}. Esta estimación no sustituye los litros del lote ni determina el costo. Libras estimadas: {numero(estimacionQuesillo.librasEstimadas)}.</p>
        </div>
      </details>}
    </section>

    <section className="rounded-xl border border-green-200 bg-green-50 p-4 sm:p-5 space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="font-bold text-green-800">2. Origen de la leche</h3>
        <label className="block text-sm font-semibold text-gray-700 sm:min-w-56">
        <select aria-label="Origen de leche" value={origen} onChange={(e) => setOrigen(e.target.value as OrigenLeche)} className="mt-1 w-full border border-gray-300 rounded-lg p-2.5 bg-white text-sm">
          <option value="propia">Leche propia</option><option value="comprada">Leche comprada</option>
        </select>
      </label></div>
      {origen === "propia" ? <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block text-sm font-semibold text-gray-700">Litros propios producidos en el período
          <input aria-label="Litros propios producidos en el período" type="number" min="0" step="0.01" value={volumenPropioText} onChange={(e) => setVolumenPropioText(e.target.value)} className={inputClass} />
        </label>
        <p className="self-end pb-2 text-xs text-gray-600">Se relacionan los gastos de leche propia con este volumen y el período indicado.</p>
        <p role="note" className="sm:col-span-2 text-xs text-amber-800">Confirma que los gastos de leche propia y los litros registrados corresponden al mismo período; el sistema no compara esos períodos.</p>
      </div> : <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="block text-sm font-semibold text-gray-700">Unidad de compra
            <select aria-label="Unidad de compra" value={unidadCompra} onChange={(e) => { setUnidadCompra(e.target.value as UnidadCompraLeche); setCompradaText(""); setImporteCompraText(""); setGastosText((old) => Object.fromEntries(Object.entries(old).filter(([key]) => !key.startsWith("buy-")))); }} className={inputClass}>
              <option value="litro">Litro</option><option value="botella">Botella</option>
            </select>
          </label>
          <label className="block text-sm font-semibold text-gray-700">Cantidad adquirida ({unidadCompra})
            <input aria-label={`Cantidad de leche adquirida en ${unidadCompra}`} type="number" min="0" step="0.01" value={compradaText} onChange={(e) => setCompradaText(e.target.value)} className={inputClass} />
          </label>
          <label className="block text-sm font-semibold text-gray-700">Importe pagado por la leche ($)
            <input aria-label="Importe total pagado por la leche" type="number" min="0" step="0.01" value={importeCompraText} onChange={(e) => setImporteCompraText(e.target.value)} className={inputClass} />
          </label>
          {unidadCompra === "botella" && <label className="block text-sm font-semibold text-gray-700">Capacidad medida o documentada por botella (L)
            <input aria-label="Capacidad medida o documentada de la botella en litros" type="number" min="0" step="0.001" value={capacidadBotellaText} onChange={(e) => setCapacidadBotellaText(e.target.value)} className={inputClass} />
          </label>}
        </div>
        {unidadCompra === "botella" && <p className="sm:col-span-2 lg:col-span-4 text-xs text-gray-600">La conversión de botellas a litros requiere una capacidad medida o documentada.</p>}
      </div>}
    </section>

    <section className="space-y-3">
      <h3 className="font-bold text-green-800">3. Registro de costos</h3>
      {categories.map((category) => {
        const extrasKey = category.groupKey;
        if (productId === "leche" && origen === "comprada" && category.id !== "materia") return null;
        const productSections = datosCalculo.productos[productId].secciones.filter((section) => {
          if (category.id === "materia") return section.id === "materia-prima";
          if (category.id === "proceso") return section.id === "proceso" || section.id === "maduracion-almacenamiento";
          return section.id === "empaque-operacion";
        });
        const ownSections = origen === "propia" ? ownCategorySections(category.id) : [];
        const boughtSections = origen === "comprada" && category.id === "materia"
          ? datosCalculo.lecheComprada.costosAdicionalesPorUnidad
          : [];
        return <details key={category.id} className={`${groupClass} overflow-hidden`} open={category.id === "materia"}>
          <summary className="cursor-pointer bg-white px-4 py-3 font-semibold text-gray-800 hover:bg-green-50">{category.title}</summary>
          <div className="border-t border-gray-100 p-3 sm:p-4">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-sm border-collapse">
                <thead><tr className="bg-green-50 text-left text-gray-700"><th className="p-2 font-semibold">Concepto</th><th className="w-44 p-2 font-semibold">Importe total ($)</th><th className="w-24 p-2 text-right font-semibold">Aplica</th></tr></thead>
                <tbody>
                  {ownSections.map((section) => <Fragment key={`own-${section.id}`}>
                    <tr className="bg-gray-50"><th colSpan={3} className="p-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">{section.titulo}</th></tr>
                    {section.conceptos.map((concept) => renderAmountConcept(concept, "own"))}
                  </Fragment>)}
                  {boughtSections.map((section) => <Fragment key={`buy-${section.id}`}>
                    <tr className="bg-gray-50"><th colSpan={3} className="p-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">{section.titulo}</th></tr>
                    {section.conceptos.map((concept) => renderAmountConcept(concept, "buy"))}
                  </Fragment>)}
                  {productSections.map((section) => <Fragment key={`product-${section.id}`}>
                    <tr className="bg-gray-50"><th colSpan={3} className="p-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">{section.titulo}</th></tr>
                    {section.conceptos.map((concept) => renderAmountConcept(concept, "process"))}
                  </Fragment>)}
                  {origen === "comprada" && category.id === "materia" && renderExtraRows(boughtExtraKey, "buy")}
                  {!(productId === "leche" && origen === "comprada") && renderExtraRows(origen === "propia" ? ownExtraKey(category.id) : extrasKey, origen === "propia" ? "own" : "process")}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {!(productId === "leche" && origen === "comprada") && <button type="button" onClick={() => agregarExtra(origen === "propia" ? ownExtraKey(category.id) : extrasKey)} className="rounded-lg border border-green-700 px-3 py-1.5 text-xs font-semibold text-green-800 hover:bg-green-50">+ Agregar gasto</button>}
              {origen === "comprada" && category.id === "materia" && <button type="button" onClick={() => agregarExtra(boughtExtraKey)} className="rounded-lg border border-green-700 px-3 py-1.5 text-xs font-semibold text-green-800 hover:bg-green-50">+ Agregar gasto de compra</button>}
            </div>
          </div>
        </details>;
      })}
    </section>

    <section className="rounded-2xl bg-green-700 p-5 sm:p-6 text-white shadow-sm" aria-labelledby="dairy-results-title">
      <h3 id="dairy-results-title" className="text-lg font-bold">Resultados del lote</h3>
      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="rounded-lg bg-green-800/60 p-3"><p className="text-xs text-green-100">Costo total del lote</p><p className="text-xl font-bold">{resultado.costoCompleto ? dinero(resultado.costoTotal) : "Pendiente"}</p></div>
        <div className="rounded-lg bg-green-800/60 p-3"><p className="text-xs text-green-100">Cantidad obtenida</p><p className="text-xl font-bold">{numero(cantidadProducida)} {unidad}</p></div>
        <div className="rounded-lg bg-green-800/60 p-3"><p className="text-xs text-green-100">Costo por {unidad === "litros" ? "litro" : "libra"}</p><p className="text-xl font-bold">{dinero(resultado.costoUnitario)}</p></div>
        {precioVenta !== null && <div className="rounded-lg bg-green-800/60 p-3"><p className="text-xs text-green-100">Precio de venta ingresado</p><p className="text-xl font-bold">{dinero(precioVenta)} / {unidad}</p></div>}
        {resultado.utilidad !== null && <div className="rounded-lg bg-green-800/60 p-3"><p className="text-xs text-green-100">Utilidad estimada</p><p className="text-xl font-bold">{dinero(resultado.utilidad)}</p></div>}
      </div>
      {!resultado.costoCompleto && resultado.costoDirectoParcial !== null && <p className="mt-3 rounded-lg bg-green-800/60 p-3 text-sm text-green-50"><strong>Costo parcial registrado: {dinero(resultado.costoDirectoParcial)}.</strong> Hay conceptos pendientes; este importe no representa el costo completo del lote.</p>}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block text-sm font-semibold">Precio de venta por {unidad} ($) <span className="font-normal text-green-100">opcional</span>
          <input aria-label={`Precio de venta por ${unidad}`} type="number" min="0" step="0.01" value={precioText} onChange={(e) => setPrecioText(e.target.value)} className="mt-2 w-full rounded-lg p-3 bg-white text-gray-800" />
        </label>
        {precioVenta !== null && <label className="block text-sm font-semibold">Cantidad vendida ({unidad})
          <input aria-label={`Cantidad vendida (${unidad})`} type="number" min="0" step="0.01" value={vendidaText} onChange={(e) => setVendidaText(e.target.value)} className="mt-2 w-full rounded-lg p-3 bg-white text-gray-800" />
        </label>}
      </div>
      {!resultado.costoCompleto && resultado.razonesIncompleta.length > 0 && <details className="mt-4 rounded-lg bg-green-800 p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Revisar datos pendientes</summary>
        <ul className="mt-2 list-disc pl-5">{resultado.razonesIncompleta.map((reason) => <li key={reason}>{reason}</li>)}</ul>
      </details>}
      {resultado.advertenciaInventario && <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{resultado.advertenciaInventario}</p>}
      <p className="mt-3 text-xs text-green-100">Se consideran los gastos ingresados. Los cargos indirectos sin base documentada no se agregan.</p>
    </section>

    <details className={`${groupClass} p-4`}>
      <summary className="cursor-pointer font-semibold text-gray-800">Información técnica y referencias</summary>
      <div className="mt-4 space-y-4 text-sm text-gray-600">
        <p><strong className="text-gray-700">Método:</strong> el costo del lote suma la leche utilizada y los gastos registrados. Para leche propia, se relacionan los gastos del período con los litros producidos; para leche comprada, el importe pagado se distribuye según la cantidad adquirida. El costo unitario divide el costo del lote entre la producción obtenida.</p>

        {(() => {
          const referenciasProducto = REFERENCIAS_ECONOMICAS_LACTEOS.filter((item) => item.producto === productId);
          const historicas = referenciasProducto.filter((item) => item.categoria === "costoProduccion");
          const mercado = referenciasProducto.filter((item) => item.categoria === "precioMercado");
          const rendimientos = referenciasProducto.filter((item) => item.categoria === "rendimientoReferencia");
          const pendientes = referenciasProducto.filter((item) => item.categoria === "pendienteVerificacion");
          const fuenteTexto = (item: typeof referenciasProducto[number]) => item.fuente
            ? <>{item.fuente.institucion}: {item.fuente.url
              ? <a href={item.fuente.url} target="_blank" rel="noreferrer" className="underline decoration-green-700 underline-offset-2">{item.fuente.documento}</a>
              : item.fuente.documento}</>
            : "Fuente pendiente de documentar.";

          return <>
            <section className="rounded-lg border border-sky-200 bg-sky-50/70 p-3">
              <h4 className="font-semibold text-sky-950">Precio comercial de referencia</h4>
              <p className="mt-1 text-xs text-sky-900">Referencias consultadas; no son precios actuales verificados ni se usan para calcular costos de producción.</p>
              <ul className="mt-2 space-y-2">
                {mercado.map((item, index) => <li key={item.id ?? `mercado-${index}`} className="rounded-md bg-white/80 p-2.5">
                  {item.valor === null ? <>
                    <span className="font-semibold text-gray-800">Pendiente</span>
                    <p className="mt-0.5">{item.descripcion}</p>
                    {item.fuente && <p className="mt-1 text-xs">Fuente de referencia: {fuenteTexto(item)}</p>}
                  </> : <>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="font-semibold text-gray-800">{item.proveedor ?? "Proveedor no consignado"}</span>
                      <span className="font-bold text-sky-900">{dinero(item.valor)} / {item.unidad.replace("USD/", "")}</span>
                    </div>
                    <p className="mt-1 text-xs">{item.descripcion}</p>
                    <p className="mt-1 text-xs">Fuente: {fuenteTexto(item)}</p>
                    <p className="mt-1 text-xs">Fecha de consulta: {item.fuente?.fechaConsulta ?? "no registrada"}. Fecha de publicación: {item.fecha ?? "desconocida"}. Vigencia: {item.vigencia ?? "desconocida"}.</p>
                  </>}
                </li>)}
              </ul>
            </section>

            {historicas.length > 0 && <section className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
              <h4 className="font-semibold text-amber-950">Costos de producción históricos</h4>
              <ul className="mt-2 space-y-2">
                {historicas.map((item, index) => <li key={item.id ?? `historica-${index}`} className="rounded-md bg-white/80 p-2.5">
                  <strong className="text-gray-800">{dinero(item.valor)} / {item.unidad.replace("USD/", "")}</strong>
                  <p className="mt-0.5 text-xs">{item.descripcion}</p>
                  {item.fuente?.periodo && <p className="mt-1 text-xs">Período: {item.fuente.periodo}{item.fecha ? ` · Fecha: ${item.fecha}` : ""}.</p>}
                  <p className="mt-1 text-xs">Fuente: {fuenteTexto(item)}</p>
                  <p className="mt-1 text-xs font-medium text-amber-900">No es precio comercial ni costo actual verificado. No se incorpora a las fórmulas.</p>
                </li>)}
              </ul>
            </section>}

            {rendimientos.length > 0 && <section className="rounded-lg border border-violet-200 bg-violet-50/70 p-3">
              <h4 className="font-semibold text-violet-950">Rendimiento pendiente de validación</h4>
              <ul className="mt-1 space-y-1">
                {rendimientos.map((item, index) => <li key={item.id ?? `rendimiento-${index}`}>
                  {item.valor === null ? "" : <><strong className="text-gray-800">{numero(item.valor)} {item.unidad}.</strong>{" "}</>}
                  {item.descripcion} <span className="font-medium text-violet-900">No se usa como rendimiento confirmado.</span>
                </li>)}
              </ul>
            </section>}

            {pendientes.length > 0 && <section>
              <h4 className="font-semibold text-gray-800">Datos de costo por verificar</h4>
              <ul className="mt-1 list-disc space-y-1 pl-5">{pendientes.map((item, index) => <li key={item.id ?? `pendiente-${index}`}>{item.descripcion} ({item.unidad}).</li>)}</ul>
              <p className="mt-1 text-xs">Los importes del módulo se registran por el usuario; estas referencias no aportan valores predeterminados.</p>
            </section>}
          </>;
        })()}
        <p className="border-t border-gray-100 pt-3 text-xs">Administración, intereses, alquiler e imprevistos no se incluyen mientras no exista una base documentada.</p>
      </div>
    </details>
  </section>;
}

export default DairyProjection;
