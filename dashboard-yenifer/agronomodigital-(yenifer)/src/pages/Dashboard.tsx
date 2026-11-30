import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, DollarSign, Sprout, TrendingUp, Wallet } from "lucide-react";
import StatCard from "../components/StatCard";
import { products } from "../data/products";
import { COSTOS } from "../proyeccion/datosCosto";
import {
  averageQuotePrice,
  catalogReferenceQuotes,
  catalogReferenceTrend,
  fetchMarketPrices,
  latestQuotes,
  type MarketQuote,
} from "../services/marketPrices";
import { readFarmArea, subscribeFarmArea } from "../services/farmSettings";

const productionPlans: Record<number, { costKey: string; quantity: number; unit: "quintal" | "libra" | "botella" | "caja" | "ciento" | "tonelada" | "carton"; perManzana?: boolean; daily?: boolean }> = {
  1: { costKey: "maiz", quantity: 70.81, unit: "quintal", perManzana: true },
  2: { costKey: "maiz", quantity: 70.81, unit: "quintal", perManzana: true },
  3: { costKey: "frijol", quantity: 17.72, unit: "quintal", perManzana: true },
  4: { costKey: "arroz", quantity: 168.64, unit: "quintal", perManzana: true },
  5: { costKey: "tomate", quantity: 1200, unit: "caja", perManzana: true },
  6: { costKey: "chile", quantity: 900, unit: "caja", perManzana: true },
  7: { costKey: "loroco", quantity: 5500, unit: "libra", perManzana: true },
  8: { costKey: "platano", quantity: 418.18, unit: "ciento", perManzana: true },
  9: { costKey: "naranja", quantity: 150, unit: "ciento", perManzana: true },
  10: { costKey: "cafe", quantity: 60, unit: "quintal", perManzana: true },
  11: { costKey: "cana", quantity: 64, unit: "tonelada", perManzana: true },
  12: { costKey: "sorgo", quantity: 25.74, unit: "quintal", perManzana: true },
  13: { costKey: "quesillo", quantity: 5, unit: "libra" },
  14: { costKey: "queso", quantity: 5, unit: "libra" },
  15: { costKey: "leche", quantity: 100, unit: "botella", daily: true },
};

function productionCost(costKey: string, quantity: number): number | null {
  const cost = COSTOS[costKey];
  if (!cost) return null;
  const round = (value: number) => Math.round((value + 1e-9) * 100) / 100;
  const direct = cost.directo ?? round(cost.secciones.reduce((sum, section) => sum + section.subtotal, 0));
  const admin = round(direct * cost.admin / 100);
  const unforeseen = round(direct * cost.imprev / 100);
  const interest = round(direct * cost.interes / 100);
  const perCycle = cost.total ?? round(direct + admin + unforeseen + interest + cost.alquiler);
  return round(perCycle * quantity);
}

function priceMultiplier(unit: string, target: "quintal" | "ciento" | "libra" | "botella" | "caja" | "tonelada" | "carton"): number | null {
  const normalized = unit.toLocaleLowerCase("es").replace(/\s+/g, " ");
  if (target === "quintal") {
    if (normalized.includes("quintal")) return 1;
    if (/\bkg\b|kilogram/.test(normalized)) return 45.3592;
    if (/\b(lb|libra)s?\b/.test(normalized)) return 100;
  }
  if (target === "ciento" && normalized.includes("ciento")) return 1;
  if (target === "libra" && (/libra|\blb\b/.test(normalized))) return 1;
  if (target === "botella" && normalized.includes("botella")) return 1;
  if (target === "caja" && (normalized.includes("caja") || normalized.includes("jaba"))) return 1;
  if (target === "tonelada") {
    if (normalized.includes("tonelada")) return 1;
    if (/\b(lb|libra)s?\b/.test(normalized)) return 2204.62262;
  }
  if (target === "carton" && normalized.includes("carton")) return 1;
  return null;
}

function moneyRange(values: number[]): string {
  const format = (value: number) => `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const low = Math.min(...values);
  const high = Math.max(...values);
  return low === high
    ? format(low)
    : `${format(low)}–${format(high)}`;
}

function unitLabel(unit: string, quantity: number): string {
  if (quantity === 1) return unit;
  const plurals: Record<string, string> = {
    quintal: "quintales",
    libra: "libras",
    botella: "botellas",
    caja: "cajas",
    ciento: "cientos",
    tonelada: "toneladas",
    carton: "cartones",
  };
  return plurals[unit] ?? unit;
}

function Dashboard() {
  const [selectedId, setSelectedId] = useState(products[0]?.id ?? 1);
  const [quotes, setQuotes] = useState<MarketQuote[]>([]);
  const [marketError, setMarketError] = useState("");
  const [farmArea, setFarmArea] = useState(readFarmArea);
  useEffect(() => subscribeFarmArea((area) => {
    console.info("[AgrónomoDigital] Dashboard recibió actualización del terreno.", { manzanas: area });
    setFarmArea(area);
  }), []);
  useEffect(() => {
    const controller = new AbortController();
    fetchMarketPrices(controller.signal).then(setQuotes).catch((error: unknown) => {
      if (!controller.signal.aborted) setMarketError(error instanceof Error ? error.message : "No se pudieron consultar precios.");
    });
    return () => controller.abort();
  }, []);
  const selectedProduct = products.find((product) => product.id === selectedId) ?? products[0];
  const reportedWholesale = latestQuotes(quotes, selectedProduct.id, "Wholesale");
  const reportedRetail = latestQuotes(quotes, selectedProduct.id, "Retail");
  const currentQuotes = reportedWholesale.length ? reportedWholesale : catalogReferenceQuotes(selectedProduct.id, "Wholesale");
  const retailQuotes = reportedRetail.length ? reportedRetail : catalogReferenceQuotes(selectedProduct.id, "Retail");
  const marketQuotes = currentQuotes;
  const plan = productionPlans[selectedProduct.id];
  const quantity = plan ? plan.quantity * (plan.perManzana ? farmArea : 1) : 0;
  const compatible = (candidateQuotes: MarketQuote[]) => plan ? candidateQuotes.flatMap((quote) => {
    const multiplier = priceMultiplier(quote.unit, plan.unit);
    return multiplier === null ? [] : [quote.usd_price * multiplier * quantity];
  }) : [];
  const wholesaleIncome = compatible(currentQuotes);
  const retailIncome = compatible(retailQuotes);
  const incomeRange = wholesaleIncome.length ? wholesaleIncome : retailIncome;
  const income = incomeRange.length ? [Math.min(...incomeRange), Math.max(...incomeRange)] : null;
  const costs = plan
    ? productionCost(plan.costKey, plan.perManzana ? farmArea : quantity)
    : null;
  const profit = income && costs !== null
    ? [income[0] - costs, income[1] - costs]
    : null;
  const quoteDate = marketQuotes[0]?.price_date;
  const currentPrice = averageQuotePrice(marketQuotes);
  const selectedPrice = currentPrice === undefined
    ? "$0.00"
    : `$${currentPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const trendUnit = currentQuotes[0]?.unit;
  const productQuotes = quotes.filter((quote) => quote.product_dashboard_id === selectedProduct.id && quote.price_type === "Wholesale");
  const byDate = new Map<string, number[]>();
  productQuotes.filter((quote) => !quote.is_fallback && (!trendUnit || quote.unit === trendUnit)).forEach((quote) => {
    const values = byDate.get(quote.price_date) ?? [];
    values.push(quote.usd_price);
    byDate.set(quote.price_date, values);
  });
  const observedPriceData = Array.from(byDate, ([date, values]) => ({
    day: date,
    price: values.reduce((sum, value) => sum + value, 0) / values.length,
  })).sort((a, b) => a.day.localeCompare(b.day)).slice(-7);
  const priceData = observedPriceData.length >= 2
    ? observedPriceData
    : catalogReferenceTrend(selectedProduct.id, "Wholesale", currentPrice).map(({ period, price }) => ({ day: period, price }));
  const minPrice = Math.min(...priceData.map((item) => item.price));
  const maxPrice = Math.max(...priceData.map((item) => item.price));

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <section>
        <p className="text-sm font-medium text-[#1B5E20]">Resumen agrícola</p>
        <div className="mt-1 flex flex-col justify-between gap-3 md:flex-row md:items-end">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 md:text-3xl">Tu actividad agrícola</h1>
            <p className="mt-1 text-sm text-slate-500">
              Consulta tus costos, precios de mercado y oportunidades de venta.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-white px-4 py-2 shadow-sm ring-1 ring-slate-100">
            <Sprout size={18} className="shrink-0 text-[#1B5E20]" />
            <select
              className="max-w-48 bg-transparent text-sm font-medium text-slate-600 outline-none"
              value={selectedProduct.id}
              onChange={(event) => setSelectedId(Number(event.target.value))}
              aria-label="Seleccionar producto del Dashboard"
            >
              {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
            </select>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Ingresos estimados" value={income ? moneyRange(income) : "$0"} description={plan ? plan.perManzana ? `${Math.round(farmArea).toLocaleString("es-SV")} ${Math.round(farmArea) === 1 ? "manzana" : "manzanas"} · ${Math.round(quantity).toLocaleString("es-SV")} ${unitLabel(plan.unit, Math.round(quantity))}` : plan.daily ? `Proyección diaria · ${Math.round(quantity).toLocaleString("es-SV")} ${unitLabel(plan.unit, Math.round(quantity))}` : `Lote de ${Math.round(quantity).toLocaleString("es-SV")} ${unitLabel(plan.unit, Math.round(quantity))}` : "Rendimiento comercial disponible"} icon={DollarSign} iconColor="#1B5E20" />
        <StatCard title="Costos acumulados" value={costs === null ? "$0" : moneyRange([costs])} description={plan ? plan.perManzana ? `Costo por ${Math.round(farmArea).toLocaleString("es-SV")} ${Math.round(farmArea) === 1 ? "manzana" : "manzanas"} según Proyección` : plan.daily ? `Costo diario de ${Math.round(quantity).toLocaleString("es-SV")} ${unitLabel(plan.unit, Math.round(quantity))}` : `Costo del lote de ${Math.round(quantity).toLocaleString("es-SV")} ${unitLabel(plan.unit, Math.round(quantity))}` : "Costo del modelo disponible"} icon={Wallet} iconColor="#D97706" />
        <StatCard title="Ganancia estimada" value={profit ? moneyRange(profit) : "$0"} description={plan?.daily ? "Margen neto diario" : plan?.perManzana ? "Ganancia estimada por manzana" : plan ? `Ganancia estimada por lote de ${Math.round(quantity).toLocaleString("es-SV")} ${unitLabel(plan.unit, Math.round(quantity))}` : "Ganancia estimada"} icon={TrendingUp} iconColor="#0284C7" />
        <StatCard title="Precio de mercado" value={selectedPrice} description={marketQuotes.some((quote) => quote.is_fallback) ? `Referencia ${quoteDate} · ${marketQuotes[0]?.unit}` : marketQuotes.length ? `Observación ${quoteDate} · ${marketQuotes[0].unit}` : "Sin observación publicada para este producto"} icon={Sprout} iconColor="#1B5E20" />
      </section>

      <section className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-slate-100 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-800">Tendencia del precio</h2>
              <p className="text-sm text-slate-400">{selectedProduct.name} · {observedPriceData.length >= 2 ? "últimas observaciones reportadas" : "serie basada en el precio vigente"}</p>
            </div>
            <span className="rounded-lg bg-green-50 px-3 py-2 text-sm font-semibold text-[#1B5E20]">{observedPriceData.length >= 2 ? "Observaciones reportadas" : "Serie de referencia"}</span>
          </div>
          <div className="mt-6 h-64 w-full min-w-0 max-w-full overflow-hidden">
            {priceData.length ? <div className="flex h-full w-full min-w-0 items-end gap-0.5 sm:gap-4">
              {priceData.map((item) => {
                const spread = maxPrice - minPrice;
                const height = `${spread === 0 ? 65 : Math.max(12, 28 + ((item.price - minPrice) / spread) * 68)}%`;
                return (
                  <div key={item.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                    <span className="w-full min-w-0 break-all text-center text-[9px] leading-tight font-medium text-slate-500 sm:text-xs">${item.price.toFixed(2)}</span>
                    <div className="flex h-full w-full items-end">
                      <div className="w-full rounded-t-lg bg-[#1B5E20] transition hover:bg-[#D97706]" style={{ height }} />
                    </div>
                    <span className="min-w-0 break-all text-center text-[9px] leading-none text-slate-400 sm:text-xs">{item.day.slice(5)}</span>
                  </div>
                );
              })}
            </div> : <p className="flex h-full items-center justify-center text-sm text-slate-500">{marketError || "La fuente disponible tiene una sola fecha; se necesita más historial para graficar tendencia."}</p>}
          </div>
        </div>

        <div className="rounded-2xl bg-[#1B5E20] p-6 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-white/70">Precio de referencia más reciente</p>
              <h2 className="mt-2 text-4xl font-bold">{selectedPrice}</h2>
              <p className="mt-1 text-sm text-white/70">por {marketQuotes[0]?.unit ?? selectedProduct.unit}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10"><Sprout size={25} /></div>
          </div>
          <div className="mt-8 rounded-xl bg-white/10 p-4">
            <div className="flex items-center gap-2"><ArrowUpRight size={18} /><span className="text-sm font-semibold">Precio disponible</span></div>
            <p className="mt-2 text-xs leading-5 text-white/70">
              {marketQuotes.some((quote) => quote.is_fallback)
                ? `Rango de referencia disponible · ${quoteDate}.`
                : marketQuotes.length
                  ? `Observación ${quoteDate} · ${new Set(marketQuotes.map((quote) => quote.market)).size} mercados reportados.`
                  : marketError || "No se recibió información del servicio de precios."}
            </p>
          </div>
          <Link to={`/precios?producto=${selectedProduct.id}`} className="mt-5 block w-full rounded-xl bg-white py-3 text-center text-sm font-bold text-[#1B5E20] transition hover:bg-slate-100">
            Ver mercado
          </Link>
        </div>
      </section>

      <section className="rounded-2xl border border-orange-100 bg-orange-50 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D97706] text-white"><TrendingUp size={22} /></div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#D97706]">Recomendación AgrónomoDigital</p>
            <h3 className="mt-1 text-lg font-bold text-slate-800">Consulta las observaciones disponibles del mercado.</h3>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
              {marketError || "Cada observación conserva su fuente, fecha, mercado y unidad. Los ingresos son brutos; el margen solo se calcula cuando hay rendimiento y costos comparables."}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
