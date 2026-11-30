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

function createLocalSession(username: string): LoginResponse {
  const session = { token: `local-${crypto.randomUUID()}`, usuario: username };
  saveSession(session.token, session.usuario);
  return session;
}

function createLocalRegistration(input: { usuario: string }): RegisterResponse {
  createLocalSession(input.usuario);
  return { usuario: input.usuario, local: true };
}

function isAuthenticationServiceUnavailable(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (error instanceof DOMException && error.name === "AbortError") return true;
  if (!(error instanceof ApiError)) return false;
  return error.status < 400 || error.status === 404 || error.status === 405 || error.status === 408 || error.status >= 500;
}

export async function login(identifier: string, password: string): Promise<LoginResponse> {
  if (!isApiConfigured()) return createLocalSession(identifier);

  try {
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
  } catch (error) {
    if (isAuthenticationServiceUnavailable(error)) return createLocalSession(identifier);
    throw error;
  }
}

export async function register(input: {
  usuario: string;
  nombre: string;
  correo: string;
  contrasena: string;
}): Promise<RegisterResponse> {
  if (!isApiConfigured()) return createLocalRegistration(input);

  try {
    const response = await requestJson<unknown>("/registro", {
      method: "POST",
      body: input,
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
    if (isAuthenticationServiceUnavailable(error)) return createLocalRegistration(input);
    throw error;
  }
}
