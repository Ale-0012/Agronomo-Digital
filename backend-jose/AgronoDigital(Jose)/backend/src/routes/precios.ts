import { Router } from 'express';
import db from '../db';
import { validar } from '../middleware/validar';
import { protegerRuta } from '../middleware/auth';
import { ErrorHttp } from '../middleware/errores';
import {
    queryPreciosPaginada,
    queryUltimoPrecio,
    crearPrecioSchema,
    type CrearPrecioBody
} from '../schemas/precios';
import { idParams } from '../schemas/comunes';
import { usuarioActual } from '../auth/tipos';
import { listarPrecios, registrarPrecio, ultimoPrecio } from '../services/precios';

const router = Router();

router.get(
    '/precios',
    protegerRuta,
    validar(queryPreciosPaginada, 'query'),
    (req, res) => {
        const usuario = usuarioActual(res);
        void usuario;

        const q = res.locals.query as ReturnType<typeof queryPreciosPaginada.parse> & {
            limit: number;
            offset: number;
        };
        const { precios, total } = listarPrecios(db, q);

        res.json({
            precios,
            total,
            limit: q.limit,
            offset: q.offset,
            aviso_deprecado:
                'precio_venta_quintal esta obsoleto: usara precio_venta. ' +
                'El alias se quita en una version futura.'
        });
    }
);

router.post('/precios', protegerRuta, validar(crearPrecioSchema), (req, res) => {
    const body = req.body as CrearPrecioBody;
    const result = registrarPrecio(db, body);
    const respuesta: Record<string, unknown> = {
        mensaje: 'Precio registrado',
        id_precio: result.id_precio,
        id_producto: result.id_producto,
        producto_id: result.producto_id,
        id_dashboard: result.id_dashboard,
        id_canal: result.id_canal,
        modalidad: result.modalidad,
        unidad_comercial: result.unidad_comercial,
        precio_venta: result.precio_venta,
        precio_venta_quintal: result.precio_venta_quintal,
        fecha: result.fecha
    };

    if (result.nombreViejoUsado) {
        respuesta.aviso_deprecado =
            'Se guardo con el campo viejo precio_venta_quintal. ' +
            'Usa precio_venta: el nombre quintal no aplica a todos los productos.';
    }

    res.status(201).json(respuesta);
});

router.get(
    '/precios/ultimo',
    protegerRuta,
    validar(queryUltimoPrecio, 'query'),
    (req, res) => {
        const q = res.locals.query as ReturnType<typeof queryUltimoPrecio.parse>;
        const row = ultimoPrecio(db, q);

        if (!row) {
            res.json({
                precio_venta: null,
                precio_venta_quintal: null,
                unidad_comercial: q.unidad_comercial ?? null,
                mensaje: 'Ese producto todavia no tiene precio registrado'
            });
            return;
        }

        res.json({
            precio_venta: row.precio_venta,
            precio_venta_quintal: row.precio_venta,
            id_precio: row.id_precio,
            id_producto: row.id_producto,
            producto_id: row.producto_id,
            id_dashboard: row.id_dashboard,
            id_canal: row.id_canal,
            unidad_comercial: row.unidad_comercial,
            fecha: row.fecha
        });
    }
);

router.delete(
    '/precios/:id',
    protegerRuta,
    validar(idParams, 'params'),
    (req, res) => {
        const { id } = req.params as unknown as { id: number };

        const result = db.prepare(
            'DELETE FROM historial_precios WHERE id_precio = ?'
        ).run(id);

        if (result.changes === 0) {
            throw new ErrorHttp(404, 'Precio no encontrado');
        }

        res.json({ mensaje: 'Precio eliminado' });
    }
);

export default router;
