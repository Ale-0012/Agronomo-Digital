import { expireSession, getAccessToken } from "./session";

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const defaultBaseUrl = import.meta.env.DEV ? "http://localhost:3003" : "";
const API_BASE_URL = (configuredBaseUrl || defaultBaseUrl).replace(/\/+$/, "");

export function isApiConfigured(): boolean {
  return Boolean(API_BASE_URL);
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type RequestOptions = {
  method?: "GET" | "POST";
  body?: unknown;
  authenticated?: boolean;
  signal?: AbortSignal;
};

const REQUEST_TIMEOUT_MS = 10_000;

function isJsonContentType(contentType: string): boolean {
  return /^(application\/json|[\w.+-]+\/[\w.+-]*\+json)(?:\s*;|$)/i.test(contentType);
}

async function readJsonResponse(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (!isJsonContentType(contentType)) {
    throw new ApiError(response.status, "La respuesta no contiene JSON.");
  }

  const body = await response.text();
  const normalizedBody = body.replace(/^\uFEFF/, "").trimStart();
  if (!normalizedBody || normalizedBody.startsWith("<")) {
    throw new ApiError(response.status, "La respuesta está vacía o contiene HTML.");
  }

  try {
    return JSON.parse(body) as unknown;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new ApiError(response.status, "La respuesta no contiene JSON válido.");
    }
    throw error;
  }
}

export async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!isApiConfigured()) throw new ApiError(503, "El servicio no está configurado.");

  const headers = new Headers({ Accept: "application/json" });
  if (options.body !== undefined) headers.set("Content-Type", "application/json");

  if (options.authenticated) {
    const token = getAccessToken();
    if (!token) {
      console.warn(`[AgrónomoDigital] ${options.method ?? "GET"} ${path}: no hay sesión activa; se requiere autenticación.`);
      expireSession();
      throw new ApiError(401, "La sesión no está activa. Inicia sesión nuevamente.");
    }
    headers.set("Authorization", `Bearer ${token}`);
  }

  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  else options.signal?.addEventListener("abort", abortFromCaller, { once: true });
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let response: Response;
    try {
      console.info(`[AgrónomoDigital] Iniciando petición ${options.method ?? "GET"} ${path}.`);
      response = await fetch(`${API_BASE_URL}${path}`, {
        method: options.method ?? "GET",
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });
    } catch (error) {
      if (options.signal?.aborted) throw error;
      if (controller.signal.aborted) throw new ApiError(408, "La solicitud agotó el tiempo de espera.");
      throw error;
    }

    if (!response) throw new ApiError(502, "No se recibió una respuesta.");
    console.info(`[AgrónomoDigital] Respuesta ${options.method ?? "GET"} ${path}: HTTP ${response.status}.`);
    if (!response.ok) {
      if (response.status === 401) {
        console.warn(`[AgrónomoDigital] ${options.method ?? "GET"} ${path}: sesión expirada (HTTP 401).`);
        if (options.authenticated) expireSession();
      }
      throw new ApiError(response.status, `No se pudo completar la solicitud (HTTP ${response.status}).`);
    }

    try {
      return await readJsonResponse(response) as T;
    } catch (error) {
      if (options.signal?.aborted) throw error;
      if (controller.signal.aborted && !(error instanceof ApiError)) {
        throw new ApiError(408, "La solicitud agotó el tiempo de espera.");
      }
      throw error;
    }
  } finally {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener("abort", abortFromCaller);
  }
}

export async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  return requestJson<T>(path, { signal });
}
