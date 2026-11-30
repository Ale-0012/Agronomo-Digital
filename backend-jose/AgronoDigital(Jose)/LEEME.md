# AgronoDigital — Paquete de entrega (SQLite)

**Fecha:** 24 de noviembre de 2026
**Contenido:** API en Node.js/TypeScript (SQLite), documentación

> Este paquete **no incluye** el archivo `.env` ni datos reales de usuarios. Las credenciales se configuran en el equipo donde se va a instalar.

## 1. Qué incluye

| Carpeta o archivo | Contenido |
|---|---|
| `backend/` | Código fuente (`src/`, `pruebas/`, `migraciones/`, `scripts/`), `schema.sql`, `catalogos.sql`, `catalogos_insumos.sql`, `precios_mag_2023.sql`, `package.json`, `tsconfig.json`, `.env.example`. |
| `documentacion/` | Guía de contraseñas, documentación completa del backend (PDF/DOCX/MD) y diagrama de flujo (Draw.io). |

## 2. Requisitos

- **Node.js 20 o superior** (probado en v20.17).
- **npm**, que viene con Node.js.
- **No se necesita MySQL.** La base de datos es un archivo SQLite (`agronomodigital.db`).

## 3. Instalación

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Editar `.env`:

```env
DB_PATH=./data/agronomodigital.db
JWT_SECRETO=una_clave_larga_y_aleatoria_de_16_caracteres_o_mas
PUERTO=3002
NODE_ENV=development
LOG_LEVEL=debug
CORS_ORIGENES=
HECTAREAS_POR_MANZANA=0.6989
```

Generar `JWT_SECRETO`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Crear la base e instalar:

```bash
# La base se crea sola al arrancar. Para cargar catalogos:
node -e "const db=require('better-sqlite3')('./data/agronomodigital.db'); db.exec(require('fs').readFileSync('schema.sql','utf8')); db.exec(require('fs').readFileSync('catalogos.sql','utf8')); db.exec(require('fs').readFileSync('catalogos_insumos.sql','utf8')); db.exec(require('fs').readFileSync('precios_mag_2023.sql','utf8')); db.close(); console.log('OK')"
```

O simplemente arrancar (crea la base vacía) y luego cargar los catalogos:

```bash
npm run dev
# En otra terminal:
npm run test:instalacion   # verifica la instalacion en una base temporal
```

Arrancar:

```bash
npm run dev
curl http://localhost:3002/health
```

Respuesta esperada:

```json
{ "estado": "ok", "base_datos": true, "entorno": "development" }
```

## 4. Tablas (16)

`usuarios`, `parcelas`, `siembras`, `productos`, `canales_venta`, `publicaciones`, `historial_precios`, `categorias_insumos`, `insumos`, `alias_insumos`, `fuentes_precio`, `precios_insumos`, `requerimientos_cultivo`, `estimaciones`, `estimaciones_detalle`, `migraciones_aplicadas`.

## 5. Crear la primera cuenta

```bash
curl -X POST http://localhost:3002/registro \
  -H "Content-Type: application/json" \
  -d "{\"usuario\":\"admin\",\"nombre\":\"Administrador\",\"correo\":\"admin@ejemplo.com\",\"contrasena\":\"Cambiar12345\"}"
```

Iniciar sesión:

```bash
curl -X POST http://localhost:3002/login \
  -H "Content-Type: application/json" \
  -d "{\"identificador\":\"admin\",\"contrasena\":\"Cambiar12345\"}"
```

## 6. Pruebas

```bash
npm run typecheck        # TypeScript sin errores
npm run test:unit        # pruebas unitarias
npm run test:instalacion # instalacion limpia en base temporal
npm test                 # prueba E2E (requiere la API corriendo)
```

## 7. Despliegue en Vercel

- Configurar `DB_PATH=/tmp/agronomodigital.db` (efímero) o usar Turso para persistencia.
- El archivo `.db` se crea solo al arrancar si no existe.
- `npm run build` genera `dist/`.

## 8. Seguridad

- No compartir `.env`.
- `JWT_SECRETO` distinto por entorno.
- HTTPS en producción.
- Contraseñas con bcrypt (10 rondas).
- Volcados de la base contienen hashes: tratarlos como información sensible.

## 9. Documentación

- `documentacion/Contrasenas_Seguras_AgronoDigital.pdf` — manejo de contraseñas.
- `documentacion/AgronoDigital_Documentacion_Completa.pdf` — guía completa del backend.
- `documentacion/AgronoDigital_Flujo.drawio` — diagrama de flujo (7 páginas).
- `backend/API_DOCUMENTACION.md` — detalle de cada endpoint.

---

*Documento interno de AgronoDigital. No contiene credenciales ni datos reales.*
