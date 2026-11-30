import { DATOS_LACTEOS, RENDIMIENTO_REFERENCIA_QUESILLO, valorDatoVerificado } from "./data";
import type {
  DatosLacteos,
  EstimacionRendimientoQueso,
  EntradasProduccionLeche,
  EstimacionProduccionLeche,
  EstimacionQuesillo,
  EntradasProyeccion,
  EstadoDato,
  FilaResultado,
  FuenteDato,
  ProductoLacteo,
  ResultadoProyeccion,
  SeccionCosto,
  SeccionResultado,
  ValorConFuente,
} from "./types";

export const redondearDinero = (valor: number): number =>
  Math.round((valor + Number.EPSILON) * 100) / 100;

const redondearEstimacion = (valor: number): number =>
  Math.round((valor + Number.EPSILON) * 1000) / 1000;

export function estimarProduccionLeche(entradas: EntradasProduccionLeche): EstimacionProduccionLeche {
  const { vacasEnProduccion, litrosPorVacaAlDia } = entradas;
  if (
    vacasEnProduccion === null || !Number.isInteger(vacasEnProduccion) || vacasEnProduccion < 0 ||
    litrosPorVacaAlDia === null || !Number.isFinite(litrosPorVacaAlDia) || litrosPorVacaAlDia < 0
  ) return { diaria: null, semanal: null, mensual: null };

  const diaria = vacasEnProduccion * litrosPorVacaAlDia;
  return {
    diaria: redondearEstimacion(diaria),
    semanal: redondearEstimacion(diaria * 7),
    mensual: redondearEstimacion(diaria * 30),
  };
}

export function estimarProduccionQuesillo(litrosLecheLote: number | null): EstimacionQuesillo {
  const litrosValidos = litrosLecheLote !== null && Number.isFinite(litrosLecheLote) && litrosLecheLote >= 0
    ? litrosLecheLote
    : null;
  return {
    litrosLecheLote: litrosValidos,
    librasEstimadas: litrosValidos === null
      ? null
      : redondearEstimacion(litrosValidos / RENDIMIENTO_REFERENCIA_QUESILLO.valor),
    rendimiento: RENDIMIENTO_REFERENCIA_QUESILLO,
  };
}

export function estimarRendimientoQueso(litrosLecheLote: number | null, librasObtenidas: number | null): EstimacionRendimientoQueso {
  const litros = litrosLecheLote !== null && Number.isFinite(litrosLecheLote) && litrosLecheLote > 0 ? litrosLecheLote : null;
  const libras = librasObtenidas !== null && Number.isFinite(librasObtenidas) && librasObtenidas > 0 ? librasObtenidas : null;
  return {
    litrosLecheLote: litros,
    librasObtenidas: libras,
    litrosPorLibra: litros !== null && libras !== null ? redondearEstimacion(litros / libras) : null,
    estado: litros !== null && libras !== null ? "estimado" as const : "pendiente" as const,
  };
}

const fuenteValida = (fuente: FuenteDato | null): fuente is FuenteDato => Boolean(
  fuente?.institucion.trim() &&
  fuente.documento.trim() &&
  (fuente.url?.startsWith("https://") || (fuente.identificadorDocumento && (fuente.fechaConsulta || fuente.periodo))),
);

export function datoParticipaEnCosto<T>(dato: ValorConFuente<T>): dato is ValorConFuente<T> & { valor: T; fuente: FuenteDato } {
  return valorDatoVerificado(dato) && fuenteValida(dato.fuente);
}

type CalcRowArgs = {
  id: string;
  concepto: string;
  unidad: string;
  cantidad: number | null;
  costoUnitario: ValorConFuente<number>;
  cantidadObligatoria: boolean;
  fuenteCantidad: FuenteDato | null;
  cantidadEsEntradaUsuario?: boolean;
  obligatorio: boolean;
  estadoNoAplica?: boolean;
};

function datoUtilizable(dato: ValorConFuente<number>): { valor: number; estado: "verificado" | "estimado"; fuente: FuenteDato | null } | null {
  if (dato.valor === null || !Number.isFinite(dato.valor) || dato.valor < 0) return null;
  if (dato.estado === "verificado" && datoParticipaEnCosto(dato)) return { valor: dato.valor, estado: "verificado", fuente: dato.fuente };
  if (dato.estado === "estimado") return { valor: dato.valor, estado: "estimado", fuente: dato.fuente };
  return null;
}

function datoEstimado(valor: number | null | undefined, respaldo: ValorConFuente<number>): ValorConFuente<number> {
  if (valor === null || valor === undefined) return respaldo;
  return { valor, estado: "estimado", fuente: null };
}

function calcularFila(args: CalcRowArgs): FilaResultado {
  if (args.estadoNoAplica) return { id: args.id, concepto: args.concepto, cantidad: 0, unidad: args.unidad, costoUnitario: null, subtotal: 0, estado: "noAplica", fuente: null, obligatorio: false };
  const cantidadVerificada = args.cantidad !== null && args.cantidad >= 0 && (args.cantidadEsEntradaUsuario || fuenteValida(args.fuenteCantidad));
  const datoCosto = datoUtilizable(args.costoUnitario);
  const unitarioDato = datoCosto?.valor ?? null;
  const unitarioValido = unitarioDato !== null && unitarioDato >= 0;
  const subtotal = cantidadVerificada && unitarioValido
    ? redondearDinero(args.cantidad! * unitarioDato!)
    : null;
  const estado: EstadoDato = args.costoUnitario.estado === "historico"
    ? "historico"
    : subtotal !== null ? datoCosto?.estado ?? "pendiente" : "pendiente";
  return {
    id: args.id,
    concepto: args.concepto,
    cantidad: cantidadVerificada ? args.cantidad : null,
    unidad: args.unidad,
    costoUnitario: unitarioValido ? unitarioDato : null,
    subtotal,
    estado,
    fuente: unitarioValido ? datoCosto?.fuente ?? null : args.costoUnitario.fuente,
    obligatorio: args.obligatorio,
  };
}

function resultadoSeccion(id: string, titulo: string, filas: FilaResultado[]): SeccionResultado {
  const sumables = filas.map((fila) => fila.subtotal).filter((n): n is number => n !== null);
  const parcial = sumables.length ? redondearDinero(sumables.reduce((a, b) => a + b, 0)) : null;
  // Concepts explicitly marked optional do not block a complete total when
  // the user leaves them blank. Required concepts still need an amount or
  // an explicit "not applicable" selection.
  const completa = filas.every((fila) => fila.subtotal !== null || !fila.obligatorio);
  return { id, titulo, filas, subtotalParcial: parcial, completa };
}

function filasSecciones(
  secciones: SeccionCosto[],
  factor: number,
  cantidades: Record<string, number | null>,
  entradas: Pick<EntradasProyeccion, "cantidadesCostos" | "costosUnitarios" | "costosNoAplican"> = {},
  prefijo = "",
): SeccionResultado[] {
  return secciones.map((s) => resultadoSeccion(s.id, s.titulo, s.conceptos.map((concepto) => {
    const tieneEntrada = Object.prototype.hasOwnProperty.call(cantidades, concepto.id) && cantidades[concepto.id] !== null;
    const cantidadCosto = entradas.cantidadesCostos?.[concepto.id];
    const tieneCantidadCosto = cantidadCosto !== null && cantidadCosto !== undefined;
    const cantidadPorUnidad = tieneCantidadCosto ? cantidadCosto : tieneEntrada ? cantidades[concepto.id]! : (
      datoParticipaEnCosto(concepto.cantidadBase) ? concepto.cantidadBase.valor : null
    );
    const cantidadEscalada = cantidadPorUnidad === null ? null : tieneEntrada ? cantidadPorUnidad : cantidadPorUnidad * factor;
    const fuenteCantidad = datoParticipaEnCosto(concepto.cantidadBase) ? concepto.cantidadBase.fuente : null;
    const costoUnitario = datoEstimado(entradas.costosUnitarios?.[`${prefijo}${concepto.id}`], concepto.costoUnitario);
    return calcularFila({
      id: concepto.id,
      concepto: concepto.nombre,
      unidad: concepto.unidad,
      cantidad: cantidadEscalada,
      costoUnitario,
      cantidadObligatoria: concepto.obligatorio,
      fuenteCantidad,
      cantidadEsEntradaUsuario: tieneEntrada || tieneCantidadCosto,
      obligatorio: concepto.obligatorio,
      estadoNoAplica: entradas.costosNoAplican?.[`${prefijo}${concepto.id}`] === true,
    });
  })));
}

function totalSecciones(secciones: SeccionResultado[]): { parcial: number | null; completa: boolean } {
  const subtotales = secciones.map((s) => s.subtotalParcial).filter((n): n is number => n !== null);
  return {
    parcial: subtotales.length ? redondearDinero(subtotales.reduce((a, b) => a + b, 0)) : null,
    completa: secciones.every((s) => s.completa),
  };
}

export function costoLechePropiaPorLitro(
  datos: DatosLacteos = DATOS_LACTEOS,
  entradas: Pick<EntradasProyeccion, "cantidadesCostos" | "costosUnitarios" | "costosNoAplican" | "volumenLechePropiaPeriodo"> = {},
): { valor: number | null; fuente: FuenteDato | null; secciones: SeccionResultado[]; completo: boolean; estado: "verificado" | "estimado" | "pendiente" } {
  const volumen = datoEstimado(entradas.volumenLechePropiaPeriodo, datos.lechePropia.volumenProducidoPeriodo);
  const volumenCalculable = datoUtilizable(volumen);
  const volumenValido = volumenCalculable !== null && volumen.valor! > 0;
  const secciones = datos.lechePropia.secciones.map((s) => resultadoSeccion(s.id, s.titulo, s.conceptos.map((concepto) => {
    const cantidadEntrada = entradas.cantidadesCostos?.[`own-${concepto.id}`];
    const cantidad = cantidadEntrada ?? (datoParticipaEnCosto(concepto.cantidadBase) ? concepto.cantidadBase.valor : null);
    const qFuente = datoParticipaEnCosto(concepto.cantidadBase) ? concepto.cantidadBase.fuente : null;
    const costo = datoEstimado(entradas.costosUnitarios?.[`own-${concepto.id}`], concepto.costoUnitario);
    return calcularFila({
      id: concepto.id,
      concepto: concepto.nombre,
      unidad: concepto.unidad,
      cantidad,
      costoUnitario: costo,
      cantidadObligatoria: concepto.obligatorio,
      fuenteCantidad: qFuente,
      cantidadEsEntradaUsuario: cantidadEntrada !== null && cantidadEntrada !== undefined,
      obligatorio: concepto.obligatorio,
      estadoNoAplica: entradas.costosNoAplican?.[`own-${concepto.id}`] === true,
    });
  })));
  const periodTotal = totalSecciones(secciones);
  const completo = periodTotal.completa && volumenValido;
  const estado = completo && (volumen.estado === "estimado" || secciones.some((s) => s.filas.some((f) => f.estado === "estimado"))) ? "estimado" : completo ? "verificado" : "pendiente";
  return {
    // Preserve precision here: downstream lot calculations multiply this unit
    // cost by liters, so rounding to cents at this stage can lose money.
    valor: completo && periodTotal.parcial !== null ? periodTotal.parcial / volumen.valor! : null,
    fuente: completo && volumen.estado === "verificado" ? volumen.fuente : null,
    secciones,
    completo,
    estado,
  };
}

function costoCompraPorUnidad(datos: DatosLacteos, unidad: "litro" | "botella", entradas: EntradasProyeccion = {} as EntradasProyeccion): { valor: number | null; fuente: FuenteDato | null; completo: boolean; estado: "verificado" | "estimado" | "pendiente" } {
  const precioBase = unidad === "litro" ? datos.lecheComprada.precioPorLitro : datos.lecheComprada.precioPorBotella;
  const precio = datoEstimado(entradas.costoLecheComprada, precioBase);
  const precioCalculable = datoUtilizable(precio);
  if (!precioCalculable) return { valor: null, fuente: null, completo: false, estado: "pendiente" };
  const adicionales = datos.lecheComprada.costosAdicionalesPorUnidad.map((s) => resultadoSeccion(s.id, s.titulo, s.conceptos.map((c) => {
    const gasto = datoEstimado(entradas.costosUnitarios?.[`buy-${c.id}`], c.costoUnitario);
    return calcularFila({ id: c.id, concepto: c.nombre, unidad, cantidad: 1, costoUnitario: gasto, cantidadObligatoria: c.obligatorio, fuenteCantidad: null, cantidadEsEntradaUsuario: true, obligatorio: c.obligatorio, estadoNoAplica: entradas.costosNoAplican?.[`buy-${c.id}`] === true });
  })));
  const totals = totalSecciones(adicionales);
  if (!totals.completa) return { valor: null, fuente: null, completo: false, estado: "pendiente" };
  const cantidadComprada = entradas.cantidadLecheComprada;
  const gastoAdicionalTotal = totals.parcial ?? 0;
  if (gastoAdicionalTotal > 0 && (cantidadComprada === null || cantidadComprada <= 0)) {
    return { valor: null, fuente: null, completo: false, estado: "pendiente" };
  }
  const gastoAdicionalPorUnidad = cantidadComprada !== null && cantidadComprada > 0
    ? gastoAdicionalTotal / cantidadComprada
    : 0;
  const costo = precio.valor! + gastoAdicionalPorUnidad;
  const estimado = precio.estado === "estimado" || adicionales.some((s) => s.filas.some((f) => f.estado === "estimado"));
  return { valor: costo, fuente: estimado ? null : precio.fuente, completo: true, estado: estimado ? "estimado" : "verificado" };
}

export function costoLecheCompradaPorLitro(datos: DatosLacteos = DATOS_LACTEOS, unidad: "litro" | "botella" = "litro", entradas: EntradasProyeccion = {} as EntradasProyeccion): { valor: number | null; fuente: FuenteDato | null } {
  if (unidad === "litro") {
    const precio = costoCompraPorUnidad(datos, "litro", entradas);
    return { valor: precio.completo && precio.valor !== null ? redondearDinero(precio.valor) : null, fuente: precio.completo ? precio.fuente : null };
  }
  const precio = costoCompraPorUnidad(datos, "botella", entradas);
  const capacidad = datoEstimado(entradas.capacidadBotellaLitros, datos.lecheComprada.capacidadBotellaLitros);
  const capacidadValida = datoUtilizable(capacidad);
  if (!precio.completo || !capacidadValida || capacidad.valor! <= 0) return { valor: null, fuente: null };
  return { valor: redondearDinero(precio.valor! / capacidad.valor!), fuente: capacidad.estado === "verificado" ? capacidad.fuente : null };
}

function filaLeche(
  id: string,
  concepto: string,
  cantidad: number | null,
  unidad: string,
  costo: number | null,
  fuente: FuenteDato | null,
  estadoCosto: "verificado" | "estimado" | "pendiente" = "verificado",
): FilaResultado {
  const subtotal = cantidad !== null && costo !== null ? redondearDinero(cantidad * costo) : null;
  return { id, concepto, cantidad, unidad, costoUnitario: costo, subtotal, estado: subtotal === null ? "pendiente" : estadoCosto, fuente, obligatorio: cantidad !== 0 };
}

function seccionesMateriaPrima(
  producto: ProductoLacteo,
  cantidadPropia: number | null,
  cantidadComprada: number | null,
  unidadCompra: "litro" | "botella",
  cantidadProducto: number,
  costoPropio: number | null,
  costoCompra: number | null,
  fuentePropia: FuenteDato | null,
  fuenteCompra: FuenteDato | null,
  estadoPropio: "verificado" | "estimado",
  estadoCompra: "verificado" | "estimado",
  entradas: EntradasProyeccion,
): SeccionResultado[] {
  const secciones: SeccionResultado[] = [];
  const milkRows: FilaResultado[] = [];
  if ((cantidadPropia ?? 0) > 0) milkRows.push(filaLeche("leche-propia", "Leche de producción propia", cantidadPropia, "litro", costoPropio, fuentePropia, estadoPropio));
  if ((cantidadComprada ?? 0) > 0) milkRows.push(filaLeche("leche-comprada", "Leche comprada", cantidadComprada, unidadCompra, costoCompra, fuenteCompra, estadoCompra));
  if (milkRows.length) secciones.push(resultadoSeccion("leche-utilizada", "Leche utilizada (una sola contabilización)", milkRows));
  const ingredient = producto.secciones.find((s) => s.id === "materia-prima");
  if (ingredient) secciones.push(...filasSecciones([ingredient], cantidadProducto, entradas.cantidadesProceso, entradas));
  return secciones;
}

function entradasPorOrigen(
  origen: EntradasProyeccion["origen"],
  requerido: number | null,
  entradaCompra: number | null,
  unidadCompra: "litro" | "botella",
  capacidadBotella: ValorConFuente<number>,
): { propia: number | null; comprada: number | null } {
  if (origen === "propia") return { propia: requerido, comprada: 0 };
  if (origen === "comprada") {
    if (entradaCompra !== null) return { propia: 0, comprada: entradaCompra };
    if (requerido === null) return { propia: 0, comprada: null };
    if (unidadCompra === "litro") return { propia: 0, comprada: requerido };
    if (!datoUtilizable(capacidadBotella) || capacidadBotella.valor! <= 0) return { propia: 0, comprada: null };
    return { propia: 0, comprada: requerido / capacidadBotella.valor! };
  }
  return { propia: 0, comprada: null };
}

export function calcularProyeccionLactea(
  productId: ProductoLacteo["id"],
  inputs: EntradasProyeccion,
  datos: DatosLacteos = DATOS_LACTEOS,
): ResultadoProyeccion {
  const producto = datos.productos[productId];
  const cantidad = inputs.cantidadProducida !== null && inputs.cantidadProducida >= 0 ? inputs.cantidadProducida : null;
  const venta = inputs.cantidadVendida !== null && inputs.cantidadVendida >= 0 ? inputs.cantidadVendida : null;
  const precioVenta = inputs.precioVenta !== null && inputs.precioVenta >= 0 ? inputs.precioVenta : null;
  const ingreso = venta !== null && precioVenta !== null ? redondearDinero(venta * precioVenta) : null;
  const propio = costoLechePropiaPorLitro(datos, inputs);
  const compraPorUnidad = costoCompraPorUnidad(datos, inputs.unidadCompra, inputs);
  const capacidadBotella = datoEstimado(inputs.capacidadBotellaLitros, datos.lecheComprada.capacidadBotellaLitros);
  const razones = new Set<string>();
  let litrosRequeridos: number | null = null;
  let litrosAsignados: number | null = null;
  let repartoValido: boolean | null = null;
  const secciones: SeccionResultado[] = [];

  if (productId === "leche") {
    const requiredLiters = cantidad;
    const origenQty = entradasPorOrigen(inputs.origen, requiredLiters, inputs.cantidadLecheComprada, inputs.unidadCompra, capacidadBotella);
    const boughtLiters = origenQty.comprada === null ? null : inputs.unidadCompra === "litro"
      ? origenQty.comprada
      : datoUtilizable(capacidadBotella)
        ? origenQty.comprada * capacidadBotella.valor!
        : null;
    litrosAsignados = origenQty.propia !== null && boughtLiters !== null ? redondearDinero(origenQty.propia + boughtLiters) : null;
    repartoValido = requiredLiters !== null && litrosAsignados !== null && Math.abs(requiredLiters - litrosAsignados) < 0.005;
    if (inputs.unidadCompra === "botella" && (origenQty.comprada ?? 0) > 0 && boughtLiters === null) razones.add("Capacidad de botella verificada requerida para comparar con litros.");
    if (!repartoValido) razones.add("El origen asignado debe coincidir con la cantidad de leche proyectada.");

    if ((origenQty.propia ?? 0) > 0) {
      const volumenPropio = datoEstimado(inputs.volumenLechePropiaPeriodo, datos.lechePropia.volumenProducidoPeriodo);
      if (datoUtilizable(volumenPropio) && volumenPropio.valor! > 0) {
        const volume = volumenPropio.valor!;
        const ownRows = datos.lechePropia.secciones.map((s) => resultadoSeccion(s.id, s.titulo, s.conceptos.map((c) => {
          const q = inputs.cantidadesCostos?.[c.id] ?? (datoParticipaEnCosto(c.cantidadBase) ? c.cantidadBase.valor : null);
          const p = datoEstimado(inputs.costosUnitarios?.[c.id], c.costoUnitario);
          return calcularFila({ id: c.id, concepto: c.nombre, unidad: c.unidad, cantidad: q === null ? null : q / volume * (origenQty.propia ?? 0), costoUnitario: p, cantidadObligatoria: c.obligatorio, fuenteCantidad: datoParticipaEnCosto(c.cantidadBase) ? c.cantidadBase.fuente : null, obligatorio: c.obligatorio, estadoNoAplica: inputs.costosNoAplican?.[c.id] === true });
        })));
        secciones.push(...ownRows);
      } else {
        secciones.push(resultadoSeccion("leche-propia", "Producción propia", [filaLeche("leche-propia", "Costo de producción por litro", origenQty.propia, "litro", propio.valor, propio.fuente, propio.estado)]));
        razones.add("Falta documentar y verificar costo de producción propia por litro.");
      }
    }
    if ((origenQty.comprada ?? 0) > 0) {
      const precioBase = inputs.unidadCompra === "litro" ? datos.lecheComprada.precioPorLitro : datos.lecheComprada.precioPorBotella;
      const precioBaseCalculable = datoUtilizable(datoEstimado(inputs.costoLecheComprada, precioBase));
      const precioBaseValido = precioBaseCalculable?.valor ?? null;
      secciones.push(resultadoSeccion("leche-comprada", "Compra", [filaLeche("leche-comprada", "Leche comprada", origenQty.comprada, inputs.unidadCompra, precioBaseValido, precioBaseCalculable?.fuente ?? null, precioBaseCalculable?.estado ?? "pendiente")]));
      if (!compraPorUnidad.completo) razones.add("Falta un precio de compra verificado para la unidad elegida.");
      const cantidadesAdicionales = Object.fromEntries(datos.lecheComprada.costosAdicionalesPorUnidad.flatMap((s) => s.conceptos.map((c) => [c.id, 1])));
      const extraSections = filasSecciones(datos.lecheComprada.costosAdicionalesPorUnidad, origenQty.comprada ?? 0, cantidadesAdicionales, inputs, "buy-");
      if (extraSections.length) secciones.push(...extraSections);
    }
  } else {
    const yieldValue = producto.rendimientoLeche;
    const rendimientoDocumentado = yieldValue && datoParticipaEnCosto(yieldValue) ? yieldValue.valor : null;
    const yieldValid = cantidad === 0 || (rendimientoDocumentado !== null && rendimientoDocumentado > 0);
    const litrosIngresados = inputs.litrosLecheUtilizados;
    litrosRequeridos = cantidad === 0 ? 0
      : litrosIngresados !== null && litrosIngresados !== undefined && litrosIngresados >= 0
        ? redondearDinero(litrosIngresados)
        : yieldValid && cantidad !== null && rendimientoDocumentado !== null
          ? redondearDinero(cantidad * rendimientoDocumentado)
          : null;
    if (litrosRequeridos === null && !yieldValid) razones.add("Registra los litros utilizados o documenta un rendimiento de leche por unidad de producto.");
    const origenQty = entradasPorOrigen(inputs.origen, litrosRequeridos, inputs.cantidadLecheComprada, inputs.unidadCompra, capacidadBotella);
    const boughtLiters = origenQty.comprada === null ? null : inputs.unidadCompra === "litro"
      ? origenQty.comprada
      : datoUtilizable(capacidadBotella)
        ? origenQty.comprada * capacidadBotella.valor!
        : null;
    litrosAsignados = origenQty.propia !== null && boughtLiters !== null ? redondearDinero(origenQty.propia + boughtLiters) : null;
    repartoValido = litrosRequeridos !== null && litrosAsignados !== null && Math.abs(litrosRequeridos - litrosAsignados) < 0.005;
    if (!repartoValido) razones.add("Litros propios y litros equivalentes de compra no suman la leche requerida.");
    if (inputs.unidadCompra === "botella" && (origenQty.comprada ?? 0) > 0 && boughtLiters === null) razones.add("Capacidad verificada de botella requerida; no se convierten unidades por estimación.");

    const precioBase = inputs.unidadCompra === "litro" ? datos.lecheComprada.precioPorLitro : datos.lecheComprada.precioPorBotella;
    const precioBaseCalculable = datoUtilizable(datoEstimado(inputs.costoLecheComprada, precioBase));
    const precioBaseValido = precioBaseCalculable?.valor ?? null;
    const rawMaterial = seccionesMateriaPrima(
      producto,
      origenQty.propia,
      origenQty.comprada,
      inputs.unidadCompra,
      cantidad ?? 0,
      propio.valor,
      precioBaseValido,
      propio.fuente,
      precioBaseCalculable?.fuente ?? null,
      propio.estado === "pendiente" ? "estimado" : propio.estado,
      compraPorUnidad.estado === "pendiente" ? "estimado" : compraPorUnidad.estado,
      inputs,
    );
    secciones.push(...rawMaterial);
    if ((origenQty.comprada ?? 0) > 0) {
      const cantidadesAdicionales = Object.fromEntries(datos.lecheComprada.costosAdicionalesPorUnidad.flatMap((s) => s.conceptos.map((c) => [c.id, 1])));
      const extraSections = filasSecciones(datos.lecheComprada.costosAdicionalesPorUnidad, origenQty.comprada ?? 0, cantidadesAdicionales, inputs, "buy-");
      secciones.push(...extraSections);
    }
    const otherSections = producto.secciones.filter((s) => s.id !== "materia-prima");
    secciones.push(...filasSecciones(otherSections, cantidad ?? 0, inputs.cantidadesProceso, inputs));
    if ((origenQty.propia ?? 0) > 0 && propio.valor === null) razones.add("El costo de leche propia se calcula desde gastos verificados del período dividido entre litros producidos.");
    if ((origenQty.comprada ?? 0) > 0 && compraPorUnidad.valor === null) razones.add("Costo de leche comprada pendiente; unidad y conversión deben coincidir con la fuente.");
  }

  const sectionTotal = totalSecciones(secciones);
  const costoDirectoParcial = sectionTotal.parcial ?? (cantidad === 0 && sectionTotal.completa ? 0 : null);
  const cargosComplete = producto.cargos.every((cargo, i) => inputs.costosNoAplican?.[`cargo-${i}`] === true || (datoParticipaEnCosto(cargo.porcentaje) && cargo.base === "costoDirecto"));
  const alquilerComplete = inputs.costosNoAplican?.alquiler === true || (datoParticipaEnCosto(producto.alquiler) && producto.alquilerBase !== null && producto.alquilerBase !== "porPeriodo");
  if (!cargosComplete) razones.add("Administración, imprevistos e intereses requieren valores y bases verificados.");
  if (!alquilerComplete) razones.add("Alquiler pendiente o sin período/base documentados; no se aplica.");

  const inputCostsComplete = sectionTotal.completa && repartoValido !== false && (productId === "leche" || litrosRequeridos !== null);
  const costoCompleto = inputCostsComplete && cargosComplete && alquilerComplete && costoDirectoParcial !== null && cantidad !== null;
  const costoDirectoParaCalculo = costoDirectoParcial;
  const cargoResultados = producto.cargos.map((cargo, i) => ({
    nombre: cargo.nombre,
    noAplica: inputs.costosNoAplican?.[`cargo-${i}`] === true,
    monto: inputs.costosNoAplican?.[`cargo-${i}`] === true ? 0 : costoCompleto && costoDirectoParaCalculo !== null && datoParticipaEnCosto(cargo.porcentaje) && cargo.base === "costoDirecto"
      ? redondearDinero(costoDirectoParaCalculo * cargo.porcentaje.valor / 100)
      : null,
  }));
  const alquilerMonto = inputs.costosNoAplican?.alquiler === true ? 0 : costoCompleto && datoParticipaEnCosto(producto.alquiler) && cantidad !== null
    ? producto.alquilerBase === "porLote" ? producto.alquiler.valor
      : producto.alquilerBase === "porUnidadProducida" ? redondearDinero(producto.alquiler.valor * cantidad)
        : null
    : null;
  let costoTotal: number | null = null;
  let costoUnitario: number | null = null;
  if (costoCompleto && costoDirectoParaCalculo !== null && cantidad !== null && alquilerMonto !== null && cargoResultados.every((cargo) => cargo.monto !== null)) {
    const totalCargos = cargoResultados.reduce((sum, cargo) => sum + (cargo.monto ?? 0), 0);
    costoTotal = redondearDinero(costoDirectoParaCalculo + totalCargos + alquilerMonto);
    costoUnitario = cantidad > 0 ? redondearDinero(costoTotal / cantidad) : null;
  }

  const ventaMayorProduccion = venta !== null && cantidad !== null && venta > cantidad;
  const advertenciaInventario = ventaMayorProduccion
    ? "La cantidad vendida supera la producción. Podría incluir inventario anterior; no se asume su existencia ni su costo. Utilidad y margen quedan indisponibles."
    : null;
  if (advertenciaInventario) razones.add(advertenciaInventario);
  const costoUnidadesVendidas = costoTotal !== null && venta !== null && cantidad !== null && cantidad > 0 && !ventaMayorProduccion
    ? redondearDinero(costoTotal * (venta / cantidad))
    : null;
  const utilidad = costoUnidadesVendidas !== null && ingreso !== null && !ventaMayorProduccion
    ? redondearDinero(ingreso - costoUnidadesVendidas)
    : null;
  const margen = utilidad !== null && ingreso !== null ? ingreso === 0 ? 0 : redondearDinero(utilidad / ingreso * 100) : null;
  const estadoEconomico = costoCompleto
    ? secciones.some((s) => s.filas.some((f) => f.estado === "estimado" || f.estado === "noAplica"))
      ? "estimado" as const
      : "verificado" as const
    : "pendiente" as const;
  const rendimientoQuesoLote = productId === "queso"
    ? estimarRendimientoQueso(inputs.litrosLecheLoteQueso ?? null, inputs.librasObtenidasLoteQueso ?? null)
    : null;
  return {
    producto,
    litrosLecheRequeridos: litrosRequeridos,
    litrosLecheAsignados: litrosAsignados,
    repartoLecheValido: repartoValido,
    secciones,
    costoDirectoParcial,
    cargos: cargoResultados,
    alquilerAplicado: alquilerMonto,
    costoTotal,
    costoUnitario,
    ingresos: ingreso,
    utilidad,
    margenPorcentaje: margen,
    costoCompleto,
    razonesIncompleta: Array.from(razones),
    advertenciaInventario,
    estadoEconomico,
    rendimientoQuesoLote,
  };
}
