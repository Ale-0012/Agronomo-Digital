// Validaciones de consulta y escritura del historial de precios.

import { z } from 'zod';
import { fechaISO, idCanalOpcional, idProductoOpcional, montoPositivo, paginacion } from './comunes';

export const MODALIDADES_PRECIO = ['PRODUCTO_CANAL', 'PRODUCTO', 'CANAL', 'GENERICO'] as const;
export const modalidadPrecio = z.enum(MODALIDADES_PRECIO);

const codigoProducto = z.string().trim().min(1).max(100).regex(
    /^[-a-z0-9]+$/,
    'producto_id debe ser un código estable en minúsculas'
);

export const unidadComercial = z.string({ message: 'unidad_comercial es obligatoria' })
    .trim()
    .min(1, 'unidad_comercial es obligatoria')
    .max(40)
    .transform((valor) => valor.toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9_]+$/, 'unidad_comercial tiene un formato inválido'));

/** Filtros de GET /precios. Los filtros de alcance nulo usan modalidad. */
const queryPreciosBase = z.object({
    id_producto: idProductoOpcional,
    producto_id: codigoProducto.optional(),
    id_canal: idCanalOpcional,
    modalidad: modalidadPrecio.optional(),
    unidad_comercial: unidadComercial.optional(),
    desde: fechaISO.optional(),
    hasta: fechaISO.optional()
});

function validarFiltrosPrecios(q: z.infer<typeof queryPreciosBase>, ctx: z.RefinementCtx): void {
    if (q.id_producto !== undefined && q.producto_id !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['producto_id'], message: 'Usa id_producto o producto_id, no ambos' });
    }
    if (q.desde && q.hasta && q.desde > q.hasta) {
        ctx.addIssue({ code: 'custom', path: ['hasta'], message: 'hasta debe ser igual o posterior a desde' });
    }
    const tieneProducto = q.id_producto !== undefined || q.producto_id !== undefined;
    if (q.modalidad === 'GENERICO' && (tieneProducto || q.id_canal !== undefined)) {
        ctx.addIssue({ code: 'custom', path: ['modalidad'], message: 'GENERICO no admite producto ni canal' });
    }
    if (q.modalidad === 'CANAL' && (tieneProducto || q.id_canal === undefined)) {
        ctx.addIssue({ code: 'custom', path: ['modalidad'], message: 'CANAL requiere solo id_canal' });
    }
    if (q.modalidad === 'PRODUCTO' && (!tieneProducto || q.id_canal !== undefined)) {
        ctx.addIssue({ code: 'custom', path: ['modalidad'], message: 'PRODUCTO requiere producto y no admite canal' });
    }
    if (q.modalidad === 'PRODUCTO_CANAL' && (!tieneProducto || q.id_canal === undefined)) {
        ctx.addIssue({ code: 'custom', path: ['modalidad'], message: 'PRODUCTO_CANAL requiere producto e id_canal' });
    }
}

export const queryPrecios = queryPreciosBase.superRefine(validarFiltrosPrecios);
export const queryPreciosPaginada = queryPreciosBase
    .extend(paginacion.shape)
    .superRefine(validarFiltrosPrecios);

export const queryUltimoPrecio = z.object({
    id_producto: idProductoOpcional,
    producto_id: codigoProducto.optional(),
    id_canal: idCanalOpcional,
    modalidad: modalidadPrecio.optional(),
    unidad_comercial: unidadComercial.optional()
}).superRefine((q, ctx) => {
    const tieneProducto = q.id_producto !== undefined || q.producto_id !== undefined;
    if (q.id_producto !== undefined && q.producto_id !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['producto_id'], message: 'Usa id_producto o producto_id, no ambos' });
    }
    if (tieneProducto && (q.modalidad === 'CANAL' || q.modalidad === 'GENERICO')) {
        ctx.addIssue({ code: 'custom', path: ['modalidad'], message: 'La modalidad no coincide con el producto enviado' });
    }
    if (!tieneProducto && q.modalidad !== 'CANAL' && q.modalidad !== 'GENERICO') {
        ctx.addIssue({ code: 'custom', path: ['modalidad'], message: 'Sin producto, modalidad debe ser CANAL o GENERICO' });
    }
    if (q.modalidad === 'CANAL' && q.id_canal === undefined) {
        ctx.addIssue({ code: 'custom', path: ['id_canal'], message: 'CANAL requiere id_canal' });
    }
    if (q.modalidad === 'GENERICO' && q.id_canal !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['id_canal'], message: 'GENERICO no admite id_canal' });
    }
    if (q.modalidad === 'PRODUCTO_CANAL' && q.id_canal === undefined) {
        ctx.addIssue({ code: 'custom', path: ['id_canal'], message: 'PRODUCTO_CANAL requiere id_canal' });
    }
    if (q.modalidad === 'PRODUCTO' && !tieneProducto) {
        ctx.addIssue({ code: 'custom', path: ['producto_id'], message: 'PRODUCTO requiere producto' });
    }
    if (q.modalidad === 'PRODUCTO' && q.id_canal !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['id_canal'], message: 'PRODUCTO no admite id_canal' });
    }
    if (q.modalidad === 'PRODUCTO_CANAL' && q.id_canal === undefined) {
        ctx.addIssue({ code: 'custom', path: ['id_canal'], message: 'PRODUCTO_CANAL requiere id_canal' });
    }
});

/**
 * Todos los precios nuevos exigen unidad comercial. Los IDs numéricos se
 * mantienen para clientes legados; producto_id es la clave estable nueva.
 * Omitir ambos IDs conserva los alcances CANAL y GENERICO.
 */
export const crearPrecioSchema = z
    .object({
        id_producto: idProductoOpcional,
        producto_id: codigoProducto.optional(),
        id_canal: idCanalOpcional,
        fecha: fechaISO,
        unidad_comercial: unidadComercial,
        precio_venta: montoPositivo.optional(),
        precio_venta_quintal: montoPositivo.optional()
    })
    .refine((d) => d.id_producto === undefined || d.producto_id === undefined, {
        message: 'Usa id_producto o producto_id, no ambos',
        path: ['producto_id']
    })
    .refine((d) => d.precio_venta !== undefined || d.precio_venta_quintal !== undefined, {
        message: 'Falta el precio: manda precio_venta',
        path: ['precio_venta']
    })
    .transform((d) => ({
        id_producto: d.id_producto,
        producto_id: d.producto_id,
        id_canal: d.id_canal ?? null,
        fecha: d.fecha,
        unidad_comercial: d.unidad_comercial,
        precio_venta: d.precio_venta ?? d.precio_venta_quintal!,
        nombreViejoUsado: d.precio_venta === undefined
    }));

export type CrearPrecioBody = z.infer<typeof crearPrecioSchema>;
export type QueryPrecios = z.infer<typeof queryPrecios>;
export type QueryUltimoPrecio = z.infer<typeof queryUltimoPrecio>;
