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
  window.dispatchEvent(new CustomEvent(AREA_EVENT, { detail: area }));
}

export function subscribeFarmArea(onChange: (area: number) => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const update = (event: Event) => {
    const detail = (event as CustomEvent<number>).detail;
    onChange(typeof detail === "number" ? detail : readFarmArea());
  };
  window.addEventListener(AREA_EVENT, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(AREA_EVENT, update);
    window.removeEventListener("storage", update);
  };
}
