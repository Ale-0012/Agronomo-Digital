# Pruebas de cat?logo estable y precios SQLite

**Estado:** las pruebas unitarias del cat?logo y de precios se ejecutan sobre archivos SQLite temporales bajo `os.tmpdir()`. No abren ni escriben `backend/data/agronomodigital.db`. La migraci?n 002 no se ejecuta como parte de estas pruebas.

## Pruebas preparadas/implementadas

- La inicializaci?n aislada produce 15 IDs Dashboard distintos y 15 c?digos estables distintos.
- Ca?a tiene una sola identidad de producto, una sola fila de producto y unidades QUINTAL/LIBRA.
- Los IDs internos 11?14 permanecen como Cacao/Yuca/Ayote/Pepino; no aparecen en el mapeo del Dashboard.
- El seed heredado usa inserci?n sin sobrescritura para IDs existentes.
- Se verifican las 16 relaciones producto/unidad.
- POST rechaza monto sin `unidad_comercial`, normaliza espacios/may?sculas y mantiene el alias legado del monto.
- Se rechaza usar a la vez `id_producto` y `producto_id`.
- Se registran producto+canal, solo producto, solo canal y gen?rico.
- Unidad asociada a producto se valida contra su lista habilitada; unidad sin producto se valida en el cat?logo global.
- El ?ltimo precio de Ca?a requiere unidad y separa QUINTAL de LIBRA.
- Una observaci?n hist?rica con unidad NULL se conserva, mantiene identidad legacy y no se convierte en ?ltimo precio de unidad conocida.
- Los triggers rechazan inserciones directas sin unidad y relaciones producto/unidad no permitidas.
- Se verifica `foreign_key_check` en la base aislada.

## Migraci?n 002 a?n no ejecutada

Antes de autorizarla en una base real, preparar fixture antiguo de 14 productos y ejecutar en una copia aislada (en una etapa de pruebas autorizada): preflight, referencias de siembras/publicaciones/estimaciones/requerimientos, historial previo, respaldo, transacci?n, postcondiciones y rollback por fallo simulado. Los registros/relaciones de IDs 11?14 deben coincidir exactamente antes y despu?s. Las filas preexistentes de historial deben continuar con unidad NULL.

## Pruebas API antes del despliegue coordinado

1. `GET /productos` y `GET /productos?catalogo=maestro`: compatibilidad de campos, 15 productos mapeados, unidades y categor?as de presentaci?n.
2. `GET /canales/:id/productos?catalogo=maestro`: productos con historial del canal y unidades.
3. `POST /precios` con los cuatro alcances; token JWT requerido; sin unidad, c?digo global inv?lido y unidad no habilitada deben responder 400.
4. Registrar QUINTAL y LIBRA para Ca?a; filtrar cada serie y consultar su ?ltimo precio por separado.
5. Consultar hist?ricos de Cacao/Yuca/Ayote/Pepino por IDs/c?digos legacy y comprobar que no se asignan a productos maestros.
6. `GET /precios` conserva `precios/total/limit/offset`, aliases, filas legacy NULL, filtros de modalidad/unidad/per?odo y paginaci?n.
7. `GET /precios/ultimo` mantiene consulta legacy num?rica de unidad ?nica, requiere unidad si hay m?s de una y admite CANAL/GENERICO expl?citos.
8. Confirmar que aplicaci?n Jes?s y Dashboard env?an `unidad_comercial` en cada POST antes del despliegue.

No ejecutar `npm run migrate`; no usar los archivos de migraci?n con una base de pruebas dentro de la tarea actual.
