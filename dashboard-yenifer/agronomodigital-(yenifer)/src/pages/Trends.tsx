import { useEffect, useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Minus, Sprout, TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { products } from "../data/products";
import {
  averageQuotePrice,
  catalogReferenceTrend,
  expectedCommercialUnit,
  fetchMarketPrices,
  latestQuotes,
  type MarketQuote,
  type MarketTrendPoint,
} from "../services/marketPrices";

const exportEligibleProducts = new Set(["Café Oro", "Caña de Azúcar"]);

function currency(value: number) {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function makeSeries(
  quotes: MarketQuote[],
  productId: number,
  type: Extract<MarketQuote["price_type"], "Retail" | "Wholesale">,
): MarketTrendPoint[] {
  const productQuotes = quotes.filter((quote) => quote.product_dashboard_id === productId && quote.price_type === type);
  const currentQuotes = latestQuotes(quotes, productId, type);
  const latestUnit = currentQuotes[0]?.unit ?? expectedCommercialUnit(productId, type);
  const currentPrice = averageQuotePrice(currentQuotes);
  const dates = new Map<string, number[]>();
  productQuotes.filter((quote) => !quote.is_fallback && quote.unit === latestUnit).forEach((quote) => {
    const values = dates.get(quote.price_date) ?? [];
    values.push(quote.usd_price);
    dates.set(quote.price_date, values);
  });
  const series = Array.from(dates, ([period, values]) => ({
    period: period.slice(0, 7),
    price: Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)),
  })).sort((a, b) => a.period.localeCompare(b.period)).slice(-12);
  if (series.length >= 2) {
    const lastPoint = series[series.length - 1];
    if (currentPrice !== undefined && lastPoint) lastPoint.price = currentPrice;
    return series;
  }
  const fallback = catalogReferenceTrend(productId, type, currentPrice);
  return fallback.length >= 2 ? fallback : series;
}

function hasSufficientObservedHistory(quotes: MarketQuote[], productId: number, type: MarketQuote["price_type"]): boolean {
  const currentQuotes = latestQuotes(quotes, productId, type);
  const unit = currentQuotes[0]?.unit ?? expectedCommercialUnit(productId, type);
  const periods = new Set(quotes
    .filter((quote) => quote.product_dashboard_id === productId &&
      quote.price_type === type &&
      !quote.is_fallback &&
      quote.unit === unit)
    .map((quote) => quote.price_date.slice(0, 7)));
  return periods.size >= 2;
}

function calculateChange(series: MarketTrendPoint[]) {
  if (series.length < 2 || series[0].price === 0) return 0;
  return ((series[series.length - 1].price - series[0].price) / series[0].price) * 100;
}

export default function Trends() {
  const [selectedId, setSelectedId] = useState(products[0]?.id ?? 0);
  const [quotes, setQuotes] = useState<MarketQuote[]>([]);
  const [marketError, setMarketError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetchMarketPrices(controller.signal).then(setQuotes).catch((error: unknown) => {
      if (!controller.signal.aborted) setMarketError(error instanceof Error ? error.message : "No se pudieron consultar precios.");
    });
    return () => controller.abort();
  }, []);
  const selectedProduct = products.find((product) => product.id === selectedId) ?? products[0];
  const wholesaleSeries = useMemo(() => makeSeries(quotes, selectedId, "Wholesale"), [quotes, selectedId]);
  const retailSeries = useMemo(() => makeSeries(quotes, selectedId, "Retail"), [quotes, selectedId]);
  const currentWholesale = latestQuotes(quotes, selectedProduct.id, "Wholesale");
  const currentRetail = latestQuotes(quotes, selectedProduct.id, "Retail");
  const wholesaleUnit = currentWholesale[0]?.unit ?? expectedCommercialUnit(selectedProduct.id, "Wholesale");
  const retailUnit = currentRetail[0]?.unit ?? expectedCommercialUnit(selectedProduct.id, "Retail");
  const selectedQuotes = quotes.filter((quote) => quote.product_dashboard_id === selectedProduct.id);
  const fallbackAvailable = !hasSufficientObservedHistory(quotes, selectedProduct.id, "Wholesale") ||
    !hasSufficientObservedHistory(quotes, selectedProduct.id, "Retail");
  const lastObservation = selectedQuotes.filter((quote) => !quote.is_fallback).reduce((latest, quote) => quote.price_date > latest ? quote.price_date : latest, "");
  const channels = ["Intermediario", "Mayorista", "Minorista"];

  if (exportEligibleProducts.has(selectedProduct.name)) channels.push("Exportación");

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-[#1B5E20]">Comportamiento del mercado</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-800 md:text-3xl">Tendencias de precios</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Explora la variación mayorista y minorista de cada producto del catálogo.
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

      <section className="flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center md:p-5">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-green-50 p-2">
          <img className="h-full w-full rounded-lg object-contain" src={selectedProduct.image} alt={selectedProduct.name} />
        </div>
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B5E20]">
            <Sprout size={16} /> {selectedProduct.category}
          </p>
          <h2 className="mt-1 break-words text-xl font-bold text-slate-800">{selectedProduct.name}</h2>
        </div>
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800 sm:ml-auto sm:max-w-sm">
          {fallbackAvailable ? "Rangos de referencia disponibles cuando faltan observaciones recientes." : marketError || (lastObservation ? `Última observación de mercado: ${lastObservation}.` : "No hay historial de mercado disponible para este producto.")}
        </p>
      </section>

      <section className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2" aria-label="Gráficas de tendencias reportadas">
        <TrendChart
          title="Tendencia mayorista"
          unit={wholesaleUnit}
          series={wholesaleSeries}
          color="#1B5E20"
        />
        <TrendChart
          title="Tendencia minorista"
          unit={retailUnit}
          series={retailSeries}
          color="#D97706"
        />
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-label="Variación de precios">
        <ChangeCard title="Variación mayorista" unit={wholesaleUnit} series={wholesaleSeries} tone="green" />
        <ChangeCard title="Variación minorista" unit={retailUnit} series={retailSeries} tone="amber" />
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm md:p-6">
        <div className="flex items-center gap-2">
          <TrendingUp className="text-[#1B5E20]" size={20} />
          <h2 className="text-lg font-bold text-slate-800">Canales de comercialización</h2>
        </div>
        <p className="mt-1 text-sm text-slate-500">Canales disponibles para {selectedProduct.name}</p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {channels.map((channel) => (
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

function TrendChart({
  title,
  unit,
  series,
  color,
}: {
  title: string;
  unit: string;
  series: MarketTrendPoint[];
  color: string;
}) {
  return (
    <article className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-slate-100 bg-white p-5 shadow-sm md:p-6">
      <div className="mb-4">
        <h2 className="text-lg font-bold text-slate-800">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">Valores por {unit}</p>
      </div>
      <div className="h-64 w-full min-w-0 max-w-full overflow-hidden" role="img" aria-label={`${title} observada por ${unit}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series} margin={{ top: 8, right: 32, left: 8, bottom: 0 }}>
            <CartesianGrid stroke="#e8eee9" strokeDasharray="4 4" />
            <XAxis dataKey="period" interval="preserveStartEnd" minTickGap={8} tickLine={false} axisLine={false} />
            <YAxis width={70} tickFormatter={(value: number) => currency(value)} tickLine={false} axisLine={false} />
            <Tooltip formatter={(value) => [currency(Number(value)), `Por ${unit}`]} />
            <Line type="monotone" dataKey="price" stroke={color} strokeWidth={3} dot={{ r: 4, fill: color }} activeDot={{ r: 6 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}

function ChangeCard({
  title,
  unit,
  series,
  tone,
}: {
  title: string;
  unit: string;
  series: MarketTrendPoint[];
  tone: "green" | "amber";
}) {
  const change = calculateChange(series);
  const enoughData = series.length >= 2;
  const isUp = change > 0;
  const isDown = change < 0;
  const directionColor = tone === "green" ? "text-[#1B5E20] bg-green-50" : "text-amber-700 bg-amber-50";
  const Icon = isUp ? ArrowUpRight : isDown ? ArrowDownRight : Minus;
  const label = !enoughData ? "Referencia disponible" : isUp ? "Tendencia al alza" : isDown ? "Tendencia a la baja" : "Sin variación";

  return (
    <article className="flex items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div>
        <h3 className="font-semibold text-slate-700">{title}</h3>
        <p className="mt-1 text-sm text-slate-500">Por {unit} · {label}</p>
      </div>
      <div className={`flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-sm font-bold ${directionColor}`}>
        <Icon size={17} /> {enoughData ? `${isUp ? "+" : ""}${change.toFixed(1)}%` : "—"}
      </div>
    </article>
  );
}
