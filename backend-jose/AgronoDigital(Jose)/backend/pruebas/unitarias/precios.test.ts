import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { listarPrecios, registrarPrecio, ultimoPrecio } from '../../src/services/precios';
import {
    crearPrecioSchema,
    queryPrecios,
    queryUltimoPrecio
} from '../../src/schemas/precios';

const temporales: Array<{ db: Database.Database; dir: string }> = [];

function crearDbAislada() {
    const dir = mkdtempSync(path.join(tmpdir(), 'agronodigital-precios-'));
    const db = new Database(path.join(dir, 'test.sqlite'));
    temporales.push({ db, dir });
    db.pragma('foreign_keys = ON');
    db.exec(readFileSync(path.resolve(process.cwd(), 'schema.sql'), 'utf8'));
    db.exec(readFileSync(path.resolve(process.cwd(), 'catalogos.sql'), 'utf8'));
    db.exec(readFileSync(path.resolve(process.cwd(), 'propuestas/catalogo_maestro_base_nueva.sql'), 'utf8'));
    return db;
}

afterEach(() => {
    for (const entry of temporales.splice(0)) {
        entry.db.close();
        rmSync(entry.dir, { recursive: true, force: true });
    }
});

function body(overrides: Record<string, unknown> = {}) {
    return crearPrecioSchema.parse({
        fecha: '2026-11-27',
        precio_venta: 12.5,
        unidad_comercial: 'QUINTAL',
        ...overrides
    });
}

describe('POST /precios: contrato de unidad', () => {
    it('rechaza altas sin unidad comercial y normaliza códigos', () => {
        expect(crearPrecioSchema.safeParse({ fecha: '2026-11-27', precio_venta: 12 }).success).toBe(false);
        expect(body({ unidad_comercial: '  libra ' }).unidad_comercial).toBe('LIBRA');
    });

    it('conserva el alias legado del monto, pero siempre exige unidad', () => {
        const parsed = body({ precio_venta: undefined, precio_venta_quintal: 8 });
        expect(parsed.precio_venta).toBe(8);
        expect(parsed.nombreViejoUsado).toBe(true);
        expect(crearPrecioSchema.safeParse({ fecha: '2026-11-27', precio_venta_quintal: 8 }).success).toBe(false);
    });

    it('rechaza enviar simultáneamente ID interno y clave estable', () => {
        expect(crearPrecioSchema.safeParse({
            fecha: '2026-11-27',
            precio_venta: 12.5,
            unidad_comercial: 'QUINTAL',
            id_producto: 15,
            producto_id: 'prod-cana-azucar'
        }).success).toBe(false);
    });
});

describe('historial de precios por alcance y unidad', () => {
    it('registra los cuatro escenarios y devuelve modalidad explícita', () => {
        const db = crearDbAislada();
        registrarPrecio(db, body({ producto_id: 'prod-cana-azucar', id_canal: 1, unidad_comercial: 'QUINTAL' }));
        registrarPrecio(db, body({ producto_id: 'prod-cana-azucar', unidad_comercial: 'LIBRA', precio_venta: 0.2 }));
        registrarPrecio(db, body({ id_canal: 1, unidad_comercial: 'CAJA', precio_venta: 20 }));
        registrarPrecio(db, body({ unidad_comercial: 'QUINTAL', precio_venta: 30 }));

        const all = listarPrecios(db, { ...queryPrecios.parse({}), limit: 50, offset: 0 });
        expect(all.total).toBe(4);
        expect(new Set(all.precios.map((row) => row.modalidad))).toEqual(
            new Set(['PRODUCTO_CANAL', 'PRODUCTO', 'CANAL', 'GENERICO'])
        );
        expect(listarPrecios(db, {
            ...queryPrecios.parse({ modalidad: 'GENERICO' }), limit: 50, offset: 0
        }).precios).toHaveLength(1);
        expect(listarPrecios(db, {
            ...queryPrecios.parse({ unidad_comercial: 'quintal' }), limit: 50, offset: 0
        }).precios).toHaveLength(2);
    });

    it('valida unidad específica del producto y unidad global sin producto', () => {
        const db = crearDbAislada();
        expect(() => registrarPrecio(db, body({ producto_id: 'prod-cana-azucar', unidad_comercial: 'CAJA' })))
            .toThrowError(/no está habilitada para el producto/);
        expect(() => registrarPrecio(db, body({ unidad_comercial: 'TONELADA' })))
            .toThrowError(/catálogo global/);

        const row = registrarPrecio(db, body({ id_canal: 1, unidad_comercial: 'CAJA' }));
        expect(row.id_producto).toBeNull();
        expect(row.modalidad).toBe('CANAL');
    });

    it('separa QUINTAL y LIBRA en el último precio de Caña', () => {
        const db = crearDbAislada();
        registrarPrecio(db, body({ producto_id: 'prod-cana-azucar', id_canal: 1, unidad_comercial: 'QUINTAL' }));
        registrarPrecio(db, body({ producto_id: 'prod-cana-azucar', id_canal: 1, unidad_comercial: 'LIBRA', precio_venta: 0.2 }));

        expect(() => ultimoPrecio(db, queryUltimoPrecio.parse({ producto_id: 'prod-cana-azucar' })))
            .toThrowError(/unidad_comercial es obligatoria/);
        expect(ultimoPrecio(db, queryUltimoPrecio.parse({
            producto_id: 'prod-cana-azucar', unidad_comercial: 'QUINTAL'
        }))?.precio_venta).toBe(12.5);
        expect(ultimoPrecio(db, queryUltimoPrecio.parse({
            producto_id: 'prod-cana-azucar', unidad_comercial: 'LIBRA'
        }))?.precio_venta).toBe(0.2);
    });

    it('permite último genérico explícito y preserva históricos NULL separados', () => {
        const db = crearDbAislada();
        registrarPrecio(db, body({ unidad_comercial: 'QUINTAL', precio_venta: 30 }));

        // Simula una fila anterior a la incorporación de la columna y trigger.
        db.exec('DROP TRIGGER trg_historial_precio_unidad_insert');
        db.prepare(
            'INSERT INTO historial_precios (id_producto, id_canal, fecha, precio_venta) VALUES (11, NULL, ?, ?)'
        ).run('2025-01-01', 44);
        db.exec(`CREATE TRIGGER trg_historial_precio_unidad_insert
            BEFORE INSERT ON historial_precios
            WHEN NEW.unidad_comercial IS NULL
              OR NEW.unidad_comercial <> UPPER(TRIM(NEW.unidad_comercial))
              OR NOT EXISTS (SELECT 1 FROM unidades_comerciales u WHERE u.codigo=NEW.unidad_comercial)
              OR (NEW.id_producto IS NOT NULL AND NOT EXISTS (
                  SELECT 1 FROM unidades_comerciales_producto up
                  WHERE up.id_producto=NEW.id_producto AND up.unidad_comercial=NEW.unidad_comercial
              ))
            BEGIN SELECT RAISE(ABORT, 'unidad_comercial inválida'); END`);

        const generic = ultimoPrecio(db, queryUltimoPrecio.parse({
            modalidad: 'GENERICO', unidad_comercial: 'QUINTAL'
        }));
        expect(generic?.precio_venta).toBe(30);

        const history = listarPrecios(db, { ...queryPrecios.parse({ id_producto: 11 }), limit: 50, offset: 0 });
        expect(history.precios[0]).toMatchObject({
            id_producto: 11,
            producto_id: 'legacy-cacao',
            producto: 'Cacao',
            unidad_comercial: null
        });
        expect(ultimoPrecio(db, queryUltimoPrecio.parse({ id_producto: 11 }))?.unidad_comercial).toBeNull();
    });

    it('el trigger rechaza inserciones directas sin unidad o con unidad ajena al producto', () => {
        const db = crearDbAislada();
        const sugarId = (db.prepare(
            'SELECT id_producto FROM identidades_productos WHERE codigo_estable=?'
        ).get('prod-cana-azucar') as { id_producto: number }).id_producto;

        expect(() => db.prepare(
            'INSERT INTO historial_precios (id_producto, id_canal, fecha, precio_venta) VALUES (?, NULL, ?, ?)'
        ).run(sugarId, '2026-11-27', 9)).toThrow();
        expect(() => db.prepare(
            'INSERT INTO historial_precios (id_producto, id_canal, fecha, precio_venta, unidad_comercial) VALUES (?, NULL, ?, ?, ?)'
        ).run(sugarId, '2026-11-27', 9, 'CAJA')).toThrow();
        expect(db.pragma('foreign_key_check')).toEqual([]);
    });
});
