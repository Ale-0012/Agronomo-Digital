import { ApiError, isApiConfigured, requestJson } from "./httpClient";
import { saveSession } from "./session";

type LoginResponse = {
  token: string;
  usuario: string;
};

type RegisterResponse = { id_usuario?: number; usuario: string; local?: boolean };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function createLocalRegistration(input: { usuario: string }): RegisterResponse {
  saveSession(`local-${crypto.randomUUID()}`, input.usuario);
  return { usuario: input.usuario, local: true };
}

function isRegistrationServiceUnavailable(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (error instanceof DOMException && error.name === "AbortError") return true;
  if (!(error instanceof ApiError)) return false;
  return error.status < 400 || error.status === 404 || error.status === 405 || error.status >= 500;
}

export async function login(identifier: string, password: string): Promise<LoginResponse> {
  const response = await requestJson<unknown>("/login", {
    method: "POST",
    body: { identificador: identifier, contrasena: password },
  });

  if (
    !isRecord(response) ||
    typeof response.token !== "string" ||
    !response.token.trim() ||
    !("usuario" in response) ||
    typeof response.usuario !== "string" ||
    !response.usuario.trim()
  ) {
    throw new ApiError(502, "No se pudo validar la sesión.");
  }

  const session = { token: response.token.trim(), usuario: response.usuario.trim() };
  saveSession(session.token, session.usuario);
  return session;
}

export async function register(input: {
  usuario: string;
  nombre: string;
  correo: string;
  contrasena: string;
}): Promise<RegisterResponse> {
  if (!isApiConfigured()) return createLocalRegistration(input);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await requestJson<unknown>("/registro", {
      method: "POST",
      body: input,
      signal: controller.signal,
    });
    if (
      !isRecord(response) ||
      typeof response.usuario !== "string" ||
      !response.usuario.trim() ||
      (response.id_usuario !== undefined &&
        (typeof response.id_usuario !== "number" || !Number.isFinite(response.id_usuario)))
    ) {
      throw new ApiError(502, "No se pudo confirmar el registro de la cuenta.");
    }
    return {
      id_usuario: typeof response.id_usuario === "number" ? response.id_usuario : undefined,
      usuario: response.usuario.trim(),
    };
  } catch (error) {
    if (isRegistrationServiceUnavailable(error)) return createLocalRegistration(input);
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}
