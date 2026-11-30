# AgrónomoDigital

AgrónomoDigital es una aplicación web para consultar información útil para la producción agrícola en El Salvador. Incluye un dashboard, catálogo de productos, precios y tendencias de mercado, aptitud de cultivos y proyección de costos por manzana. Cuando los servicios externos no están configurados o disponibles, algunas vistas utilizan datos de referencia locales incluidos en el proyecto.

## Requisitos

- Node.js `20.19+` o `22.12+`.
- npm (incluido con Node.js).

## Instalar dependencias

Descarga o clona el proyecto y abre una terminal en la carpeta del frontend:

```powershell
cd "dashboard-yenifer\agronomodigital-(yenifer)"
```

Instala las dependencias definidas en el lockfile:

```powershell
npm ci
```

`npm ci` instala las versiones reproducibles del proyecto desde `package-lock.json`. No es necesario instalar React, Vite ni otras dependencias globalmente.

## Variables de entorno

El archivo `.env.example` documenta las URLs de los servicios opcionales. Para desarrollo local, puedes copiarlo:

```powershell
Copy-Item .env.example .env.local
```

Variables disponibles:

```dotenv
VITE_API_BASE_URL=http://localhost:3003
VITE_INGESTA_API_BASE_URL=http://127.0.0.1:8000
```

Si los servicios no están ejecutándose, la aplicación conserva los catálogos y referencias locales para que las vistas principales sigan mostrando información. En producción, configura estas variables en Vercel con las URLs públicas de los servicios si necesitas datos en tiempo real; no uses direcciones `localhost` en Vercel. No agregues secretos a variables `VITE_*`, porque sus valores se incluyen en el frontend.

## Iniciar el frontend

Desde la carpeta del proyecto:

```powershell
npm run dev
```

Abre la URL local que Vite indique en la terminal, normalmente `http://localhost:5173`.

## Iniciar los tres servicios integrados

Para ver los logs de cada servicio durante la demostración, abre tres terminales de PowerShell desde la raíz del repositorio:

1. **Backend Express** (API principal, `http://localhost:3003`):

   ```powershell
   cd "backend-jose\AgronoDigital(Jose)\backend"
   npm run dev
   ```

2. **Servicio de Ingesta** (`http://127.0.0.1:8000`):

   ```powershell
   cd "backend-ingesta\src"
   python -m uvicorn app:app --host 127.0.0.1 --port 8000
   ```

3. **Frontend** (Vite, normalmente `http://localhost:5173`):

   ```powershell
   cd "dashboard-yenifer\agronomodigital-(yenifer)"
   npm run dev
   ```

Las URLs predeterminadas del frontend apuntan a Express en el puerto `3003` y a Ingesta en `8000`; el servicio de Ingesta también envía sus sincronizaciones al backend en `3003`. Si cambias alguno de esos puertos, actualiza las variables `VITE_API_BASE_URL`, `VITE_INGESTA_API_BASE_URL` y/o `BACKEND_URL` para que coincidan. Los logs del navegador aparecen en DevTools > Console.

## Compilar y comprobar

```powershell
npm run build
npm run preview
```

El primer comando verifica TypeScript y genera la versión de producción en `dist`. El segundo sirve localmente esa compilación.

También está disponible el linter:

```powershell
npm run lint
```

## Despliegue en Vercel

- Root Directory: `dashboard-yenifer/agronomodigital-(yenifer)`.
- Build Command: `npm run build`.
- Output Directory: `dist`.
- Las rutas de la aplicación están preparadas para SPA mediante `vercel.json`.
- Define `VITE_API_BASE_URL` y `VITE_INGESTA_API_BASE_URL` en la configuración del proyecto de Vercel solo si tienes los servicios publicados.
