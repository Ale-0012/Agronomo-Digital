import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Store,
  TrendingUp,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Link, useParams } from "react-router-dom";
import { products } from "../data/products";
import { fetchMarketPrices, formatQuoteRange, latestQuotes, type MarketQuote } from "../services/marketPrices";

const exportEligibleProducts = new Set(["Café Oro", "Caña de Azúcar"]);
type Channel = "Intermediario" | "Mayorista" | "Minorista" | "Exportación";

function currency(value: number) {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function ProductDetails() {
  const { productId } = useParams();
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [quotes, setQuotes] = useState<MarketQuote[]>([]);
  const [marketError, setMarketError] = useState("");
  const product = products.find((item) => item.id === Number(productId));

  useEffect(() => {
    setSelectedChannel(null);
  }, [productId]);
  useEffect(() => {
    const controller = new AbortController();
    fetchMarketPrices(controller.signal).then(setQuotes).catch((error: unknown) => {
      if (!controller.signal.aborted) setMarketError(error instanceof Error ? error.message : "No se pudieron consultar precios.");
    });
    return () => controller.abort();
  }, []);

  if (!product) {
    return (
      <section className="mx-auto max-w-4xl rounded-2xl bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-800">Producto no encontrado</h1>
        <Link className="mt-5 inline-flex items-center gap-2 font-semibold text-[#1B5E20]" to="/catalogo">
          <ArrowLeft size={18} /> Regresar al catálogo
        </Link>
      </section>
    );
  }

  const wholesale = latestQuotes(quotes, product.id, "Wholesale");
  const retail = latestQuotes(quotes, product.id, "Retail");
  const wholesaleUnit = wholesale[0]?.unit ?? product.unit;
  const retailUnit = retail[0]?.unit ?? product.unit;
  const price = {
    wholesale: wholesale.length ? wholesale.reduce((sum, quote) => sum + quote.usd_price, 0) / wholesale.length : null,
    retail: retail.length ? retail.reduce((sum, quote) => sum + quote.usd_price, 0) / retail.length : null,
    retailUnit,
  };
  const trendRows = quotes.filter((quote) => quote.product_dashboard_id === product.id && quote.price_type === "Wholesale" && quote.unit === wholesaleUnit);
  const trendDates = new Map<string, number[]>();
  trendRows.forEach((quote) => trendDates.set(quote.price_date, [...(trendDates.get(quote.price_date) ?? []), quote.usd_price]));
  const trend = Array.from(trendDates, ([period, values]) => ({
    period: period.slice(0, 7),
    price: Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)),
  })).sort((a, b) => a.period.localeCompare(b.period)).slice(-12);
  const change = trend.length > 1 && trend[0].price !== 0 ? ((trend.at(-1)!.price - trend[0].price) / trend[0].price) * 100 : null;
  const channels: Channel[] = ["Intermediario", "Mayorista", "Minorista"];

  if (exportEligibleProducts.has(product.name)) channels.push("Exportación");

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <Link
        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#1B5E20] shadow-sm transition hover:bg-green-50"
        to="/catalogo"
      >
        <ArrowLeft size={18} /> Regresar al catálogo
      </Link>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
          <div className="grid h-full grid-cols-1 sm:grid-cols-[240px_minmax(0,1fr)]">
            <div className="flex min-h-56 items-center justify-center bg-green-50 p-6">
              <img className="max-h-56 w-full rounded-xl object-contain" src={product.image} alt={product.name} />
            </div>
            <div className="flex flex-col justify-center p-6 md:p-8">
              <p className="text-sm font-semibold text-[#1B5E20]">{product.category}</p>
              <h1 className="mt-2 text-2xl font-bold text-slate-800 md:text-3xl">{product.name}</h1>
              <p className="mt-3 leading-6 text-slate-500">{product.description}</p>
              <div className="mt-5 rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Unidad comercial</p>
                <p className="mt-1 font-bold text-slate-700">{product.unit}</p>
              </div>
            </div>
          </div>
        </div>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1" aria-label="Precios reportados por fuentes de mercado">
          <PriceCard
            title="Precio mayorista"
            value={formatQuoteRange(wholesale)}
            unit={wholesaleUnit}
            icon={<Store size={20} />}
            color="green"
          />
          <PriceCard
            title="Precio minorista"
            value={formatQuoteRange(retail)}
            unit={retailUnit}
            icon={<BarChart3 size={20} />}
            color="amber"
          />
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800 sm:col-span-2 lg:col-span-1">
            {marketError || (wholesale.length || retail.length ? `Observación ${[...wholesale, ...retail].reduce((latest, quote) => quote.price_date > latest ? quote.price_date : latest, "")}. Se conserva cada unidad de origen; no compares unidades distintas.` : "No hay cotizaciones publicadas para este producto.")}
          </p>
        </section>
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm md:p-6">
        <div className="flex items-center gap-2">
          <TrendingUp className="text-[#1B5E20]" size={20} />
          <h2 className="text-lg font-bold text-slate-800">Canales de comercialización</h2>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {channels.map((channel) => (
            <button
              className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition ${
                selectedChannel === channel
                  ? "border-[#1B5E20] bg-green-50 text-[#1B5E20]"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-green-300 hover:bg-green-50"
              }`}
              key={channel}
              type="button"
              aria-pressed={selectedChannel === channel}
              aria-controls="channel-information"
              onClick={() => setSelectedChannel(channel)}
            >
              <span className="font-medium">{channel}</span>
              <ArrowDownRight className="shrink-0" size={18} />
            </button>
          ))}
        </div>
        {selectedChannel !== null && channels.some((channel) => channel === selectedChannel) && (
          <ChannelInformation
            channel={selectedChannel}
            productUnit={product.unit}
            wholesalePrice={price.wholesale}
            retailPrice={price.retail}
            retailUnit={price.retailUnit}
            onClose={() => setSelectedChannel(null)}
          />
        )}
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-800">Tendencia de precio</h2>
              <p className="mt-1 text-sm text-slate-500">Mayorista · {wholesaleUnit}</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-lg bg-green-50 px-3 py-2 text-sm font-semibold text-[#1B5E20]">
              {change === null ? "Sin historial suficiente" : <><ArrowUpRight size={16} /> {change > 0 ? "+" : ""}{change.toFixed(1)}%</>}
            </span>
          </div>
          <div className="mt-5 h-64 w-full" role="img" aria-label={`Tendencia observada de precio mayorista por ${wholesaleUnit}`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e8eee9" strokeDasharray="4 4" />
                <XAxis dataKey="period" tickLine={false} axisLine={false} />
                <YAxis width={64} tickFormatter={(value: number) => `$${value}`} tickLine={false} axisLine={false} />
                <Tooltip formatter={(value) => [currency(Number(value)), `Por ${wholesaleUnit}`]} />
                <Line type="monotone" dataKey="price" stroke="#1B5E20" strokeWidth={3} dot={{ r: 4, fill: "#1B5E20" }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>

      </section>
    </div>
  );
}

function ChannelInformation({
  channel,
  productUnit,
  wholesalePrice,
  retailPrice,
  retailUnit,
  onClose,
}: {
  channel: Channel;
  productUnit: string;
  wholesalePrice: number | null;
  retailPrice: number | null;
  retailUnit: string;
  onClose: () => void;
}) {
  const channelDetails: Record<Channel, { description: string; price?: number; unit?: string }> = {
    Intermediario: {
      description: "El intermediario conecta al productor con compradores o comercios. La referencia mayorista se conserva en la unidad publicada.",
      price: wholesalePrice ?? undefined,
      unit: productUnit,
    },
    Mayorista: {
      description: "Observación mayorista expresada en su unidad de origen.",
      price: wholesalePrice ?? undefined,
      unit: productUnit,
    },
    Minorista: {
      description: "Observación minorista expresada en su unidad de origen.",
      price: retailPrice ?? undefined,
      unit: retailUnit,
    },
    Exportación: {
      description: "Canal disponible para este producto; no hay cotización de exportación comparable.",
    },
  };
  const details = channelDetails[channel];

  return (
    <section
      className="mt-4 rounded-xl border border-green-100 bg-green-50/70 p-4 md:p-5"
      id="channel-information"
      aria-live="polite"
      aria-label={`Información del canal ${channel}`}
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#1B5E20]">Canal seleccionado</p>
          <h3 className="mt-1 text-lg font-bold text-slate-800">{channel}</h3>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{details.description}</p>
        </div>
        <button
          className="shrink-0 self-start rounded-lg border border-green-200 bg-white px-3 py-2 text-sm font-semibold text-[#1B5E20] transition hover:bg-green-100"
          type="button"
          onClick={onClose}
        >
          Cerrar
        </button>
      </div>
      {details.price !== undefined && details.unit && (
        <div className="mt-4 flex flex-col gap-1 rounded-lg border border-white bg-white/80 p-3 sm:flex-row sm:items-baseline sm:justify-between">
          <span className="text-sm font-medium text-slate-500">Precio reportado</span>
          <strong className="text-lg text-slate-800">{currency(details.price)} <span className="text-sm font-medium text-slate-500">por {details.unit}</span></strong>
        </div>
      )}
      <p className="mt-3 text-xs font-medium text-amber-800">Observación de mercado; no es un precio en tiempo real.</p>
    </section>
  );
}

function PriceCard({
  title,
  value,
  unit,
  icon,
  color,
}: {
  title: string;
  value: string;
  unit: string;
  icon: ReactNode;
  color: "green" | "amber";
}) {
  const palette = color === "green"
    ? "bg-green-50 text-[#1B5E20]"
    : "bg-amber-50 text-amber-700";

  return (
    <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-500">{title}</p>
        <div className={`rounded-xl p-2.5 ${palette}`}>{icon}</div>
      </div>
      <p className="mt-4 text-3xl font-bold text-slate-800">{value}</p>
      <p className="mt-1 text-sm text-slate-500">por {unit}</p>
      <p className="mt-3 text-xs font-medium text-slate-400">Observación de mercado</p>
    </article>
  );
}
