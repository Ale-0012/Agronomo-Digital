

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { products as localProducts, productCategories, type AgriculturalProduct } from "../data/products";
import { fetchMasterProducts } from "../services/productsService";

type CatalogSource = "api" | "fallback";

function getCatalogProductName(product: AgriculturalProduct) {
  return product.id === 8 ? "Plátano Maduro o Verde" : product.name;
}

const categoryIcons: Record<string, string> = {
  "Granos Básicos": "🌾",
  "Hortalizas y Frutas": "🍅",
  "Cultivos Tradicionales y Agroexportación": "☕",
  "Sector Lácteo y Ganadería": "🥛",
};

export default function ProductSelector() {
  const [products, setProducts] = useState(localProducts);
  const [catalogSource, setCatalogSource] = useState<CatalogSource>("fallback");
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [category, setCategory] = useState("Todas");
  const [search, setSearch] = useState("");
  const catalogProducts = useMemo(
    () => products.filter((product) => product.id === 8),
    [products],
  );

  useEffect(() => {
    const controller = new AbortController();

    fetchMasterProducts(controller.signal)
      .then((apiProducts) => {
        setProducts(apiProducts);
        setCatalogSource("api");
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setProducts(localProducts);
        setCatalogSource("fallback");
        console.error("No se pudo actualizar el catálogo de productos.", error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCatalogLoading(false);
      });

    return () => controller.abort();
  }, []);

  const filteredProducts = useMemo(() => {
    return catalogProducts.filter((product) => {
      const matchesCategory =
        category === "Todas" || product.category === category;

      const matchesSearch = getCatalogProductName(product)
        .toLowerCase()
        .includes(search.trim().toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [category, search]);

  return (
    <section className="catalog">
      <header className="catalog-header">
        <div>
          <span className="catalog-eyebrow">
            AGRÓNOMODIGITAL
          </span>
          <h1>Catálogo de productos 🌱</h1>
          <p>
            Encuentra tus productos agrícolas y explora
            las opciones para comercializarlos.
          </p>
        </div>

        <span className="catalog-count">
          {catalogProducts.length} productos
        </span>
      </header>

      <p className="text-sm text-slate-500" role="status" aria-live="polite">
        {catalogLoading
          ? "Cargando productos…"
          : catalogSource === "api"
            ? `${products.length} productos disponibles.`
            : "Catálogo de productos disponible."}
      </p>

      <input
        className="catalog-search"
        type="search"
        placeholder="Buscar maíz, frijol, miel..."
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        aria-label="Buscar productos"
      />

      <nav className="catalog-categories">
        <button
          type="button"
          className={category === "Todas" ? "active" : ""}
          onClick={() => setCategory("Todas")}
        >
          Todos
        </button>

        {productCategories.map((item) => (
          <button
            type="button"
            key={item}
            className={category === item ? "active" : ""}
            onClick={() => setCategory(item)}
          >
            {categoryIcons[item]} {item}
          </button>
        ))}
      </nav>

      <div className="catalog-grid">
      {filteredProducts.map((product) => (
        (() => {
          const productName = getCatalogProductName(product);
          return (
          <article className="product-card" key={product.id}>
            <div className="product-icon">
  {product.image ? (
    <img
      src={product.image}
      alt={productName}
      className="product-image"
      loading="lazy"
    />
  ) : (
    categoryIcons[product.category]
  )}
</div>

            <span className="product-category">
              {product.category}
            </span>

            <h2>{productName}</h2>
            <p>{product.description}</p>

            <div className="product-footer">
              <span>{product.unit}</span>
              <Link to={`/catalogo/productos/${product.id}`}>
                Ver detalles
              </Link>
            </div>
          </article>
          );
        })()
      ))}
      </div>

      {filteredProducts.length === 0 && (
        <p className="catalog-empty">
          No encontramos productos con esa búsqueda.
        </p>
      )}

    </section>
  );
}
