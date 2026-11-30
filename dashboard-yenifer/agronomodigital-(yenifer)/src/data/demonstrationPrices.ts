export type DemonstrationPrice = {
  wholesale: number;
  wholesaleHigh?: number;
  retail: number;
  retailHigh?: number;
  retailUnit: string;
};

export const sugarExportReference = {
  product: "Azúcar procesada",
  low: 482,
  high: 570,
  unit: "Tonelada métrica",
  sources: [
    { name: "Portal de Transparencia CONSAA", url: "https://www.transparencia.gob.sv/institutions/consaa" },
    { name: "Base de Comercio Exterior BCR", url: "https://www.bcr.gob.sv/comex/bd_comercio.php" },
  ],
};

// Valores ilustrativos por producto. No representan cotizaciones de mercado.
export const demonstrationPrices: Record<number, DemonstrationPrice> = {
  1: { wholesale: 23, retail: 0.35, retailUnit: "Libra" },
  2: { wholesale: 21.5, retail: 0.32, retailUnit: "Libra" },
  3: { wholesale: 88, retail: 1.15, retailUnit: "Libra" },
  4: { wholesale: 45, retail: 0.65, retailUnit: "Libra" },
  5: { wholesale: 18, retail: 0.55, retailUnit: "Libra" },
  6: { wholesale: 16, retail: 0.15, retailUnit: "Unidad" },
  7: { wholesale: 1.50, wholesaleHigh: 2.00, retail: 1.50, retailHigh: 2.00, retailUnit: "Libra" },
  8: { wholesale: 14, retail: 0.25, retailUnit: "Unidad" },
  9: { wholesale: 14, retail: 0.15, retailUnit: "Unidad" },
  10: { wholesale: 275.25, retail: 2.75, retailUnit: "Libra" },
  11: { wholesale: 45, retail: 0.50, retailHigh: 0.75, retailUnit: "Libra" },
  12: { wholesale: 18.5, retail: 0.30, retailUnit: "Libra" },
  13: { wholesale: 1.75, retail: 2.20, retailUnit: "Libra" },
  14: { wholesale: 3.10, retail: 4.25, retailUnit: "Libra" },
  15: { wholesale: 0.50, retail: 0.65, retailUnit: "Botella" },
};
