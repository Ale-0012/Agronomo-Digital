const TOKEN_KEY = "token";
const USER_KEY = "authUser";

export const SESSION_EXPIRED_EVENT = "agronomodigital:session-expired";
export const SESSION_CHANGED_EVENT = "agronomodigital:session-changed";

export function getAccessToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getSessionUser(): string | null {
  return window.localStorage.getItem(USER_KEY);
}

export function saveSession(token: string, username: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, username);
  console.info("[AgrónomoDigital] Sesión guardada.");
  window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
  console.info(`[AgrónomoDigital] Evento ${SESSION_CHANGED_EVENT} emitido.`);
}

export function clearSession(): void {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  console.info("[AgrónomoDigital] Sesión limpiada.");
  window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
  console.info(`[AgrónomoDigital] Evento ${SESSION_CHANGED_EVENT} emitido.`);
}

export function expireSession(): void {
  clearSession();
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  console.warn(`[AgrónomoDigital] Evento ${SESSION_EXPIRED_EVENT} emitido.`);
}
