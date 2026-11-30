import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ReactNode } from "react";
import { BarChart3, Sprout, Store } from "lucide-react";
import { products } from "../data/products";
import { sugarExportReference } from "../data/demonstrationPrices";
import { catalogReferenceQuotes, fetchMarketPrices, formatQuoteRange, latestQuotes, type MarketQuote } from "../services/marketPrices";

const exportEligibleProducts = new Set(["Café Oro", "Caña de Azúcar"]);

export default function Prices() {
  const [searchParams] = useSearchParams();
  const requestedId = Number(searchParams.get("producto"));
  const validRequestedId = products.some((product) => product.id === requestedId)
    ? requestedId
    : (products[0]?.id ?? 0);
  const [selectedId, setSelectedId] = useState(validRequestedId);
  const [quotes, setQuotes] = useState<MarketQuote[]>([]);
  const [priceError, setPriceError] = useState("");

  useEffect(() => {
    setSelectedId(validRequestedId);
  }, [validRequestedId]);

  useEffect(() => {
    const controller = new AbortController();
    fetchMarketPrices(controller.signal)
      .then(setQuotes)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setPriceError(error instanceof Error ? error.message : "No se pudieron consultar precios.");
      });
    return () => controller.abort();
  }, []);
  const selectedProduct = products.find((product) => product.id === selectedId);

  if (!selectedProduct) return null;

  const reportedWholesale = latestQuotes(quotes, selectedProduct.id, "Wholesale");
  const reportedRetail = latestQuotes(quotes, selectedProduct.id, "Retail");
  const wholesale = reportedWholesale.length ? reportedWholesale : catalogReferenceQuotes(selectedProduct.id, "Wholesale");
  const retail = reportedRetail.length ? reportedRetail : catalogReferenceQuotes(selectedProduct.id, "Retail");
  const liveSugarExportQuotes = selectedProduct.id === 11
    ? quotes.filter((quote) =>
      quote.product_dashboard_id === 11 &&
      quote.price_type === "Wholesale" &&
      !quote.is_fallback &&
      /^az[uú]car (?:procesada|refinada)/i.test(`${quote.commodity} ${quote.source_title}`) &&
      /tonelada/i.test(quote.unit)
    )
    : [];
  const sugarExportPrice = liveSugarExportQuotes.length
    ? formatQuoteRange(liveSugarExportQuotes)
    : `$${sugarExportReference.low.toLocaleString("en-US", { minimumFractionDigits: 2 })} – $${sugarExportReference.high.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
  const sugarExportSource = liveSugarExportQuotes.length
    ? "Cotización oficial publicada"
    : "Rango estático de referencia";
  const currentQuotes = [...wholesale, ...retail];
  const reportedDate = currentQuotes.reduce((latest, quote) => quote.price_date > latest ? quote.price_date : latest, "");
  const marketNames = Array.from(new Set(currentQuotes.map((quote) => quote.market))).join(", ");
  const channels = ["Intermediario", "Mayorista", "Minorista"];

  if (exportEligibleProducts.has(selectedProduct.name)) {
    channels.push("Exportación");
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-[#1B5E20]">Consulta de mercado</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-800 md:text-3xl">Precios por producto</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Selecciona un producto del catálogo para consultar sus valores mayorista y minorista.
          </p>
        </div>
        <label className="w-full sm:max-w-sm">
          <span className="mb-2 block text-sm font-semibold text-slate-700">Producto</span>
          <select
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm outline-none transition focus:border-[#1B5E20] focus:ring-2 focus:ring-green-100"
            value={selectedProduct.id}
            onChange={(event) => setSelectedId(Number(event.target.value))}
          >
            {products.map((product) => (
              <option key={product.id} value={product.id}>{product.name}</option>
            ))}
          </select>
        </label>
      </header>

      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm md:p-6">
          <div className="flex items-center gap-4 md:gap-5">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-green-50 p-2 sm:h-28 sm:w-28">
              <img
                className="h-full w-full rounded-lg object-contain"
                src={selectedProduct.image}
                alt={selectedProduct.name}
              />
            </div>
            <div className="min-w-0">
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#1B5E20]">
                <Sprout size={14} /> {selectedProduct.category}
              </span>
              <h2 className="mt-2 break-words text-xl font-bold text-slate-800 md:text-2xl">{selectedProduct.name}</h2>
              <p className="mt-1 text-sm text-slate-500">{selectedProduct.id === 11 ? "Unidad comercial de la caña en bruto" : "Unidad mayorista"}: {wholesale[0]?.unit ?? selectedProduct.unit}</p>
            </div>
          </div>
        </article>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-label="Precios reportados por WFP">
          <PriceCard
            title={selectedProduct.id === 11 ? `${sugarExportReference.product} · Exportación` : exportEligibleProducts.has(selectedProduct.name) ? "Precio de mercado / Exportación" : "Precio mayorista"}
            value={selectedProduct.id === 11 ? sugarExportPrice : formatQuoteRange(wholesale)}
            unit={selectedProduct.id === 11 ? sugarExportReference.unit : wholesale[0]?.unit ?? selectedProduct.unit}
            sourceLabel={selectedProduct.id === 11 ? sugarExportSource : sourceLabel(wholesale)}
            icon={<Store size={20} />}
            tone="green"
          />
          <PriceCard
            title="Precio minorista"
            value={formatQuoteRange(retail)}
            unit={retail[0]?.unit ?? selectedProduct.unit}
            sourceLabel={sourceLabel(retail)}
            icon={<BarChart3 size={20} />}
            tone="amber"
          />
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800 sm:col-span-2">
            {selectedProduct.id === 11 ? (
              <>
                La exportación corresponde a azúcar procesada, no a caña en bruto. {liveSugarExportQuotes.length ? "Dato tomado de una cotización publicada." : "Se muestra el rango estático de referencia mientras no haya una cotización oficial comparable."} Fuentes para consulta:{" "}
                {sugarExportReference.sources.map((source, index) => (
                  <span key={source.url}>
                    {index > 0 && " · "}
                    <a className="underline" href={source.url} target="_blank" rel="noreferrer">{source.name}</a>
                  </span>
                ))}
              </>
            ) : currentQuotes.some((quote) => quote.is_fallback)
                ? `Referencia de mercado disponible · ${reportedDate}.`
                : currentQuotes.some((quote) => quote.is_benchmark)
                ? `Referencia internacional Coffee C · Observación: ${reportedDate}. No equivale al precio local del Café Oro.`
                : currentQuotes.length
                  ? `Observación: ${reportedDate} · Mercado: ${marketNames}.`
                  : (priceError || "El servicio de precios no devolvió referencias para este producto.")}
          </p>
        </section>
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm md:p-6">
        <h2 className="text-lg font-bold text-slate-800">Canales de comercialización</h2>
        <p className="mt-1 text-sm text-slate-500">Canales disponibles para {selectedProduct.name}</p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(selectedProduct.id === 11
            ? [`${sugarExportReference.product} · Exportación`, "Precio minorista"]
            : exportEligibleProducts.has(selectedProduct.name)
            ? ["Precio de mercado / Exportación", "Precio minorista"]
            : channels).map((channel) => (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4" key={channel}>
              <span className="font-medium text-slate-700">{channel}</span>
              <span aria-hidden="true" className="text-lg text-[#1B5E20]">→</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function PriceCard({
  title,
  value,
  unit,
  sourceLabel,
  icon,
  tone,
}: {
  title: string;
  value: string;
  unit: string;
  sourceLabel: string;
  icon: ReactNode;
  tone: "green" | "amber";
}) {
  const color = tone === "green" ? "bg-green-50 text-[#1B5E20]" : "bg-amber-50 text-amber-700";

  return (
    <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-500">{title}</p>
        <div className={`rounded-xl p-2.5 ${color}`}>{icon}</div>
      </div>
      <p className="mt-4 text-3xl font-bold text-slate-800">{value}</p>
      <p className="mt-1 text-sm text-slate-500">por {unit}</p>
      <p className="mt-3 text-xs font-medium text-slate-400">{sourceLabel}</p>
    </article>
  );
}

function sourceLabel(quotes: MarketQuote[]): string {
  if (quotes.some((quote) => quote.is_fallback)) return "Referencia de mercado";
  if (quotes[0]?.is_benchmark) return "Mercado internacional · referencia";
  return quotes.length ? "Cotización reportada" : "Servicio sin respuesta";
}
