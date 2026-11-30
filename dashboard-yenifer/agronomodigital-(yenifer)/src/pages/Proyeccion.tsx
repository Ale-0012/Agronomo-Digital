"use client";

import { useEffect, useRef, useState } from "react";

import { CATALOGO as CATALOGO_LOCAL, COSTOS } from "../proyeccion/datosCosto";
import { getMasterCatalog } from "../proyeccion/products";
import type { CatalogProduct } from "../proyeccion/productAdapter";

import DairyProjection from "../proyeccion/modules/lacteos";
import { readFarmArea, writeFarmArea } from "../services/farmSettings";

const CATEGORIAS = [

  "Todos",

  "Granos Básicos",

  "Hortalizas y Frutas",

  "Cultivos Tradicionales y Agroexportación",

  "Sector Lácteo y Ganadería",

];

const redondear = (n: number) =>

  Math.round((n + 1e-9) * 100) / 100;

const dinero = (n: number) =>

  "$" +

  n.toLocaleString("en-US", {

    minimumFractionDigits: 2,

    maximumFractionDigits: 2,

  });
  // Multiplicar las cantidades de las filas
const escalarCantidad = (valor: string, factor: number) => {

  if (factor === 1) return valor;

  if (factor === 0) return "0";

  const coincidencia = valor.match(/^([\d,]+(?:\.\d+)?)(.*)$/);

  if (!coincidencia) return valor;

  const numero = Number(coincidencia[1].replace(/,/g, ""));

  const unidad = coincidencia[2];

  if (Number.isNaN(numero)) return valor;

  return (

    (numero * factor).toLocaleString("en-US", {

      maximumFractionDigits: 2,

    }) + unidad

  );

};

export default function Proyeccion() {

  const [catalogo, setCatalogo] = useState<CatalogProduct[]>(CATALOGO_LOCAL);

  const [categoria, setCategoria] = useState("Todos");

  const [id, setId] = useState<string | null>(null);

  const [cantidadIngresada, setCantidadIngresada] = useState(() => String(readFarmArea()));
  const tablaCostosRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();

    getMasterCatalog(controller.signal)
      .then(setCatalogo)
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setCatalogo(CATALOGO_LOCAL);
        console.error("No se pudo actualizar el catálogo de productos.", error);
      });

    return () => controller.abort();
  }, []);
  // Cantidad ingresada
  const factorCantidad = Math.max(

    0,

    Number(cantidadIngresada) || 0

  );
  // Filtrar productos por categoría
  const productos = catalogo.filter(

    (p) => categoria === "Todos" || p.categoria === categoria

  );
  // Obtener producto y costo seleccionado
  const producto = catalogo.find((p) => p.id === id);

  const costo = producto?.costo

    ? COSTOS[producto.costo]

    : undefined;

  // Al seleccionar un producto, desplazar suavemente hasta su tabla de costos.
  useEffect(() => {
    if (id && costo) {
      tablaCostosRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [id, costo]);
  // Variables de cálculo originales
  let directoBase = 0;

  let adminBase = 0;

  let imprevBase = 0;

  let interesBase = 0;

  let totalBase = 0;
  // Calcular costos originales
  if (costo) {

    directoBase =

      costo.directo ??

      redondear(

        costo.secciones.reduce(

          (s, x) => s + x.subtotal,

          0

        )

      );

    adminBase = redondear(

      (directoBase * costo.admin) / 100

    );

    imprevBase = redondear(

      (directoBase * costo.imprev) / 100

    );

    interesBase = redondear(

      (directoBase * costo.interes) / 100

    );

    totalBase =

      costo.total ??

      redondear(

        directoBase +

          adminBase +

          imprevBase +

          interesBase +

          costo.alquiler

      );

  }
  // Multiplicar los costos por la cantidad ingresada
  const directo = redondear(directoBase * factorCantidad);

  const admin = redondear(adminBase * factorCantidad);

  const imprev = redondear(imprevBase * factorCantidad);

  const interes = redondear(interesBase * factorCantidad);

  const alquiler = redondear(

    (costo?.alquiler ?? 0) * factorCantidad

  );

  const total = redondear(totalBase * factorCantidad);
  // El resumen por terreno se muestra solo para costos agrícolas por manzana.
  const esCostoPorManzana =
    costo !== undefined &&
    (costo.tipoCosto === undefined || costo.tipoCosto === "agricola") &&
    (!costo.unidadReferencia ||
      costo.unidadReferencia.toLowerCase() === "manzana");
  // Resumen de costos
  const resumen: [string, number][] = [];

  if (costo) {

    resumen.push(["Costo directo", directo]);

    resumen.push([

      "Administración (" + costo.admin + "%)",

      admin,

    ]);

    resumen.push([

      "Imprevistos (" + costo.imprev + "%)",

      imprev,

    ]);

    resumen.push([

      "Intereses (" + costo.interes + "%)",

      interes,

    ]);

    resumen.push(["Alquiler de la tierra", alquiler]);

  }
  // Mostrar solamente los costos que aplican
  const resumenFiltrado = resumen.filter(

    ([, valor]) => valor !== 0

  );

  const esLacteo = producto?.categoria === "Sector Lácteo y Ganadería";
  // Unidad de referencia
  const unidadRef = costo?.unidadReferencia;
  const unidadRendimiento = costo?.unidadRendimiento ?? "qq";
  // Determinar la unidad que debe ingresar el usuario
  const unidadCantidad =

    costo?.tipoCosto === "procesamiento"

      ? unidadRef || "libra"

      : costo?.tipoCosto === "unitario"

        ? unidadRef || "botella"

        : "manzanas";
  // Descripción según el tipo de costo
  let descripcionCosto = "";

  if (costo) {

    if (costo.tipoCosto === "procesamiento") {

      descripcionCosto =

        "Costo de procesamiento por " + unidadRef + ".";

    } else if (costo.tipoCosto === "unitario") {

      descripcionCosto =

        "Costo de referencia por " + unidadRef + ".";

    } else if (costo.rendimiento > 0) {

      descripcionCosto =

        "Rendimiento: " +

        costo.rendimiento +

        ` ${unidadRendimiento} por manzana.`;

    } else if (unidadRef) {

      descripcionCosto =

        "Costo de referencia por " + unidadRef + ".";

    }

  }
  // Título del total según la unidad
  const tituloTotal = !costo

    ? ""

    : unidadRef

      ? "Total por " + unidadRef

      : "Total definitivo por manzana";

  return (

    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">

      {/* CATÁLOGO */}

      <div className="bg-white rounded-2xl shadow-sm p-6 sm:p-8">

        <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">

          Proyección de costos agrícolas

        </h2>

        <p className="text-gray-500 mt-2">

          Seleccione un producto para consultar su costo de

          producción, procesamiento o referencia según la

          unidad correspondiente.

        </p>

        {/* Categorías */}

        <div className="flex flex-wrap gap-2 mt-5">

          {CATEGORIAS.map((c) => (

            <button

              key={c}

              type="button"

              onClick={() => setCategoria(c)}

              className={

                "px-4 py-2 rounded-lg text-sm font-semibold transition " +

                (categoria === c

                  ? "bg-green-700 text-white"

                  : "bg-gray-100 text-gray-700 hover:bg-gray-200")

              }

            >

              {c}

            </button>

          ))}

        </div>

        {/* Productos */}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-5">

          {productos.map((p) => (

            <button

              key={p.id}

              type="button"

              onClick={() => {

                setId(p.id);
                const nextCost = p.costo ? COSTOS[p.costo] : undefined;
                const usesManzana = nextCost && nextCost.tipoCosto !== "unitario" && nextCost.tipoCosto !== "procesamiento" && (!nextCost.unidadReferencia || nextCost.unidadReferencia.toLowerCase() === "manzana");
                setCantidadIngresada(usesManzana ? String(readFarmArea()) : "1");

              }}

              className={

                "text-left rounded-xl border p-4 transition " +

                (id === p.id

                  ? "border-green-700 bg-green-50"

                  : "border-gray-200 hover:border-green-600")

              }

            >

              <span className="block text-xs font-semibold text-green-700">

                {p.categoria}

              </span>

              <span className="block font-semibold text-gray-800 mt-1">

                {p.nombre}

              </span>

              <span className="block text-sm text-gray-500 mt-1">

                {p.unidad}

              </span>

            </button>

          ))}

        </div>

      </div>

      {esLacteo && producto && <DairyProjection key={producto.id} productId={producto.id as "leche" | "quesillo" | "queso"} />}

      {producto && !esLacteo && costo && esCostoPorManzana && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <section className="bg-green-50 border border-green-200 rounded-xl p-5" aria-label="Datos del terreno">
          <h3 className="text-lg font-bold text-green-800 mb-3">Datos del terreno</h3>
          <label className="block text-sm font-semibold text-gray-700 mb-2" htmlFor="farm-area">Total del terreno (manzanas)</label>
          <input id="farm-area" type="number" min="0.01" step="0.01" value={cantidadIngresada}
            onChange={(event) => {
              const value = event.target.value;
              setCantidadIngresada(value);
              const area = Number(value);
              if (Number.isFinite(area) && area > 0) writeFarmArea(area);
            }}
            className="w-full sm:w-1/2 border border-gray-300 rounded-lg p-3 bg-white text-gray-800" placeholder="Ingrese la cantidad" />
          <p className="text-xs text-gray-500 mt-2">Esta superficie controla la proyección local y el resumen del Dashboard.</p>
        </section>
        </div>
      )}

      {/* AVISOS */}

      {producto && !costo && !esLacteo && (

        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl p-5 text-sm">

          {producto.pdf

            ? "Los costos de " +

              producto.nombre +

              " están en el informe del MAG y todavía no se cargan en la página."

            : "El informe del MAG no trae costos de " +

              producto.nombre +

              ", así que todavía no hay proyección para este producto."}

        </div>

      )}

      {/* TABLA DEL PRODUCTO */}

      {!esLacteo && producto && costo && (

        <div className="bg-white rounded-2xl shadow-sm p-6 sm:p-8">

          {/* DATOS DE TERRENO O PROCESAMIENTO */}

          {!esLacteo && !esCostoPorManzana && <div className="bg-green-50 border border-green-200 rounded-xl p-5 mb-6">

            <h3 className="text-lg font-bold text-green-800 mb-3">

              {costo.tipoCosto === "procesamiento"

                ? "Datos de procesamiento"

                : costo.tipoCosto === "unitario"

                  ? "Datos de producción"

                  : "Datos del terreno"}

            </h3>

            <label className="block text-sm font-semibold text-gray-700 mb-2">

              {costo.tipoCosto === "procesamiento"

                ? "Cantidad a procesar (" + unidadCantidad + ")"

                : costo.tipoCosto === "unitario"

                  ? "Cantidad (" + unidadCantidad + ")"

                  : "Total del terreno (manzanas)"}

            </label>

            <input

              type="number"

              min="0"

              step="0.01"

              value={cantidadIngresada}

              onChange={(e) => setCantidadIngresada(e.target.value)}

              className="w-full sm:w-1/2 border border-gray-300 rounded-lg p-3 bg-white text-gray-800"

              placeholder="Ingrese la cantidad"

            />

            <p className="text-xs text-gray-500 mt-2">

              El costo total se actualizará automáticamente

              según la cantidad ingresada.

            </p>

          </div>}

          <h3 className="text-xl sm:text-2xl font-bold text-gray-800">

            {producto.nombre}

          </h3>

          <p className="text-sm text-gray-500 mt-1">

            {costo.nombre}. {descripcionCosto}
            {producto.id === "loroco" && " Año 1: establecimiento $4,500–$5,000; año 2 en adelante: mantenimiento $3,350–$3,800. El cálculo usa $3,400 y un rendimiento medio de 5,500 lb por manzana."}

          </p>

          {/* Tabla de costos */}

          <div ref={tablaCostosRef} className="overflow-x-auto mt-5 scroll-mt-6">

            <table className="w-full text-sm border-collapse">

              <thead>

                <tr className="bg-green-50 text-left">

                  <th className="p-3 font-bold">Concepto</th>

                  <th className="p-3 font-bold">Cantidad</th>

                  <th className="p-3 font-bold text-right">

                    Costo unitario

                  </th>

                  <th className="p-3 font-bold text-right">

                    Costo

                  </th>

                </tr>

              </thead>

              {costo.secciones.map((s) => (

                <tbody key={s.titulo}>

                  <tr className="bg-green-700 text-white">

                    <td colSpan={3} className="p-2 font-semibold">

                      {s.titulo}

                    </td>

                    <td className="p-2 text-right font-semibold">

                      {dinero(

                        redondear(s.subtotal * factorCantidad)

                      )}

                    </td>

                  </tr>

                  {s.filas.map(

                    ([concepto, cantidad, unitario, parcial], i) => (

                      <tr

                        key={i}

                        className="border-b border-gray-200"

                      >

                        <td className="p-3">{concepto}</td>

                        <td className="p-3">

                          {escalarCantidad(

                            cantidad,

                            factorCantidad

                          )}

                        </td>

                        <td className="p-3 text-right">

                          {unitario === null

                            ? ""

                            : dinero(unitario)}

                        </td>

                        <td className="p-3 text-right">

                          {dinero(

                            redondear(parcial * factorCantidad)

                          )}

                        </td>

                      </tr>

                    )

                  )}

                </tbody>

              ))}

              {/* RESUMEN */}

              <tbody>

                {resumenFiltrado.map(([etiqueta, valor]) => (

                  <tr

                    key={etiqueta}

                    className="border-b border-gray-200"

                  >

                    <td

                      colSpan={3}

                      className="p-3 font-semibold"

                    >

                      {etiqueta}

                    </td>

                    <td className="p-3 text-right font-semibold">

                      {dinero(valor)}

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

          {/* TOTALES DEFINITIVOS */}

          {esCostoPorManzana ? (
            <>
              <div className="mt-5 bg-green-700 text-white rounded-xl p-4 flex justify-between items-center gap-3">
                <span className="font-semibold">Rendimiento esperado por 1 manzana: {costo.rendimiento.toLocaleString("es-SV")} {unidadRendimiento} · Costo total por manzana</span>
                <span className="text-xl font-bold">{dinero(totalBase)}</span>
              </div>

              <div className="mt-3 bg-green-700 text-white rounded-xl p-4 flex justify-between items-center gap-3">
                <span className="font-semibold">
                  Rendimiento esperado: {(costo.rendimiento * factorCantidad).toLocaleString("es-SV")} {unidadRendimiento} · Total por {factorCantidad.toLocaleString("es-SV")} {factorCantidad === 1 ? "manzana" : "manzanas"}
                </span>
                <span className="text-xl font-bold">{dinero(total)}</span>
              </div>
            </>
          ) : (
            <div className="mt-5 bg-green-700 text-white rounded-xl p-4 flex justify-between items-center gap-3">
              <span className="font-semibold">{tituloTotal}</span>
              <span className="text-xl font-bold">{dinero(total)}</span>
            </div>
          )}

        </div>

      )}

    </div>

  );

}
