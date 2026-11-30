# Backend de AgrónomoDigital — José

API REST de AgrónomoDigital construida con Node.js, TypeScript, Express y SQLite. Provee autenticación JWT, catálogos públicos, gestión de parcelas y siembras, historial de precios de venta, publicaciones y estimaciones de costos de insumos.

## 1. Tecnologías

- Node.js y TypeScript.
- Express 5.
- SQLite mediante `better-sqlite3`.
- JWT (`jsonwebtoken`) y `bcryptjs` para autenticación y contraseñas.
- Zod para validación de configuración, parámetros y cuerpos.
- CORS para permitir los frontends.
- `dotenv`, Pino y `pino-http` para configuración y logs.
- Vitest para pruebas unitarias.

Las versiones publicadas en `package.json` son rangos: Express `^5.2.1`, `better-sqlite3` `^12.10.1`, TypeScript `^7.0.2`, entre otras. El lockfile fija las versiones instaladas. La dependencia nativa `better-sqlite3` requiere una versión de Node compatible con sus binarios.

## 2. Estructura

```text
backend/
├── data/                         # Bases SQLite y archivos WAL/SHM locales
├── propuestas/                   # Semillas y propuestas de catálogo
├── pruebas/
│   ├── e2e.js
│   ├── instalacion.js
│   └── unitarias/                # Pruebas de catálogo, cálculos, precios y publicaciones
├── scripts/
│   ├── sqlite-initialize-catalogo.cjs # Inicializador explícito de base limpia
│   ├── sqlite-migrate-catalogo.cjs
│   ├── sqlite-migrate-insumos-catalogo.cjs
│   └── ingerir_precios_mag.py     # Ingesta específica desde guía MAG 2023
├── src/
│   ├── auth/                     # Tipos/normalización de usuario autenticado
│   ├── config/                   # Variables de entorno y constantes de unidades
│   ├── middleware/               # JWT, validación y errores HTTP
│   ├── migraciones/              # Migraciones del backend
│   ├── routes/                   # Rutas Express
│   ├── schemas/                  # Esquemas Zod
│   ├── services/                 # Consultas y lógica de negocio
│   ├── app.ts                    # CORS, health y montaje de rutas
│   ├── db.ts                     # Apertura de SQLite desde DB_PATH
│   └── server.ts                 # Arranque en PUERTO
├── schema.sql                    # Esquema SQLite
├── catalogos.sql                 # Catálogo legacy de compatibilidad
├── catalogos_insumos_maestro.sql # Insumos de ejemplo por clave estable del maestro
├── .env.example
└── package.json
```

## 3. Instalación y comandos

Desde la carpeta `backend`:

```bash
npm install
npm run dev
```

`npm run dev` arranca `tsx watch src/server.ts`. Para compilar TypeScript y luego arrancar el resultado:

```bash
npm run build
npm start
```

Otros scripts declarados en `package.json`:

```bash
npm run typecheck
npm run test:unit
npm test
npm run test:instalacion
```

Las pruebas están en `pruebas/unitarias/`, `pruebas/e2e.js` y `pruebas/instalacion.js`. La existencia de estos scripts no implica que se hayan ejecutado ni que hayan pasado; los resultados comprobados de esta revisión se detallan en la sección de validaciones.

## 4. Configuración del servidor y SQLite

El backend carga `.env` al arrancar. Variables principales:

En un entorno nuevo, si `.env` todavía no existe, se puede partir del ejemplo con `Copy-Item .env.example .env` en PowerShell o `cp .env.example .env` en macOS/Linux; después se deben revisar `DB_PATH`, `PUERTO`, CORS y `JWT_SECRETO` antes de arrancar. No sobrescriba un `.env` existente sin revisar su base seleccionada.

| Variable | Uso |
|---|---|
| `PUERTO` | Puerto HTTP; en desarrollo local usa 3003. |
| `DB_PATH` | Ruta SQLite; relativa a la carpeta desde donde se ejecuta el backend si no es absoluta. |
| `JWT_SECRETO` | Clave de firma JWT; obligatoria, mínimo 16 caracteres. Debe mantenerse local y secreta. |
| `NODE_ENV` | `development`, `test` o `production`. |
| `CORS_ORIGENES` | Lista de orígenes permitidos separada por comas. Cada origen debe coincidir con protocolo, host y puerto del navegador. Vacía significa permitir cualquier origen. |
| `LOG_LEVEL` | Nivel de logs. |
| `HECTAREAS_POR_MANZANA` | Factor de conversión; el valor de referencia en El Salvador es `0.6989`. |

Configuración de desarrollo usada actualmente en el `.env` local (sin documentar ni exponer la clave JWT):

```dotenv
PUERTO=3003
DB_PATH=./data/agronomodigital_integracion.db
NODE_ENV=development
CORS_ORIGENES=
HECTAREAS_POR_MANZANA=0.6989
```

`CORS_ORIGENES` vacío permite cualquier origen y es conveniente solo para desarrollo. Para limitar los dos frontends locales, configure sus orígenes completos, por ejemplo `http://localhost:5173,http://localhost:3000`. La URL del frontend Yenifer se configura con `VITE_API_BASE_URL` y por defecto usa `http://localhost:3003`. Nunca publique `.env` ni el secreto JWT.

### Base original y base de integración

- `data/agronomodigital.db` es el archivo original existente con estructura/catálogo anteriores; no debe seleccionarse para el dashboard integrado.
- `data/agronomodigital_integracion.db` es la base independiente seleccionada por `DB_PATH` en el `.env` local actual. La configuración observada usa esa base con el puerto 3003.
- El servidor abre la ruta indicada por `DB_PATH`; no selecciona ni combina automáticamente las otras bases.
- `schema.sql` describe el esquema, pero `src/db.ts` solo abre SQLite y activa WAL y claves foráneas. No ejecuta el esquema ni las migraciones al iniciar.

El inicializador `scripts/sqlite-initialize-catalogo.cjs` requiere `--db <ruta>`. Sin `--apply` no escribe. Con `--apply` crea una base nueva e incorpora esquema, supercatálogo y semilla demostrativa de insumos en una transacción. Para actualizar la base de integración existente, use `npm run migrate:insumos -- --db data/agronomodigital_integracion.db` primero en modo de inspección; añada `--apply` solo para ejecutar la migración. La migración valida los 15 códigos estables, exige que las tablas de insumos estén vacías, crea un respaldo y no modifica productos, usuarios ni precios anteriores.

La semilla de insumos contiene 19 artículos y dosis de demostración solamente para los 10 cultivos con datos existentes. Los nuevos productos de caña, maicillo y lácteos quedan sin receta hasta que se carguen dosis verificadas; no se inventan recomendaciones. Los precios de ejemplo no son cotizaciones oficiales. La base del supercatálogo y el seed de insumos usan `producto_id` estable, no asumen el significado de IDs de una tabla antigua.

## 5. Catálogo maestro e identificadores

`GET /productos?catalogo=maestro` expone 15 productos con identidad compartida. La respuesta incluye `id_producto`, datos canónicos del producto, `producto_id`, `id_dashboard`, metadatos de presentación y `unidades_comerciales`.

- `id_producto`: clave numérica interna de la tabla `productos`, usada por las rutas del backend.
- `id_dashboard`: ID de presentación compartido con Yenifer, del 1 al 15.
- `producto_id`: clave estable de texto que permite vincular las aplicaciones sin comparar nombres.
- Los IDs internos 11–14 corresponden a identidades históricas legacy (cacao, yuca, ayote y pepino) en la semilla de integración. No deben reutilizarse para productos maestros nuevos.
- En la semilla, los IDs Dashboard 1–10 se relacionan con IDs internos 1–10; los Dashboard 11–15 se relacionan con IDs internos 15–19.

| ID Dashboard | `id_producto` | `producto_id` |
|---:|---:|---|
| 1 | 1 | `prod-maiz-blanco` |
| 2 | 2 | `prod-maiz-amarillo` |
| 3 | 3 | `prod-frijol-rojo-seda` |
| 4 | 4 | `prod-arroz-blanco-grano-de-oro` |
| 5 | 5 | `prod-tomate-cocina` |
| 6 | 6 | `prod-chile-verde-dulce` |
| 7 | 7 | `prod-loroco` |
| 8 | 8 | `prod-platano-maduro-verde` |
| 9 | 9 | `prod-naranja` |
| 10 | 10 | `prod-cafe-oro` |
| 11 | 15 | `prod-cana-azucar` |
| 12 | 16 | `prod-maicillo-sorgo` |
| 13 | 17 | `prod-quesillo-especial-pupusero` |
| 14 | 18 | `prod-queso-duro-viejo-malla` |
| 15 | 19 | `prod-leche-cruda` |

## 6. Endpoints implementados

Todos los paths se sirven desde la raíz del host y puerto configurados; no hay un prefijo `/api` en `src/app.ts`.

### Públicos

| Método y ruta | Función |
|---|---|
| `GET /` | Mensaje de bienvenida. |
| `GET /health` | Estado del proceso y prueba de consulta a SQLite. |
| `POST /registro` | Crea una cuenta. |
| `POST /login` | Valida credenciales y entrega JWT. |
| `GET /productos` | Catálogo de productos; admite filtro de catálogo, incluido `catalogo=maestro`. |
| `GET /categorias-insumos` | Categorías disponibles de insumos. |
| `GET /insumos` | Insumos activos; admite filtro por categoría. |
| `GET /productos/:id/requerimientos` | Requerimientos de cultivo registrados para el ID interno. |
| `GET /fuentes-precio` | Fuentes y conteo de precios de insumos asociados. |
| `GET /canales` | Canales de venta. |
| `GET /canales/:id/productos` | Productos asociados a un canal. |

### Protegidos con JWT

Las siguientes rutas requieren `Authorization: Bearer <token>`:

| Rutas | Métodos implementados |
|---|---|
| `/parcelas`, `/parcelas/:id` | `GET`, `POST`, `PUT`, `DELETE` según la ruta. |
| `/parcelas/:id/siembras`, `/siembras/:id` | `GET`, `POST`, `DELETE`. |
| `/parcelas/:id/disponible` | `GET`. |
| `/estimaciones`, `/estimaciones/:id` | `GET`, `POST` en `/estimaciones`; `GET` por ID. |
| `/precios`, `/precios/ultimo`, `/precios/:id` | `GET` y `POST` en `/precios`, `GET` último precio, `DELETE` por ID. |
| `/publicaciones`, `/publicaciones/:id/estado` | `GET`, `POST` en `/publicaciones`; `GET` y `PUT` estado. |

Los métodos de escritura anteriores están implementados, pero esta documentación no los ejecutó.

## 7. Autenticación JWT

`POST /registro` valida usuario, nombre, correo y contraseña y guarda la contraseña con bcrypt. `POST /login` acepta identificador o los campos de usuario/correo previstos por el esquema; responde con `token`, `mensaje` y `usuario` en el nivel superior.

El middleware `protegerRuta` exige el esquema `Bearer`, valida la firma y obtiene el usuario del token. Los tokens se firman con `JWT_SECRETO` y tienen una duración de dos horas. Una clave ausente o menor de 16 caracteres impide arrancar el servidor.

## 8. Fuentes, insumos, precios y estimaciones

Las tablas de ingesta de estimaciones incluyen `fuentes_precio`, `insumos`, `requerimientos_cultivo` y `precios_insumos`. El esquema restringe `unidad_base` de insumos a `kg`, `litro` o `unidad`; las cantidades de requerimientos se expresan por hectárea. Los precios llevan una fuente y fechas de vigencia.

Los GET públicos de fuentes, insumos y requerimientos permiten consultar esos catálogos. **No hay rutas REST de escritura declaradas para registrar fuentes, insumos, requerimientos o precios de insumos.** `POST /precios` registra historial de precios de venta; no equivale a insertar en `precios_insumos`, que usa el estimador.

### Contrato y alcance de `POST /estimaciones`

Es una ruta protegida que guarda una estimación y su detalle en SQLite. Recibe:

```json
{
  "id_producto": 1,
  "superficie": 1.5,
  "id_fuente": 1,
  "unidad_superficie": "hectarea"
}
```

`id_producto`, `superficie` e `id_fuente` son obligatorios; `unidad_superficie` admite `hectarea` o `manzana` y por defecto usa `hectarea`; `id_parcela` es opcional. El ejemplo solo describe la forma del contrato: no representa IDs/fuentes necesariamente existentes.

El backend busca los requerimientos activos del producto y precios vigentes para todos sus insumos en la fuente indicada. Si no hay dosis o falta algún precio vigente, devuelve conflicto y no puede calcular el desglose. Convierte la superficie a hectáreas con `HECTAREAS_POR_MANZANA`, calcula subtotales y devuelve `total_estimado`, `detalle`, `fuente`, `moneda`, `advertencia`, `datos_ejemplo` y alcance `solo_insumos`. El resultado no incluye mano de obra, maquinaria ni otros gastos.

El endpoint `GET /estimaciones` y el detalle `GET /estimaciones/:id` muestran el historial del usuario autenticado. No deben confundirse los precios de venta de `/precios` con los precios de insumos requeridos para esta estimación.

## 9. Estado actual e ingesta pendiente de Valeria

En las consultas GET de integración realizadas el 29 de noviembre de 2026:

- `GET /health` respondió `ok` y `base_datos=true` en `http://localhost:3003`.
- `GET /productos?catalogo=maestro` devolvió 15 productos.
- `GET /fuentes-precio` devolvió 0 fuentes y `GET /insumos` devolvió 0 insumos.
- `GET /productos/:id/requerimientos` devolvió 0 requerimientos para cada uno de los 15 IDs internos del catálogo.

Con esos datos, el catálogo está disponible pero las estimaciones no están listas para producir un cálculo útil. No se ejecutaron POST, builds, migraciones ni scripts de inicialización durante estas verificaciones. Los scripts de pruebas existen, pero no se reporta aquí un resultado automatizado.

La siguiente etapa de ingesta corresponde a Valeria. Debe coordinar y documentar:

1. Fuentes con institución, título, fecha, URL y clasificación correcta como dato de ejemplo o dato real.
2. Insumos y unidades base respaldadas por la fuente.
3. Requerimientos/dosis por hectárea para cada producto que se vaya a estimar, asociados al `id_producto` interno correcto.
4. Precios unitarios por insumo y fuente, moneda y períodos de vigencia.
5. Verificación de las relaciones y cantidades con documentación técnica; no crear recetas o conversiones por inferencia.
6. Consultas GET de verificación antes de habilitar estimaciones para usuarios.

El script `scripts/ingerir_precios_mag.py` es una herramienta específica para extraer algunas referencias de una guía MAG 2023: requiere Python y PyMuPDF, escribe un archivo SQL y aplica ese SQL a la base indicada por `.env`. No es un importador general de la ingesta actual, fija IDs de insumo y una fecha de referencia de 2023, requiere revisar su correspondencia con la base de integración y puede escribir datos. No ejecutarlo como paso automático ni asumir que completa fuentes, recetas e insumos.

## 10. CORS y ejecución conjunta

El `.env` de integración actual configura el backend en el puerto 3003. Para que los frontends locales puedan conectarse, sus URLs base deben apuntar a `http://localhost:3003` y sus orígenes deben estar permitidos por `CORS_ORIGENES`. Si se cambia el puerto de Vite o Next.js, actualice la lista CORS. No deje CORS abierto en una instancia pública.

## 11. Validaciones y pruebas

En esta revisión se hicieron únicamente consultas de lectura al backend local, sin cambios de datos:

- Health: `ok`, base disponible.
- Catálogo maestro: 15 productos.
- Fuentes: 0; insumos: 0; requerimientos: 0 para los 15 productos.

No se ejecutaron `npm test`, `npm run test:unit`, `npm run test:instalacion`, `npm run typecheck` ni `npm run build` durante la actualización de este README. Los comandos están disponibles para una validación posterior, en un entorno y base de prueba elegidos explícitamente.

## Recursos

- [Express](https://expressjs.com/)
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- [Vitest](https://vitest.dev/)
