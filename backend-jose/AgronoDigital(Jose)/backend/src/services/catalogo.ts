import type Database from 'better-sqlite3';

export interface ReferenciaProducto {
    id_producto?: number;
    producto_id?: string;
}

export interface ProductoCatalogo {
    id_producto: number;
    nombre: string;
    unidad: string;
    tipo_producto: string;
    activo: number;
    producto_id: string | null;
    id_dashboard: number | null;
    nombre_dashboard: string | null;
    categoria_dashboard: string | null;
    unidades_comerciales: string[];
}

type CatalogDb = Pick<Database.Database, 'prepare'>;

function adjuntarUnidades(db: CatalogDb, filas: Record<string, unknown>[]): ProductoCatalogo[] {
    const unidades = db.prepare(
        'SELECT id_producto, unidad_comercial FROM unidades_comerciales_producto ' +
            'ORDER BY unidad_comercial'
    ).all() as { id_producto: number; unidad_comercial: string }[];

    const porProducto = new Map<number, string[]>();
    for (const fila of unidades) {
        const id = Number(fila.id_producto);
        const lista = porProducto.get(id) ?? [];
        lista.push(fila.unidad_comercial);
        porProducto.set(id, lista);
    }

    return filas.map((fila) => ({
        ...(fila as unknown as Omit<ProductoCatalogo, 'unidades_comerciales'>),
        id_producto: Number(fila.id_producto),
        activo: Number(fila.activo),
        id_dashboard: fila.id_dashboard === null ? null : Number(fila.id_dashboard),
        producto_id: (fila.producto_id as string | null) ?? null,
        nombre_dashboard: (fila.nombre_dashboard as string | null) ?? null,
        categoria_dashboard: (fila.categoria_dashboard as string | null) ?? null,
        unidades_comerciales: porProducto.get(Number(fila.id_producto)) ?? []
    }));
}

export type FiltroCatalogo = 'legado' | 'maestro' | 'todos';

function condicionCatalogo(catalogo: FiltroCatalogo): string {
    if (catalogo === 'maestro') return ' AND i.id_dashboard IS NOT NULL';
    if (catalogo === 'legado') return ' AND (i.id_dashboard IS NULL OR i.id_dashboard BETWEEN 1 AND 10)';
    return '';
}

export function listarProductos(db: CatalogDb, catalogo: FiltroCatalogo = 'legado'): ProductoCatalogo[] {
    const filtro = condicionCatalogo(catalogo);
    const filas = db.prepare(
        'SELECT p.id_producto, p.nombre, p.unidad, p.tipo_producto, p.activo, ' +
            'i.codigo_estable AS producto_id, i.id_dashboard, ' +
            'i.nombre_dashboard, i.categoria_dashboard ' +
            'FROM productos p LEFT JOIN identidades_productos i ' +
            'ON i.id_producto = p.id_producto ' +
            'WHERE p.activo = 1' + filtro +
            ' ORDER BY COALESCE(i.nombre_dashboard, p.nombre)'
    ).all() as Record<string, unknown>[];

    return adjuntarUnidades(db, filas);
}

export function listarProductosCanal(
    db: CatalogDb,
    idCanal: number,
    catalogo: FiltroCatalogo = 'legado'
): ProductoCatalogo[] {
    const filtro = condicionCatalogo(catalogo);
    const filas = db.prepare(
        'SELECT p.id_producto, p.nombre, p.unidad, p.tipo_producto, p.activo, ' +
            'i.codigo_estable AS producto_id, i.id_dashboard, ' +
            'i.nombre_dashboard, i.categoria_dashboard ' +
            'FROM productos p LEFT JOIN identidades_productos i ' +
            'ON i.id_producto = p.id_producto ' +
            'WHERE p.activo = 1 AND EXISTS (' +
                'SELECT 1 FROM historial_precios h ' +
                'WHERE h.id_producto = p.id_producto AND h.id_canal = ?' +
            ')' + filtro +
            ' ORDER BY COALESCE(i.nombre_dashboard, p.nombre)'
    ).all(idCanal) as Record<string, unknown>[];

    return adjuntarUnidades(db, filas);
}

export function resolverProducto(db: CatalogDb, referencia: ReferenciaProducto) {
    if (referencia.producto_id !== undefined) {
        return db.prepare(
            'SELECT p.id_producto, p.nombre, p.unidad, p.tipo_producto, p.activo, ' +
                'i.codigo_estable AS producto_id, i.id_dashboard, ' +
                'i.nombre_dashboard, i.categoria_dashboard ' +
                'FROM identidades_productos i JOIN productos p ON p.id_producto = i.id_producto ' +
                'WHERE i.codigo_estable = ?'
        ).get(referencia.producto_id) as Record<string, unknown> | undefined;
    }

    if (referencia.id_producto !== undefined) {
        return db.prepare(
            'SELECT p.id_producto, p.nombre, p.unidad, p.tipo_producto, p.activo, ' +
                'i.codigo_estable AS producto_id, i.id_dashboard, ' +
                'i.nombre_dashboard, i.categoria_dashboard ' +
                'FROM productos p LEFT JOIN identidades_productos i ' +
                'ON i.id_producto = p.id_producto WHERE p.id_producto = ?'
        ).get(referencia.id_producto) as Record<string, unknown> | undefined;
    }

    return undefined;
}

export function unidadHabilitada(db: CatalogDb, idProducto: number, unidad: string): boolean {
    return Boolean(db.prepare(
        'SELECT 1 FROM unidades_comerciales_producto ' +
            'WHERE id_producto = ? AND unidad_comercial = ?'
    ).get(idProducto, unidad));
}

export function unidadGlobalExiste(db: CatalogDb, unidad: string): boolean {
    return Boolean(db.prepare(
        'SELECT 1 FROM unidades_comerciales WHERE codigo = ?'
    ).get(unidad));
}

export function unidadesProducto(db: CatalogDb, idProducto: number): string[] {
    return (db.prepare(
        'SELECT unidad_comercial FROM unidades_comerciales_producto ' +
            'WHERE id_producto = ? ORDER BY unidad_comercial'
    ).all(idProducto) as { unidad_comercial: string }[]).map((fila) => fila.unidad_comercial);
}
