# AgronoDigital

## Documentación completa del backend

**Proyecto:** AgronoDigital — API de gestión agrícola para pequeños y medianos productores
**Versión:** noviembre de 2026
**Ámbito:** carpeta `backend/`
**Estado:** backend completo y verificado (typecheck, 15 pruebas unitarias, 73 E2E, instalación limpia 29/0)

> Este documento unifica la guía de instalación, el modelo de datos, los endpoints, el cálculo de estimaciones, la seguridad y la ingesta de precios. Es la fuente de verdad junto con el código en `backend/src/`.

---

## 1. Qué es AgronoDigital y qué problema resuelve

AgronoDigital es una API para pequeños y medianos productores agrícolas. Cada productor registra sus parcelas, anota lo que siembra en cada una y el sistema le **estima el costo de insumos** a partir de las dosis del cultivo y los precios vigentes de una fuente oficial (o de un archivo de ejemplo, mientras tanto).

El problema de fondo no es tecnológico: un productor suele saber cuánto vendió, pero no cuánto le costó producir. Sin ese número no puede decidir si vender, a qué precio o qué cultivo conviene. La API responde:

- ¿Cuánto me cuesta producir esta siembra?
- ¿Cuál es el costo por hectárea y por quintal?
- ¿Con qué precios se calculó?

El repositorio contiene **únicamente el backend**. No hay interfaz gráfica; todo se prueba con HTTP (curl, Postman o `fetch`).

### 1.1 El recorrido de los datos

1. Se registra la cuenta (`POST /registro`).
2. Se crea una parcela (`POST /parcelas`): terreno con tamaño y unidad.
3. Se registra una siembra (`POST /parcelas/:id/siembras`): cultivo, superficie, ciclo.
4. Se pide una estimación (`POST /estimaciones`): cultivo + superficie + fuente de precios.
5. El servidor busca las dosis y los precios, calcula y guarda el total con detalle.

Cada paso usa el identificador que devolvió el anterior.

### 1.2 Multiusuario

Cada usuario ve solo sus parcelas, siembras y estimaciones. El aislamiento está en cada consulta. La API responde `404` (no `403`) cuando un recurso existe pero pertenece a otro usuario, para no filtrar su existencia.

---

## 2. Arquitectura

### 2.1 Tecnologías

| Herramienta | Uso |
|---|---|
| Node.js 20+ / TypeScript | Servidor |
| Express 5 | Rutas HTTP |
| MySQL 8+ (probado en 9.6) | Base de datos |
| `mysql2` | Driver con pool de conexiones |
| `zod` | Validación de entrada |
| `bcryptjs` | Hash de contraseñas (10 rondas) |
| `jsonwebtoken` | Tokens de sesión |
| `pino` | Logging estructurado |
| `tsx` | Ejecución en desarrollo |
| `vitest` | Pruebas unitarias |

### 2.2 Capas

```
Petición HTTP
  ├─ CORS + Pino (registro de la petición)
  ├─ Router (src/routes/*.ts)          ¿qué ruta es?
  ├─ Autenticación (protegerRuta)     ¿quién es?
  ├─ Validación (Zod)                 ¿los datos son válidos?
  ├─ Servicio (src/services/*.ts)     lógica y cálculos
  ├─ Base de datos (pool de mysql2)
  └─ Respuesta JSON / manejador de errores
```

`app.ts` construye la aplicación y la exporta sin abrir puerto. `server.ts` la monta en un puerto y gestiona el apagado limpio. Así las pruebas unitarias corren sin MySQL ni servidor.

### 2.3 Estructura de archivos

```
backend/
├── src/
│   ├── app.ts, server.ts, db.ts, logger.ts
│   ├── auth/tipos.ts
│   ├── config/env.ts, constantes.ts
│   ├── middleware/auth.ts, errores.ts, validar.ts
│   ├── migraciones/correr.ts
│   ├── routes/ (auth, catalogos, parcelas, siembras, estimaciones, precios, mercado, consultas)
│   ├── schemas/ (validación Zod por recurso)
│   ├── services/ (calculos, consultas, estimaciones)
│   └── types/express.d.ts
├── pruebas/ (e2e.js, instalacion.js, unitarias/)
├── migraciones/ (001..005)
├── schema.sql, catalogos.sql, catalogos_insumos.sql, precios_mag_2023.sql
├── scripts/ingerir_precios_mag.py
└── datos/ (PDF fuente, gitignored)
```

---

## 3. Instalación

### 3.1 Requisitos

Node.js 20+, MySQL 8+ (probado en 9.6), npm.

### 3.2 Pasos

```bash
cd backend
npm install
cp .env.example .env       # Windows: copy .env.example .env
```

Editar `.env` con los datos reales de MySQL:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=tu_clave
DB_DATABASE=agronomodigital
JWT_SECRETO=una_clave_larga_y_aleatoria_de_16_caracteres_o_mas
NODE_ENV=development
PUERTO=3002
LOG_LEVEL=debug
CORS_ORIGENES=
HECTAREAS_POR_MANZANA=0.6989
```

Generar `JWT_SECRETO`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Crear la base e instalar (elige una opción):

**Opción A — con migraciones (recomendada):**

```bash
mysql -u root agronomodigital < schema.sql
mysql -u root agronomodigital < catalogos.sql
npm run migrate
mysql -u root agronomodigital < catalogos_insumos.sql
mysql -u root agronomodigital < precios_mag_2023.sql   # opcional: precios reales MAG
```

**Opción B — un solo archivo:**

```bash
mysql -u root agronomodigital < ../base_de_datos/esquema_final_sin_datos.sql
```

Arrancar:

```bash
npm run dev
curl http://localhost:3002/health
```

### 3.3 Variables validadas al arrancar

Todas las variables de entorno se validan en `src/config/env.ts`. Si falta una obligatoria o tiene formato inválido, el servidor no arranca y dice cuál es el problema.

---

## 4. Base de datos

16 tablas. Juego de caracteres `utf8mb4`.

| Tabla | Función |
|---|---|
| `usuarios` | Cuentas. `usuario` y `correo` únicos. `contrasena` guarda el hash bcrypt. |
| `parcelas` | Terrenos. Guarda tamaño y `unidad_superficie` (hectárea o manzana). |
| `siembras` | Un cultivo sembrado en una parcela, con superficie y ciclo. |
| `productos` | Catálogo de cultivos. |
| `canales_venta` | Catálogo de canales de venta. |
| `publicaciones` | Ofertas de mercado. |
| `historial_precios` | Precios de venta registrados. |
| `categorias_insumos` | Categorías del catálogo de insumos. |
| `insumos` | Insumos físicos y su unidad base. |
| `alias_insumos` | Equivalencias de nombres para la ingesta del documento oficial. |
| `fuentes_precio` | Registro de cada carga de precios (con hash del documento). |
| `precios_insumos` | Precio por unidad, con vigencia y fuente. |
| `requerimientos_cultivo` | Receta: dosis por hectárea de cada insumo por cultivo. |
| `estimaciones` | Estimación de costo de insumos guardada por usuario. |
| `estimaciones_detalle` | Detalle de insumos de una estimación. |
| `migraciones_aplicadas` | Control interno de migraciones ejecutadas. |

Las tablas `categorias_costos`, `transacciones_costos` y `produccion_parcelas` fueron eliminadas o renombradas.

---

## 5. Migraciones

Carpeta `backend/migraciones/`. El runner (`npm run migrate`) es idempotente: aplica solo las que no están registradas en `migraciones_aplicadas`.

| Archivo | Qué hace |
|---|---|
| `001_renombres.sql` | Renombres del modelo viejo. |
| `002_ciclos.sql` | Agrega `ciclo` a siembras/publicaciones. |
| `003_indices.sql` | Índices adicionales. |
| `004_usuario_login.sql` | Agrega `usuario` a `usuarios` (UNIQUE, NOT NULL). |
| `005_estimacion_insumos.sql` | Convierte `produccion_parcelas` en `siembras`, agrega `unidad_superficie`, crea las tablas de insumos, fuentes, precios, recetas y estimaciones. |

No se edita una migración ya aplicada; los cambios nuevos van en un archivo nuevo con el siguiente número.

---

## 6. Autenticación

### 6.1 Registro

`POST /registro` recibe `usuario`, `nombre`, `correo`, `contrasena`.

- `usuario`: 3 a 30 caracteres, empieza con letra, se guarda en minúsculas, único.
- `correo`: formato válido, se guarda en minúsculas, único.
- `contrasena`: 8 a 72 caracteres, sin `trim`.

La contraseña se hashea con `bcrypt.hash(contrasena, 10)` **antes** del `INSERT`. La consulta usa parámetros (`?`), no concatenación. La respuesta solo devuelve `id_usuario` y `usuario`.

La unicidad la garantiza la base con dos índices `UNIQUE`. No se hace `SELECT` antes del `INSERT` (evita condición de carrera).

### 6.2 Login

`POST /login` acepta `identificador` (usuario o correo), `usuario` o `correo`, más `contrasena`. Busca por `usuario = ? OR correo = ?` y verifica con `bcrypt.compare`. Responde `401` con el mismo mensaje para cuenta inexistente o contraseña incorrecta (evita enumeración de usuarios).

Devuelve un JWT con `id_usuario` y `nombre`. El token no contiene la contraseña.

### 6.3 Contraseñas

- Se guardan como hash bcrypt de 60 caracteres en `usuarios.contrasena` (`varchar(255)`).
- Nunca en texto plano, nunca en logs, nunca en respuestas.
- El cliente **no** hashea: envía la contraseña solo a `/registro` y `/login`, por HTTPS.
- Detalle completo en `documentacion/Contrasenas_Seguras_AgronoDigital.pdf`.

---

## 7. Modelo de dominio

### 7.1 Parcela vs. siembra

- **Parcela** = el terreno. Tiene tamaño y `unidad_superficie`.
- **Siembra** = un cultivo dentro del terreno, con su superficie, ciclo y producción. Un terreno de 5 manzanas con 3 de maíz y 2 de frijol son **dos siembras**, no dos parcelas.

`siembras.id_parcela` tiene `ON DELETE CASCADE`. Las publicaciones que se hicieron desde esa parcela quedan con `id_parcela = null`.

### 7.2 Unidades de superficie

`hectarea` o `manzana`. La conversión usa `HECTAREAS_POR_MANZANA` (por defecto `0.6989`, manzana salvadoreña). Se cambia en `.env` sin tocar código.

### 7.3 Estimación

Una estimación guarda: `id_usuario`, `id_producto`, `id_parcela` (opcional), `id_fuente` (obligatorio), `superficie`, `unidad_superficie`, `superficie_ha`, `total_estimado`, `alcance` (`solo_insumos`), `calculado_en`, y el detalle por insumo (`estimaciones_detalle`).

`id_parcela` es opcional porque se puede estimar antes de registrar la parcela. `id_fuente` es obligatorio para poder explicar después con qué precios se calculó.

---

## 8. Endpoints

### Públicos

`GET /`, `GET /health`, `POST /registro`, `POST /login`, `GET /productos`, `GET /canales`, `GET /canales/:id/productos`, `GET /insumos`, `GET /categorias-insumos`, `GET /productos/:id/requerimientos`, `GET /fuentes-precio`.

### Parcelas

`GET /parcelas`, `GET /parcelas/:id`, `POST /parcelas`, `PUT /parcelas/:id`, `DELETE /parcelas/:id`.

### Siembras

`GET /parcelas/:id/siembras`, `POST /parcelas/:id/siembras`, `DELETE /siembras/:id`.

### Estimaciones

`POST /estimaciones`, `GET /estimaciones`, `GET /estimaciones/:id`.

El cliente envía `id_producto`, `superficie`, `unidad_superficie`, `id_fuente` y opcionalmente `id_parcela`. El servidor busca las dosis y los precios; no acepta dosis ni precios del cliente (para que el número siga siendo una estimación basada en una fuente).

Errores propios: `409` si el cultivo no tiene dosis o la fuente no tiene precio para algún insumo; `404` si el cultivo, la fuente o la parcela no existen o no son del usuario.

### Precios de venta

`GET /precios`, `GET /precios/ultimo?id_producto=1&id_canal=1`, `POST /precios`, `DELETE /precios/:id`.

### Mercado (publicaciones)

`POST /publicaciones`, `GET /publicaciones`, `PUT /publicaciones/:id/estado`, `GET /publicaciones/:id/estado?estado=vendido`.

### Consultas auxiliares

`GET /parcelas/:id/disponible?id_producto=1&ciclo=actual`.

### Errores

Todo error de validación tiene la forma `{ error, detalles: [{ campo, problema }] }`. Los decimales llegan como cadena de texto (`"1600.00"`); el cliente debe convertirlos con `Number()`.

---

## 9. Cálculo de la estimación

```
superficie (ha) × dosis por hectárea × precio vigente = subtotal por insumo
suma de subtotales = total_estimado
```

- `superficie_ha` se calcula con `aHectareas(superficie, unidad)`.
- El precio vigente se busca en `precios_insumos` para la fuente elegida, con `vigente_desde <= hoy` y (`vigente_hasta IS NULL` o `>= hoy`). Si hay varias, gana la de `vigente_desde` más reciente.
- Si falta el precio de algún insumo de la receta, la estimación falla con `409`.
- El total se guarda junto con el detalle, porque un número suelto no explica de dónde salió.
- `datos_ejemplo` y `advertencia` se devuelven para que la interfaz repita el aviso cuando la fuente es de ejemplo.

---

## 10. Ingesta de precios (MAG 2023)

Fuente oficial: Guía de Precios de Insumos Agropecuarios 2023 del Ministerio de Agricultura y Ganadería (El Salvador), actualizada al 31/07/2023, IVA incluido.

- Script: `backend/scripts/ingerir_precios_mag.py`.
- Descarga/lee el PDF, extrae las tablas, empareja por ingrediente activo, calcula el precio por unidad base y genera `backend/precios_mag_2023.sql`.
- Crea la fuente 2 (`es_ejemplo = 0`) y carga precios para: Urea 46%, Glifosato, 2,4-D, Mancozeb y Cipermetrina.
- Las dosis (`requerimientos_cultivo`) siguen siendo de ejemplo (`es_ejemplo = 1`), porque esta guía no trae dosis por hectárea.
- El script es idempotente: `DELETE FROM precios_insumos WHERE id_fuente = 2` antes de insertar.

Para una guía nueva: reemplazar el PDF en `backend/datos/` y volver a correr el script.

---

## 11. Pruebas

```bash
npm run typecheck        # TypeScript sin errores
npm run test:unit        # pruebas unitarias (vitest)
npm run test:instalacion # instalación limpia en base temporal
npm test                 # E2E contra la API en el puerto 3002
```

La suite E2E cubre registro, login, parcelas, siembras, estimaciones de insumos, mercado, precios, permisos entre usuarios y borrado en cascada. Registra usuarios con correos únicos y los borra al terminar.

---

## 12. Seguridad

- `.env` no se comparte ni se sube a Git.
- `JWT_SECRETO` distinto por entorno; si se filtra, cualquiera firma tokens.
- `CORS_ORIGENES` vacío permite cualquier origen (útil en local; en producción fijar el dominio).
- HTTPS en producción: la contraseña viaja en el cuerpo de `/registro` y `/login`.
- Contraseñas con bcrypt (10 rondas). No usar MD5, SHA ni cifrado reversible.
- Volcados de la base con usuarios contienen hashes: tratarlos como información sensible.
- La API responde `404` (no `403`) para recursos ajenos, para no filtrar su existencia.

---

## 13. Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| `Unknown column 'usuario'` | Falta la migración 004. | `npm run migrate` |
| `Unknown column 'unidad_superficie'` | Falta la migración 005. | `npm run migrate` |
| `Unknown table 'siembras'` | Falta la migración 005. | `npm run migrate` |
| `409` al estimar | Cultivo sin dosis o fuente sin precio vigente. | Cargar recetas/precios o elegir otra fuente. |
| Login siempre `401` | Contraseña guardada en texto plano o comparada con `===`. | Hashear en registro y usar `bcrypt.compare`. |
| `Data too long for column 'contrasena'` | Columna menor a 60 caracteres. | Cambiar a `varchar(255)`. |
| Acentos guardados como `?` | Base o conexión sin `utf8mb4`. | Crear la base con `utf8mb4`. |

---

## 14. Glosario

| Término | Significado |
|---|---|
| Parcela | Terreno del productor. |
| Siembra | Cultivo dentro de un terreno, con superficie y ciclo. |
| Estimación | Cálculo de costo de insumos para un cultivo y superficie. |
| Fuente de precio | Documento oficial con el que se calcularon los precios. |
| Receta | Dosis por hectárea de cada insumo por cultivo. |
| Manzana | Unidad de superficie local (0.6989 ha por defecto). |
| Hash bcrypt | Resumen irreversible de la contraseña (60 caracteres). |

---

## 15. Archivos de referencia

| Archivo | Qué contiene |
|---|---|
| `backend/src/routes/auth.ts` | Registro y login; `bcrypt.hash` y `bcrypt.compare`. |
| `backend/src/schemas/auth.ts` | Campos aceptados por `/registro` y `/login`. |
| `backend/src/schemas/comunes.ts` | Validación de `usuario` y `contrasena`. |
| `backend/src/routes/estimaciones.ts` | Endpoint de estimación. |
| `backend/src/services/estimaciones.ts` | Cálculo y almacenamiento. |
| `backend/src/config/constantes.ts` | Unidades de superficie y conversión manzana→ha. |
| `backend/migraciones/004_usuario_login.sql` | Columna `usuario`. |
| `backend/migraciones/005_estimacion_insumos.sql` | Modelo de insumos y estimaciones. |
| `backend/scripts/ingerir_precios_mag.py` | Ingesta de precios desde el PDF del MAG. |
| `backend/schema.sql` | Definición base de tablas. |
| `backend/catalogos.sql` | Productos y canales. |
| `backend/catalogos_insumos.sql` | Insumos, precios y recetas de ejemplo. |
| `backend/precios_mag_2023.sql` | Precios reales del MAG. |
| `backend/package.json` | Dependencias. |
| `backend/pruebas/e2e.js` | Pruebas E2E. |
| `backend/pruebas/instalacion.js` | Prueba de instalación limpia. |

---

*Documento interno de AgronoDigital. No contiene credenciales ni datos reales de usuarios.*
