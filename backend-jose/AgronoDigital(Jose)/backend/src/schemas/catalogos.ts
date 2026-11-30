// Filtros de los catalogos de insumos.

import { z } from 'zod';

/** GET /insumos?id_categoria_insumo=3 */
export const queryInsumos = z.object({
    id_categoria_insumo: z.coerce.number().int().positive().optional()
});

/** El default legado conserva el universo actual; maestro y todos son explícitos. */
export const queryProductos = z.object({
    catalogo: z.enum(['legado', 'maestro', 'todos']).default('legado')
});

/** GET /canales/:id/productos puede limitarse al catálogo del Dashboard. */
export const queryProductosCanal = queryProductos;
