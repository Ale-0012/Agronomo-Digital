# Preparaci?n: cat?logo estable y unidades de precios en SQLite

**Estado: c?digo y SQL preparados; no ejecutados ni desplegados.** El runner dedicado no se llama al arrancar la API. No se us? npm run migrate ni se escribi? en la base de trabajo.

## Modelo aprobado

- `productos.id_producto` se conserva como clave interna hist?rica.
- `identidades_productos` asigna a cada producto un `codigo_estable`; para el cat?logo maestro tambi?n asigna `id_dashboard` (1?15), `nombre_dashboard` y `categoria_dashboard`.
- Los productos heredados con IDs 11?14 conservan sus filas e identidades: `legacy-cacao`, `legacy-yuca`, `legacy-ayote` y `legacy-pepino`. No se renombrar?n, borrar?n ni reasignar?n.
- Para los productos maestros 11?15 se crean filas nuevas de `productos` con IDs internos generados. El ID Dashboard 11 de Ca?a es solo un mapeo y no su ID interno.
- Un cat?logo global `unidades_comerciales` valida unidades de registros sin producto. `unidades_comerciales_producto` limita unidades cuando s? hay producto.
- `historial_precios.unidad_comercial` queda nullable para preservar filas hist?ricas antiguas. La API rechaza nuevas altas sin unidad. En precios asociados a producto valida la relaci?n; sin producto valida el cat?logo global.
- Los cuatro alcances se derivan de la nulidad de `id_producto`/`id_canal`: producto+canal, producto, canal y gen?rico. No se inventa producto para los dos ?ltimos.
- No se a?aden conversiones, moneda, tipo_precio ni mercado en esta etapa. Los valores no documentados permanecen sin inferir.

## Unidades maestras

1?4 QUINTAL (100 lb); 5 CAJA; 6 CAJA; 7 SACO; 8 JABA; 9 CIENTO; 10 QUINTAL; 11 QUINTAL y LIBRA; 12 QUINTAL (100 lb); 13 LIBRA; 14 LIBRA; 15 BOTELLA. No se guardan equivalencias f?sicas ni se convierten precios.

## Base nueva

Usar ?nicamente el inicializador expl?cito `backend/scripts/sqlite-initialize-catalogo.cjs`, que requiere `--apply --db <ruta>`. Ejecuta en transacci?n `schema.sql`, el seed heredado de `catalogos.sql` y `catalogo_maestro_base_nueva.sql`; comprueba que la base no tenga datos y valida 15 mapeos maestros, 4 identidades hist?ricas, 16 parejas producto/unidad y claves for?neas. No est? conectado al servidor.

El seed heredado usa `ON CONFLICT DO NOTHING`: una vez sembrada una identidad, volver a cargarlo no actualiza ni sobrescribe su fila. El listado de Dashboard se pide con `GET /productos?catalogo=maestro`; sin filtro, el API conserva el universo legado (productos internos 1?14). `?catalogo=todos` devuelve la uni?n de maestro y legacy.

## Base existente

La migraci?n `002_catalogo_estable_unidades_precios_sqlite.sql` requiere exactamente el cat?logo anterior de IDs 1?14. Registra IDs 1?10 con sus identidades maestras y los IDs 11?14 como hist?ricos, sin cambiar sus filas. Inserta productos maestros nuevos usando IDs internos autogenerados y deja la unidad operacional heredada intacta. Agrega el campo de unidad al historial sin asignar unidades a filas existentes.

El runner `sqlite-migrate-catalogo.cjs` es de inspecci?n por defecto. Con `--apply` crea un respaldo verificable, bloquea estado parcial/legado incompatible, prevalida el cat?logo, aplica transaccionalmente, verifica identidad hist?rica, unidades e integridad y registra versi?n. La instrucci?n `--apply` no se ejecut? en esta etapa.

La base SQLite actualmente presente en el workspace tiene esquema y cero filas de productos, canales e historial. No cumple el preflight de upgrade; la ruta futura ser?a el inicializador de base sin datos, despu?s de verificar que ninguna otra tabla tenga informaci?n que deba conservarse.

## Contrato API preparado

- `GET /productos`: conserva campos anteriores y agrega clave estable, ID Dashboard, nombre/categor?a de presentaci?n y `unidades_comerciales`; filtro opcional `catalogo=maestro` limita a los 15.
- `GET /canales/:id/productos`: conserva el criterio actual de ?con historial en este canal? y a?ade los metadatos/unidades; admite el mismo filtro.
- `POST /precios`: exige unidad; acepta `producto_id` estable o `id_producto` num?rico legado, opcionalmente canal; mantiene los alias de monto existentes. Los 4 alcances se permiten.
- `GET /precios`: conserva paginaci?n y filtros heredados; a?ade c?digo estable, modalidad, filtro de unidad y per?odo. Los hist?ricos sin unidad retornan NULL.
- `GET /precios/ultimo`: mantiene ID num?rico y acepta c?digo estable; unidad expl?cita para producto con varias unidades. Las consultas canal-only/gen?ricas usan modalidad y unidad.
- Todas las rutas de precios siguen requiriendo JWT; el cat?logo sigue p?blico.

El c?digo local contiene validaci?n estricta, pero no se despleg?. El corte se realizar? coordinadamente: primero actualizar y verificar los clientes, luego detener escrituras y desplegar API/esquema compatibles en la ventana aprobada. No activar una instancia de esta API contra esquema sin migrar.

## Solicitudes que deben actualizar los clientes

**Dashboard de Yenifer:** cada solicitud `POST /precios` debe incluir `unidad_comercial` can?nica (se aceptan min?sculas/espacios porque se normalizan). Para producto del maestro debe preferir `producto_id` estable, sin enviar a la vez `id_producto`; canal y producto siguen siendo opcionales conforme a modalidad. Las llamadas de Ca?a a `GET /precios/ultimo` deben indicar QUINTAL o LIBRA.

**Aplicaci?n de Jes?s:** cada llamada existente a `POST /precios`, sea que env?e `id_producto` o no, debe a?adir `unidad_comercial`. Puede conservar temporalmente `precio_venta_quintal`, pero ese alias no fija unidad. Para el cliente heredado pueden mantenerse los IDs internos existentes. No se tuvo acceso al c?digo de esa aplicaci?n ni al Dashboard, as? que no se afirman nombres concretos de archivos consumidores.

## Secuencia futura de despliegue

1. Auditar en ambos clientes todos los POST a `/precios` y a?adir unidad expl?cita; actualizar consultas de Ca?a al filtrar unidad.
2. Probar cliente y API contra una base aislada con los cuatro alcances y verificar payloads.
3. Confirmar destino de producci?n, `DB_PATH`, backup y resultado del preflight de solo lectura. No correr `npm run migrate`.
4. Abrir ventana sin escrituras; respaldar SQLite de forma verificable.
5. Aplicar solo la ruta correspondiente (inicializaci?n sin datos o upgrade legado) con runner dedicado.
6. Desplegar la API preparada; probar JWT, cat?logo, unidades, historia, filtros y compatibilidad; reabrir escrituras solo si pasan.

## Pendientes

- Confirmar los valores internos de `tipo_producto` para az?car y l?cteos; la etiqueta visible est? mapeada por producto sin reescribir tipos heredados.
- Confirmar si el endpoint de productos por canal debe reflejar historial (comportamiento conservado) o disponibilidad configurada.
- Completar en otra etapa tipo de precio, moneda, mercado y fuente; la implementaci?n actual no atribuye esos valores.
- Acordar hosting persistente. En Vercel Functions no se debe tratar el archivo local ni `/tmp` como base duradera.
