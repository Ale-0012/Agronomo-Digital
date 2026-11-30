const AREA_KEY = "agronomodigital.terreno.manzanas";
const AREA_EVENT = "agronomodigital:terreno";

export function readFarmArea(): number {
  if (typeof window === "undefined") return 1;
  const raw = window.localStorage.getItem(AREA_KEY);
  const value = Number(raw);
  if (value === 2 || value === 3) {
    window.localStorage.setItem(AREA_KEY, "1");
    return 1;
  }
  return raw !== null && Number.isFinite(value) && value > 0 ? value : 1;
}

export function writeFarmArea(area: number): void {
  if (typeof window === "undefined" || !Number.isFinite(area) || area <= 0) return;
  window.localStorage.setItem(AREA_KEY, String(area));
  console.info("[AgrónomoDigital] Superficie del terreno guardada.", { manzanas: area });
  window.dispatchEvent(new CustomEvent(AREA_EVENT, { detail: area }));
  console.info(`[AgrónomoDigital] Evento ${AREA_EVENT} emitido.`, { manzanas: area });
}

export function subscribeFarmArea(onChange: (area: number) => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const update = (event: Event) => {
    const detail = (event as CustomEvent<number>).detail;
    const area = typeof detail === "number" ? detail : readFarmArea();
    console.info(`[AgrónomoDigital] Evento ${AREA_EVENT} recibido.`, { manzanas: area });
    onChange(area);
  };
  window.addEventListener(AREA_EVENT, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(AREA_EVENT, update);
    window.removeEventListener("storage", update);
  };
}
