

export type ProductCategory =
  | "Granos Básicos"
  | "Hortalizas y Frutas"
  | "Cultivos Tradicionales y Agroexportación"
  | "Sector Lácteo y Ganadería";

export type AgriculturalProduct = {
  id: number;
  /** Clave estable emitida por el backend; null en el respaldo local. */
  backendProductId?: string | null;
  /** ID interno necesario para consultar recetas y crear estimaciones en el backend. */
  backendInternalId?: number;
  /** Datos canónicos del backend, conservados sin inferir equivalencias. */
  backendUnit?: string;
  backendCommercialUnits?: string[];
  backendProductType?: string;
  name: string;
  category: ProductCategory;
  unit: string;
  description: string;
  image: string;
  markets: string[];
  hasQualityDiscount: boolean;
};


export const productCategories: ProductCategory[] = [
  "Granos Básicos",
  "Hortalizas y Frutas",
  "Cultivos Tradicionales y Agroexportación",
  "Sector Lácteo y Ganadería",
];

export const products: AgriculturalProduct[] = [
  {
    id: 1,
    name: "Maíz Blanco",
    category: "Granos Básicos",
    unit: "Quintal (100 lb)",
    description: "Grano básico de consumo tradicional.",
   image: "/images/products/maiz-blanco.jpg",
    markets: ["Mercado Local", "Intermediario", "Agroindustria"],
    hasQualityDiscount: true,
  },
  {
    id: 2,
    name: "Maíz Amarillo",
    category: "Granos Básicos",
    unit: "Quintal (100 lb)",
    description: "Grano utilizado para consumo y agroindustria.",
    image: "/images/products/maiz-amarillo.jpg",
    markets: ["Mercado Local", "Intermediario", "Agroindustria"],
    hasQualityDiscount: true,
  },
  {
    id: 3,
    name: "Frijol Rojo / Seda",
    category: "Granos Básicos",
    unit: "Quintal (100 lb)",
    description: "Grano básico de alta importancia alimentaria.",
    image: "/images/products/frijol-rojo.jpg",
    markets: ["Mercado Local", "Intermediario", "Importación"],
    hasQualityDiscount: true,
  },
  {
    id: 4,
    name: "Arroz Blanco (Grano de Oro)",
    category: "Granos Básicos",
    unit: "Quintal (100 lb)",
    description: "Producto de consumo tradicional.",
    image: "/images/products/arroz-blanco.jpg",
    markets: ["Mercado Local", "Intermediario", "Importación"],
    hasQualityDiscount: true,
  },
  {
    id: 12,
    name: "Maicillo (Sorgo)",
    category: "Granos Básicos",
    unit: "Quintal (100 lb)",
    description: "Cultivo de grano básico adaptado a condiciones cálidas y secas; sus granos se utilizan para alimentación y otros productos agrícolas.",
    image: "/images/products/maicillo-sorgo.png",
    markets: ["Mercado Local", "Intermediario", "Agroindustria"],
    hasQualityDiscount: true,
  },
  {
    id: 5,
    name: "Tomate de Cocina",
    category: "Hortalizas y Frutas",
    unit: "Caja",
    description: "Hortaliza comercializada en mercados nacionales.",
    image: "/images/products/tomate.jpg",
    markets: ["Mercado Local", "Intermediario", "Importación"],
    hasQualityDiscount: true,
  },
  {
    id: 6,
    name: "Chile Verde Dulce",
    category: "Hortalizas y Frutas",
    unit: "Caja",
    description: "Hortaliza de uso frecuente en la cocina.",
    image: "/images/products/chile-verde.jpg",
    markets: ["Mercado Local", "Intermediario"],
    hasQualityDiscount: true,
  },
  {
    id: 7,
    name: "Loroco",
    category: "Hortalizas y Frutas",
    unit: "Libra",
    description: "Producto tradicional con potencial de exportación.",
    image: "/images/products/loroco.jpg",
    markets: ["Mercado Local", "Intermediario", "Exportación / Bolsa"],
    hasQualityDiscount: true,
  },
  {
    id: 8,
    name: "Plátano Maduro o Verde",
    category: "Hortalizas y Frutas",
    unit: "Ciento",
    description: "Productos agrícolas de comercialización local.",
    image: "/images/products/platano-guineos.jpg",
    markets: ["Mercado Local", "Intermediario", "Importación"],
    hasQualityDiscount: false,
  },
 
{
  id: 9,
  name: "Naranja",
  category: "Hortalizas y Frutas",
  unit: "Caja",
  description: "Fruta de temporada.",
  image: "/images/products/naranja.jpg",
  markets: ["Mercado Local", "Intermediario"],
  hasQualityDiscount: false,
},

  {
    id: 10,
    name: "Café Oro",
    category: "Cultivos Tradicionales y Agroexportación",
    unit: "Quintal (100 lb)",
    description: "Producto agrícola vinculado al mercado internacional.",
    image: "/images/products/cafe-oro.jpg",
    markets: ["Mercado Local", "Intermediario", "Exportación / Bolsa"],
    hasQualityDiscount: true,
  },
  {
    id: 11,
    name: "Caña de Azúcar",
    category: "Cultivos Tradicionales y Agroexportación",
    unit: "Tonelada",
    description: "Cultivo tradicional utilizado para la producción de azúcar y otros derivados.",
    image: "/images/products/cana-azucar.png",
    markets: ["Mercado Local", "Intermediario", "Exportación / Bolsa"],
    hasQualityDiscount: true,
  },
  {
    id: 13,
    name: "Quesillo (Especial Pupusero)",
    category: "Sector Lácteo y Ganadería",
    unit: "Libra",
    description: "Producto lácteo procesado.",
    image: "/images/products/quesillo.jpg",
    markets: ["Mercado Local", "Intermediario", "Importación"],
    hasQualityDiscount: false,
  },
  {
    id: 14,
    name: "Queso Duro Viejo / Malla",
    category: "Sector Lácteo y Ganadería",
    unit: "Libra",
    description: "Producto representativo del sector lácteo.",
    image: "/images/products/queso-duro.jpg",
    markets: ["Mercado Local", "Intermediario"],
    hasQualityDiscount: false,
  },
  {
    id: 15,
    name: "Leche Cruda",
    category: "Sector Lácteo y Ganadería",
    unit: "Botella",
    description: "Producto base de la actividad pecuaria.",
    image: "/images/products/leche-cruda.jpg",
    markets: ["Mercado Local", "Intermediario", "Agroindustria"],
    hasQualityDiscount: false,
  },
];
  
