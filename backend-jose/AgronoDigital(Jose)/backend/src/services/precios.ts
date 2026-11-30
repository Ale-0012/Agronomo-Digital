import type Database from 'better-sqlite3';
import { ErrorHttp } from '../middleware/errores';
import type { CrearPrecioBody, QueryPrecios, QueryUltimoPrecio } from '../schemas/precios';
import {
    resolverProducto,
    unidadGlobalExiste,
    unidadHabilitada,
    unidadesProducto
} from './catalogo';
import { num } from './calculos';

type PrecioDb = Pick<Database.Database, 'prepare'>;

export function modalidadDe(productoId: number | null, canalId: number | null): string {
    if (productoId !== null && canalId !== null) return 'PRODUCTO_CANAL';
    if (productoId !== null) return 'PRODUCTO';
    if (canalId !== null) return 'CANAL';
    return 'GENERICO';
}

function resolverYValidarUnidad(db: PrecioDb, productoId: number | null, unidad: string): void {
    if (!unidadGlobalExiste(db, unidad)) {
        throw new ErrorHttp(400, 'unidad_comercial no está habilitada en el catálogo global');
    }
    if (productoId !== null && !unidadHabilitada(db, productoId, unidad)) {
        throw new ErrorHttp(400, 'unidad_comercial no está habilitada para el producto');
    }
}

export function registrarPrecio(db: PrecioDb, body: CrearPrecioBody) {
    let productoId: number | null = body.id_producto ?? null;
    let producto: Record<string, unknown> | undefined;

    if (body.producto_id !== undefined || productoId !== null) {
        producto = resolverProducto(db, {
            ...(body.producto_id !== undefined ? { producto_id: body.producto_id } : {}),
            ...(body.producto_id === undefined && productoId !== null ? { id_producto: productoId } : {})
        });
        if (!producto || Number(producto.activo) !== 1) {
            throw new ErrorHttp(404, 'El producto no existe o está desactivado');
        }
        productoId = Number(producto.id_producto);
    }

    if (body.id_canal !== null) {
        const canal = db.prepare('SELECT id_canal FROM canales_venta WHERE id_canal = ?').get(body.id_canal);
        if (!canal) throw new ErrorHttp(404, 'El canal de venta no existe');
    }

    resolverYValidarUnidad(db, productoId, body.unidad_comercial);

    const result = db.prepare(
        'INSERT INTO historial_precios ' +
            '(id_producto, id_canal, precio_venta, fecha, unidad_comercial) ' +
            'VALUES (?, ?, ?, ?, ?)'
    ).run(productoId, body.id_canal, body.precio_venta, body.fecha, body.unidad_comercial);

    return {
        id_precio: result.lastInsertRowid,
        id_producto: productoId,
        producto_id: (producto?.producto_id as string | undefined) ?? null,
        id_dashboard: producto?.id_dashboard ?? null,
        id_canal: body.id_canal,
        modalidad: modalidadDe(productoId, body.id_canal),
        unidad_comercial: body.unidad_comercial,
        precio_venta: body.precio_venta,
        precio_venta_quintal: body.precio_venta,
        fecha: body.fecha,
        nombreViejoUsado: body.nombreViejoUsado
    };
}

function resolverIdProducto(
    db: PrecioDb,
    ref: { id_producto?: number; producto_id?: string }
): number | undefined {
    if (ref.producto_id === undefined && ref.id_producto === undefined) return undefined;
    const producto = resolverProducto(db, ref);
    if (!producto) throw new ErrorHttp(404, 'El producto no existe');
    return Number(producto.id_producto);
}

function condicionModalidad(modalidad: string): string {
    switch (modalidad) {
        case 'PRODUCTO_CANAL': return 'h.id_producto IS NOT NULL AND h.id_canal IS NOT NULL';
        case 'PRODUCTO': return 'h.id_producto IS NOT NULL AND h.id_canal IS NULL';
        case 'CANAL': return 'h.id_producto IS NULL AND h.id_canal IS NOT NULL';
        case 'GENERICO': return 'h.id_producto IS NULL AND h.id_canal IS NULL';
        default: throw new ErrorHttp(400, 'modalidad no válida');
    }
}

export function listarPrecios(db: PrecioDb, query: QueryPrecios & { limit: number; offset: number }) {
    const condiciones: string[] = ['1 = 1'];
    const parametros: (number | string)[] = [];
    const idProducto = resolverIdProducto(db, query);

    if (idProducto !== undefined) {
        condiciones.push('h.id_producto = ?');
        parametros.push(idProducto);
    }
    if (query.id_canal !== undefined) {
        condiciones.push('h.id_canal = ?');
        parametros.push(query.id_canal);
    }
    if (query.unidad_comercial !== undefined) {
        condiciones.push('h.unidad_comercial = ?');
        parametros.push(query.unidad_comercial);
    }
    if (query.desde !== undefined) {
        condiciones.push('h.fecha >= ?');
        parametros.push(query.desde);
    }
    if (query.hasta !== undefined) {
        condiciones.push("h.fecha < date(?, '+1 day')");
        parametros.push(query.hasta);
    }
    if (query.modalidad !== undefined) condiciones.push(condicionModalidad(query.modalidad));

    const where = condiciones.join(' AND ');
    const total = Number((db.prepare(
        'SELECT COUNT(*) AS total FROM historial_precios h WHERE ' + where
    ).get(...parametros) as { total: number }).total);

    const precios = db.prepare(
        'SELECT h.id_precio, h.id_producto, h.precio_venta, ' +
            'h.precio_venta AS precio_venta_quintal, h.id_canal, h.fecha, h.unidad_comercial, ' +
            'p.nombre AS producto, p.unidad, c.nombre AS canal, ' +
            'i.codigo_estable AS producto_id, i.id_dashboard, i.nombre_dashboard, i.categoria_dashboard, ' +
            "CASE WHEN h.id_producto IS NOT NULL AND h.id_canal IS NOT NULL THEN 'PRODUCTO_CANAL' " +
            "WHEN h.id_producto IS NOT NULL THEN 'PRODUCTO' " +
            "WHEN h.id_canal IS NOT NULL THEN 'CANAL' ELSE 'GENERICO' END AS modalidad " +
            'FROM historial_precios h ' +
            'LEFT JOIN productos p ON p.id_producto = h.id_producto ' +
            'LEFT JOIN identidades_productos i ON i.id_producto = h.id_producto ' +
            'LEFT JOIN canales_venta c ON c.id_canal = h.id_canal ' +
            'WHERE ' + where +
            ' ORDER BY h.fecha DESC, h.id_precio DESC LIMIT ? OFFSET ?'
    ).all(...parametros, query.limit, query.offset);

    return { precios, total };
}

export function ultimoPrecio(db: PrecioDb, query: QueryUltimoPrecio) {
    const ref = { id_producto: query.id_producto, producto_id: query.producto_id };
    const idProducto = resolverIdProducto(db, ref);
    let unidad = query.unidad_comercial;

    if (idProducto !== undefined) {
        const disponibles = unidadesProducto(db, idProducto);
        if (disponibles.length > 1 && unidad === undefined) {
            throw new ErrorHttp(400, 'unidad_comercial es obligatoria para este producto');
        }
        if (disponibles.length === 1 && unidad === undefined) unidad = disponibles[0];
        if (unidad !== undefined) resolverYValidarUnidad(db, idProducto, unidad);
    } else {
        if (unidad === undefined) throw new ErrorHttp(400, 'unidad_comercial es obligatoria');
        resolverYValidarUnidad(db, null, unidad);
    }

    const condiciones: string[] = [];
    const parametros: (number | string)[] = [];
    if (idProducto !== undefined) {
        condiciones.push('h.id_producto = ?');
        parametros.push(idProducto);
    } else if (query.modalidad === 'GENERICO') {
        condiciones.push('h.id_producto IS NULL AND h.id_canal IS NULL');
    } else {
        condiciones.push('h.id_producto IS NULL AND h.id_canal = ?');
        parametros.push(query.id_canal!);
    }
    if (query.id_canal !== undefined) {
        condiciones.push('h.id_canal = ?');
        parametros.push(query.id_canal);
    } else if (idProducto !== undefined && query.modalidad === 'PRODUCTO') {
        condiciones.push('h.id_canal IS NULL');
    }
    if (unidad !== undefined) {
        condiciones.push('h.unidad_comercial = ?');
        parametros.push(unidad);
    } else {
        // Solo identidades legacy sin unidades configuradas pueden consultar
        // sus precios antiguos desconocidos por la ruta numérica compatible.
        condiciones.push('h.unidad_comercial IS NULL');
    }

    const row = db.prepare(
        'SELECT h.id_precio, h.id_producto, h.id_canal, h.fecha, h.precio_venta, ' +
            'h.unidad_comercial, i.codigo_estable AS producto_id, i.id_dashboard ' +
            'FROM historial_precios h ' +
            'LEFT JOIN identidades_productos i ON i.id_producto = h.id_producto ' +
            'WHERE ' + condiciones.join(' AND ') +
            ' ORDER BY h.fecha DESC, h.id_precio DESC LIMIT 1'
    ).get(...parametros) as Record<string, unknown> | undefined;

    if (!row) return null;
    return {
        id_precio: Number(row.id_precio),
        id_producto: row.id_producto === null ? null : Number(row.id_producto),
        producto_id: (row.producto_id as string | null) ?? null,
        id_dashboard: row.id_dashboard === null ? null : Number(row.id_dashboard),
        id_canal: row.id_canal === null ? null : Number(row.id_canal),
        fecha: String(row.fecha),
        unidad_comercial: (row.unidad_comercial as string | null) ?? null,
        precio_venta: num(row.precio_venta)
    };
}
