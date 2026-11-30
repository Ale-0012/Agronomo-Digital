import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { listarProductos } from '../../src/services/catalogo';

const temporales: Array<{ db: Database.Database; dir: string }> = [];

function crearDbAislada() {
    const dir = mkdtempSync(path.join(tmpdir(), 'agronodigital-catalogo-'));
    const db = new Database(path.join(dir, 'test.sqlite'));
    temporales.push({ db, dir });
    db.pragma('foreign_keys = ON');
    db.exec(readFileSync(path.resolve(process.cwd(), 'schema.sql'), 'utf8'));
    db.exec(readFileSync(path.resolve(process.cwd(), 'catalogos.sql'), 'utf8'));
    db.exec(readFileSync(path.resolve(process.cwd(), 'propuestas/catalogo_maestro_base_nueva.sql'), 'utf8'));
    db.exec(readFileSync(path.resolve(process.cwd(), 'catalogos_insumos_maestro.sql'), 'utf8'));
    return db;
}

afterEach(() => {
    for (const entry of temporales.splice(0)) {
        entry.db.close();
        rmSync(entry.dir, { recursive: true, force: true });
    }
});

describe('catálogo estable de AgrónomoDigital', () => {
    it('expone exactamente 15 productos maestros con mapeo estable e ID Dashboard', () => {
        const db = crearDbAislada();
        const master = listarProductos(db, 'maestro');

        expect(master).toHaveLength(15);
        expect(master.map((producto) => producto.id_dashboard).sort((a, b) => Number(a) - Number(b))).toEqual(
            Array.from({ length: 15 }, (_, index) => index + 1)
        );
        expect(new Set(master.map((producto) => producto.producto_id)).size).toBe(15);
        const porDashboard = new Map(master.map((producto) => [producto.id_dashboard, producto]));
        expect(Array.from({ length: 15 }, (_, index) => porDashboard.get(index + 1)?.producto_id)).toEqual([
            'prod-maiz-blanco', 'prod-maiz-amarillo', 'prod-frijol-rojo-seda',
            'prod-arroz-blanco-grano-de-oro', 'prod-tomate-cocina', 'prod-chile-verde-dulce',
            'prod-loroco', 'prod-platano-maduro-verde', 'prod-naranja', 'prod-cafe-oro',
            'prod-cana-azucar', 'prod-maicillo-sorgo', 'prod-quesillo-especial-pupusero',
            'prod-queso-duro-viejo-malla', 'prod-leche-cruda'
        ]);
        for (let dashboardId = 1; dashboardId <= 10; dashboardId += 1) {
            expect(porDashboard.get(dashboardId)?.id_producto).toBe(dashboardId);
        }
        for (let dashboardId = 11; dashboardId <= 15; dashboardId += 1) {
            expect(porDashboard.get(dashboardId)?.id_producto).toBeGreaterThan(14);
        }
        expect(master.find((producto) => producto.id_dashboard === 11)).toMatchObject({
            producto_id: 'prod-cana-azucar',
            nombre_dashboard: 'Caña de Azúcar',
            unidades_comerciales: ['LIBRA', 'QUINTAL']
        });
        expect(listarProductos(db)).toHaveLength(14);
        expect(listarProductos(db, 'todos')).toHaveLength(19);
    });

    it('conserva Cacao, Yuca, Ayote y Pepino en sus IDs internos y fuera del mapeo Dashboard', () => {
        const db = crearDbAislada();
        const legacy = db.prepare(
            'SELECT p.id_producto, p.nombre, i.codigo_estable, i.id_dashboard ' +
                'FROM productos p JOIN identidades_productos i ON i.id_producto=p.id_producto ' +
                'WHERE p.id_producto BETWEEN 11 AND 14 ORDER BY p.id_producto'
        ).all() as Array<{ id_producto: number; nombre: string; codigo_estable: string; id_dashboard: number | null }>;

        expect(legacy).toEqual([
            { id_producto: 11, nombre: 'Cacao', codigo_estable: 'legacy-cacao', id_dashboard: null },
            { id_producto: 12, nombre: 'Yuca', codigo_estable: 'legacy-yuca', id_dashboard: null },
            { id_producto: 13, nombre: 'Ayote', codigo_estable: 'legacy-ayote', id_dashboard: null },
            { id_producto: 14, nombre: 'Pepino', codigo_estable: 'legacy-pepino', id_dashboard: null }
        ]);
        expect(db.prepare('SELECT COUNT(*) AS n FROM identidades_productos WHERE id_dashboard IS NOT NULL').get()).toMatchObject({ n: 15 });
    });

    it('permite reejecutar el seed heredado sin sobrescribir una identidad vinculada', () => {
        const db = crearDbAislada();
        db.prepare('UPDATE productos SET nombre=? WHERE id_producto=1').run('Nombre conservado para la prueba');

        db.exec(readFileSync(path.resolve(process.cwd(), 'catalogos.sql'), 'utf8'));

        expect(db.prepare('SELECT nombre FROM productos WHERE id_producto=1').get()).toMatchObject({
            nombre: 'Nombre conservado para la prueba'
        });
        expect(db.prepare('SELECT codigo_estable FROM identidades_productos WHERE id_producto=11').get()).toMatchObject({
            codigo_estable: 'legacy-cacao'
        });
    });

    it('mantiene las 16 relaciones de unidades exactas y sin unidades físicas inferidas', () => {
        const db = crearDbAislada();
        const count = db.prepare('SELECT COUNT(*) AS n FROM unidades_comerciales_producto').get() as { n: number };
        const sugar = db.prepare(
            'SELECT u.unidad_comercial FROM identidades_productos i ' +
                'JOIN unidades_comerciales_producto u ON u.id_producto=i.id_producto ' +
                'WHERE i.id_dashboard=11 ORDER BY u.unidad_comercial'
        ).all() as Array<{ unidad_comercial: string }>;

        expect(count.n).toBe(16);
        expect(sugar.map((row) => row.unidad_comercial)).toEqual(['LIBRA', 'QUINTAL']);
        expect(db.pragma('foreign_key_check')).toEqual([]);
    });

    it('carga insumos y dosis de demostración por clave estable del catálogo maestro', () => {
        const db = crearDbAislada();
        const counts = {
            categories: db.prepare('SELECT COUNT(*) AS n FROM categorias_insumos').get() as { n: number },
            supplies: db.prepare('SELECT COUNT(*) AS n FROM insumos').get() as { n: number },
            sources: db.prepare('SELECT COUNT(*) AS n FROM fuentes_precio WHERE es_ejemplo=1').get() as { n: number },
            requirements: db.prepare('SELECT COUNT(*) AS n FROM requerimientos_cultivo').get() as { n: number }
        };
        const linkedProducts = db.prepare(
            'SELECT DISTINCT p.codigo_estable FROM requerimientos_cultivo r ' +
            'JOIN identidades_productos p ON p.id_producto=r.id_producto ' +
            'ORDER BY p.codigo_estable'
        ).all() as Array<{ codigo_estable: string }>;

        expect(counts).toEqual({
            categories: { n: 7 },
            supplies: { n: 19 },
            sources: { n: 1 },
            requirements: { n: 44 }
        });
        expect(linkedProducts.map(({ codigo_estable }) => codigo_estable)).toEqual([
            'prod-arroz-blanco-grano-de-oro',
            'prod-cafe-oro',
            'prod-chile-verde-dulce',
            'prod-frijol-rojo-seda',
            'prod-loroco',
            'prod-maiz-amarillo',
            'prod-maiz-blanco',
            'prod-naranja',
            'prod-platano-maduro-verde',
            'prod-tomate-cocina'
        ]);
        expect(db.pragma('foreign_key_check')).toEqual([]);
    });
});
