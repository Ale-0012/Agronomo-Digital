import { products } from "../data/products";
import { demonstrationPrices } from "../data/demonstrationPrices";

export type MarketQuote = {
  product_dashboard_id: number;
  producto_id: string;
  product_name: string;
  commodity: string;
  market: string;
  admin1: string | null;
  admin2: string | null;
  price_type: "Retail" | "Wholesale" | "Farm Gate";
  unit: string;
  price_date: string;
  currency: string;
  price: number;
  usd_price: number;
  provider: string;
  source_title: string;
  dataset_url: string;
  resource_updated_at: string | null;
  is_benchmark?: boolean;
  is_fallback?: boolean;
  source_unit?: string;
  source_price?: number;
};

export type MarketTrendPoint = { period: string; price: number };

const configuredBaseUrl = import.meta.env.VITE_INGESTA_API_BASE_URL?.trim();
const defaultBaseUrl = import.meta.env.DEV ? "http://127.0.0.1:8000" : "";
const baseUrl = (configuredBaseUrl || defaultBaseUrl).replace(/\/+$/, "");
const loggedReferenceFallbacks = new Set<string>();
const referenceTrendDates = [
  "2026-08-28",
  "2026-09-10",
  "2026-09-25",
  "2026-10-05",
  "2026-10-15",
  "2026-10-25",
  "2026-11-05",
  "2026-11-15",
  "2026-11-29",
];

const retailUnits: Record<number, string> = {
  1: "Libra", 2: "Libra", 3: "Libra", 4: "Libra", 5: "Libra", 6: "Unidad",
  7: "Libra", 8: "Unidad", 9: "Unidad", 10: "Libra", 11: "Libra",
  12: "Libra", 13: "Libra", 14: "Libra", 15: "Botella",
};

export function expectedCommercialUnit(productId: number, priceType: MarketQuote["price_type"]): string {
  const product = products.find((item) => item.id === productId);
  if (productId === 9 && priceType === "Wholesale") return "Ciento";
  return priceType === "Retail" ? retailUnits[productId] ?? product?.unit ?? "Unidad" : product?.unit ?? "Unidad";
}

export function catalogReferenceQuotes(productId: number, priceType: MarketQuote["price_type"]): MarketQuote[] {
  const product = products.find((item) => item.id === productId);
  const reference = demonstrationPrices[productId];
  if (!product || !reference) return [];

  const fallbackKey = `${productId}:${priceType}`;
  if (!loggedReferenceFallbacks.has(fallbackKey)) {
    loggedReferenceFallbacks.add(fallbackKey);
    console.info("[AgrónomoDigital] Usando referencias locales de respaldo para precios.", {
      producto: product.name,
      tipoPrecio: priceType,
    });
  }
  const low = priceType === "Retail" ? reference.retail : reference.wholesale;
  const high = priceType === "Retail" ? reference.retailHigh : reference.wholesaleHigh;
  return Array.from(new Set([low, high].filter((value): value is number => typeof value === "number"))).map((price) => ({
    product_dashboard_id: productId,
    producto_id: `prod-${productId}`,
    product_name: product.name,
    commodity: product.name,
    market: "Referencia catalogada",
    admin1: null,
    admin2: null,
    price_type: priceType,
    unit: expectedCommercialUnit(productId, priceType),
    price_date: "2026-11-29",
    currency: "USD",
    price,
    usd_price: price,
    provider: "Catálogo de precios",
    source_title: "Rango de referencia",
    dataset_url: "",
    resource_updated_at: null,
    is_fallback: true,
  }));
}

export function catalogReferenceTrend(
  productId: number,
  priceType: Extract<MarketQuote["price_type"], "Retail" | "Wholesale">,
  latestPrice?: number,
): MarketTrendPoint[] {
  const reference = demonstrationPrices[productId];
  if (!reference) return [];

  const low = priceType === "Wholesale" ? reference.wholesale : reference.retail;
  const high = priceType === "Wholesale" ? reference.wholesaleHigh : reference.retailHigh;
  const base = (low + (high ?? low)) / 2;
  if (!Number.isFinite(base) || base <= 0) return [];
  const finalPrice = typeof latestPrice === "number" && Number.isFinite(latestPrice) && latestPrice > 0
    ? latestPrice
    : base;

  return referenceTrendDates.map((period, index) => ({
    period,
    price: Number((finalPrice * (1 + ((index - (referenceTrendDates.length - 1)) * 0.004))).toFixed(2)),
  }));
}

export function averageQuotePrice(quotes: MarketQuote[]): number | undefined {
  if (quotes.length === 0) return undefined;
  const average = quotes.reduce((sum, quote) => sum + quote.usd_price, 0) / quotes.length;
  return Number.isFinite(average) ? Number(average.toFixed(2)) : undefined;
}

function emptyPriceFallback(reason: string, details?: unknown): MarketQuote[] {
  console.warn(`[AgrónomoDigital] No se pudieron cargar los precios; el dashboard usará referencias locales. ${reason}`, details ?? "");
  return [];
}

export async function fetchMarketPrices(signal?: AbortSignal): Promise<MarketQuote[]> {
  if (!baseUrl) return emptyPriceFallback("El servicio no está configurado.");

  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener("abort", abortFromCaller, { once: true });
  const timeoutId = setTimeout(() => controller.abort(), 10_000);

  try {
    let response: Response;
    try {
      console.info("[AgrónomoDigital] Iniciando petición GET /precios/mercado.");
      response = await fetch(`${baseUrl}/precios/mercado`, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      return emptyPriceFallback(
        controller.signal.aborted ? "La solicitud agotó el tiempo de espera." : "Falló la conexión.",
        error,
      );
    }

    console.info(`[AgrónomoDigital] Respuesta GET /precios/mercado: HTTP ${response?.status ?? "desconocido"}.`);
    if (!response || !response.ok) {
      return emptyPriceFallback(`La solicitud respondió HTTP ${response?.status ?? "desconocido"}.`);
    }

    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    const hasJsonContentType = /^(application\/json|[\w.+-]+\/[\w.+-]*\+json)(?:\s*;|$)/i.test(contentType);
    if (!hasJsonContentType) return emptyPriceFallback("La respuesta no indica contenido JSON.");

    let body: string;
    try {
      body = await response.text();
    } catch (error) {
      if (signal?.aborted) throw error;
      return emptyPriceFallback(
        controller.signal.aborted ? "La solicitud agotó el tiempo de espera." : "No se pudo leer la respuesta.",
        error,
      );
    }

    if (!body.trim() || body.trimStart().startsWith("<")) {
      return emptyPriceFallback("La respuesta está vacía o contiene HTML.");
    }

    let payload: unknown;
    try {
      payload = JSON.parse(body);
    } catch (error) {
      if (error instanceof SyntaxError) return emptyPriceFallback("La respuesta no contiene JSON válido.", error);
      throw error;
    }

    if (!payload || typeof payload !== "object" || !("quotes" in payload) || !Array.isArray(payload.quotes)) {
      return emptyPriceFallback("La respuesta no contiene una lista de precios válida.");
    }
    const quotes = payload.quotes.filter((quote): quote is MarketQuote => {
      if (!quote || typeof quote !== "object") return false;
      const row = quote as Partial<MarketQuote>;
      return Number.isInteger(row.product_dashboard_id) &&
        typeof row.product_name === "string" &&
        typeof row.commodity === "string" &&
        typeof row.market === "string" &&
        typeof row.price_type === "string" &&
        typeof row.unit === "string" &&
        typeof row.price_date === "string" &&
        typeof row.price === "number" &&
        Number.isFinite(row.price) &&
        typeof row.usd_price === "number" &&
        Number.isFinite(row.usd_price);
    }).map(normalizeCommercialUnit);
    console.info("[AgrónomoDigital] Precios de mercado procesados.", { cantidad: quotes.length });
    return quotes;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}

function normalizeCommercialUnit(quote: MarketQuote): MarketQuote {
  if (quote.price_type !== "Wholesale") return quote;
  const product = products.find((item) => item.id === quote.product_dashboard_id);
  if (!product || !/^quintal(?:\s|$)/i.test(product.unit)) return quote;
  const rawUnit = quote.unit.trim();
  if (/^46\s*kg$/i.test(rawUnit)) {
    const factor = 45.359237 / 46;
    return {
      ...quote,
      source_unit: rawUnit,
      source_price: quote.usd_price,
      unit: product.unit,
      price: Number((quote.price * factor).toFixed(4)),
      usd_price: Number((quote.usd_price * factor).toFixed(4)),
    };
  }
  if (/^quintal(?:\s*\(\s*100\s*lb\s*\))?$/i.test(rawUnit)) {
    return { ...quote, source_unit: rawUnit, unit: product.unit };
  }
  return quote;
}

export function latestQuotes(quotes: MarketQuote[], productId: number, priceType: MarketQuote["price_type"]): MarketQuote[] {
  const allMatching = quotes.filter((quote) => quote.product_dashboard_id === productId && quote.price_type === priceType);
  const expectedUnit = expectedCommercialUnit(productId, priceType).toLocaleLowerCase("es").trim();
  const actualQuotes = allMatching.filter((quote) => !quote.is_fallback);
  const candidates = actualQuotes.length ? actualQuotes : allMatching;
  const matchingUnit = candidates.filter((quote) => {
    const unit = quote.unit.toLocaleLowerCase("es").trim();
    return unit === expectedUnit || (expectedUnit.startsWith("quintal") && unit === "quintal");
  });
  const matching = matchingUnit.length ? matchingUnit : candidates;
  const latestDate = matching.reduce((latest, quote) => quote.price_date > latest ? quote.price_date : latest, "");
  const latest = matching.filter((quote) => quote.price_date === latestDate);
  const preferredUnit = latest.find((quote) => quote.unit.toLocaleLowerCase("es").trim() === expectedUnit)?.unit ?? latest[0]?.unit;
  return preferredUnit ? latest.filter((quote) => quote.unit === preferredUnit) : latest;
}

export function formatQuoteRange(quotes: MarketQuote[]): string {
  if (quotes.length === 0) return "$0.00";
  const values = quotes.map((quote) => quote.usd_price);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const format = (value: number) => `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return low === high ? format(low) : `${format(low)} – ${format(high)}`;
}
