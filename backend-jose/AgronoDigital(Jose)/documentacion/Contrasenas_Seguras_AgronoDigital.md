# Contraseñas seguras en AgronoDigital

## Cómo se guardan en la base de datos y qué debe hacer tu código

**Proyecto:** AgronoDigital — API de gestión agrícola
**Dirigido a:** desarrolladores que consumen o amplían la API
**Última actualización:** 6 de noviembre de 2026
**Ámbito:** carpeta `backend/`

> Este documento explica cómo la API protege las contraseñas, cómo comprobarlo en MySQL y qué reglas debe seguir cualquier código nuevo. No contiene credenciales reales ni hashes de cuentas existentes.

---

## 1. Resumen en una página

La API **nunca guarda la contraseña**. Guarda un *hash* bcrypt, que es un resumen irreversible. Cuando el usuario inicia sesión, el servidor vuelve a calcular el hash de la contraseña recibida y lo compara con el guardado. Si coinciden, emite el token JWT; si no, responde `401`.

| Pregunta | Respuesta |
|---|---|
| ¿Se guarda la contraseña en texto plano? | No. |
| ¿Qué se guarda? | Un hash bcrypt de 60 caracteres. |
| ¿Se puede desencriptar o recuperar? | No. Si se olvida, se restablece. |
| ¿Qué algoritmo y costo? | bcrypt mediante `bcryptjs`, 10 rondas. |
| ¿Dónde se guarda? | Columna `usuarios.contrasena`, `varchar(255)`. |
| ¿Quién calcula el hash? | El servidor, en `POST /registro`. |
| ¿Quién compara? | El servidor, en `POST /login`, con `bcrypt.compare`. |
| ¿La API devuelve el hash? | Nunca. |
| ¿El cliente debe hashear? | No. El cliente envía la contraseña una vez por HTTPS. |

---

## 2. «Encriptar» no es lo mismo que «hashear»

En el día a día se dice «contraseña encriptada», pero para contraseñas la técnica correcta es el **hash**. La diferencia importa porque decide si un atacante que roba la base puede o no recuperar las contraseñas.

| | Cifrado (encriptación) | Hash |
|---|---|---|
| ¿Es reversible? | Sí, con la clave correcta. | No, por diseño. |
| ¿Para qué sirve? | Proteger datos que después hay que leer (un mensaje, un número de tarjeta). | Verificar un secreto sin poder recuperarlo. |
| ¿Qué se guarda? | El dato cifrado y, aparte, la clave. | Solo el resumen. |
| ¿Sirve para contraseñas? | No. Si roban la clave, tienen todas las contraseñas. | Sí. Es el estándar. |
| Ejemplo | AES-256 | bcrypt, Argon2id |

Un hash es una función de un solo sentido: de la contraseña se obtiene el hash, pero del hash no se obtiene la contraseña. Por eso, cuando un usuario olvida su contraseña, el sistema **no la recupera: la reemplaza** por una nueva.

---

## 3. Dónde queda la contraseña en la base de datos

La tabla `usuarios` define la columna así:

```sql
CREATE TABLE `usuarios` (
  `id_usuario` int NOT NULL AUTO_INCREMENT,
  `usuario` varchar(30) NOT NULL,
  `nombre` varchar(100) NOT NULL,
  `correo` varchar(150) NOT NULL,
  `contrasena` varchar(255) NOT NULL,
  PRIMARY KEY (`id_usuario`),
  UNIQUE KEY `uq_usuarios_usuario` (`usuario`),
  UNIQUE KEY `correo` (`correo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

Una fila real, vista de forma ilustrativa, se parece a esto:

| id_usuario | usuario | correo | contrasena |
|---|---|---|---|
| 42 | `juan` | `juan@ejemplo.com` | `$2b$10$...` (60 caracteres) |

El valor de `contrasena` no es la contraseña: es el hash. Su estructura es:

```text
$2b$10$  +  22 caracteres de sal  +  31 caracteres de hash
  |  |
  |  +-- costo (10 rondas)
  +----- versión del algoritmo bcrypt
```

Detalles que no conviene cambiar sin querer:

- **`varchar(255)`, no `varchar(60)`.** Hoy el hash mide 60, pero 255 deja espacio para una migración futura a otro algoritmo o para añadir un *pepper*. Ajustarlo a 60 no aporta nada y complica el cambio.
- **La sal es aleatoria y va dentro del mismo texto.** No hay una columna aparte para la sal; bcrypt la incluye en el hash.
- **Dos usuarios con la misma contraseña tienen hashes distintos.** Eso es correcto y esperado: la sal cambia en cada cálculo. No es un error.
- **El hash sigue siendo información sensible.** No se publica, no se pega en capturas y no se sube a Git. Un volcado de la base con hashes no debe quedar en una carpeta compartida.

---

## 4. Registro: cómo se crea el hash

El flujo de `POST /registro` es este:

```text
Cliente
  │  contraseña en claro, por HTTPS
  ▼
Validación (zod): 8 a 72 caracteres, sin recortar espacios
  │
  ▼
bcrypt.hash(contrasena, 10)
  │
  ▼
INSERT INTO usuarios (..., contrasena) VALUES (..., <hash>)
  │
  ▼
Respuesta: id_usuario y usuario. Nunca la contraseña ni el hash.
```

El código real está en `backend/src/routes/auth.ts`:

```ts
const RONDAS_BCRYPT = 10;

const hash = await bcrypt.hash(contrasena, RONDAS_BCRYPT);

const [creado] = await pool.query<ResultSetHeader>(
    'INSERT INTO usuarios (usuario, nombre, correo, contrasena) VALUES (?, ?, ?, ?)',
    [nombreUsuario, nombre, correo, hash]
);
```

Puntos clave:

- Se hashea **antes** del `INSERT`. La contraseña en claro solo existe en memoria durante la petición.
- La consulta usa parámetros (`?`), no concatenación de texto. Eso evita inyección SQL.
- La respuesta solo devuelve `id_usuario` y `usuario`. No devuelve `contrasena`.
- El esquema de validación **no recorta** la contraseña. Los espacios al inicio o al final son parte de la contraseña y deben respetarse. Si un formulario hace `trim()` antes de enviarla, el usuario no podrá iniciar sesión con la misma clave.

Lo que **no** se debe hacer:

```ts
// MAL: guarda la contraseña en texto plano
await pool.query(
  'INSERT INTO usuarios (usuario, nombre, correo, contrasena) VALUES (?, ?, ?, ?)',
  [usuario, nombre, correo, contrasena]
);

// MAL: SHA-256 es rápido y no está pensado para contraseñas
const hash = crypto.createHash('sha256').update(contrasena).digest('hex');

// MAL: cifrado reversible; si filtran la clave, filtran todo
const cifrado = crypto.createCipheriv('aes-256-gcm', clave, iv);
```

---

## 5. Login: cómo se verifica sin desencriptar

El flujo de `POST /login` es este:

```text
Cliente
  │  identificador (usuario o correo) + contraseña, por HTTPS
  ▼
SELECT ... WHERE usuario = ? OR correo = ?
  │
  ▼
bcrypt.compare(contrasena_recibida, hash_guardado)
  │
  ├── coincide  → se firma el JWT y se responde 200
  └── no coincide → 401 con el mismo mensaje que una cuenta inexistente
```

El código real:

```ts
const [filas] = await pool.query<RowDataPacket[]>(
    'SELECT id_usuario, nombre, usuario, contrasena FROM usuarios WHERE ' + where,
    parametros
);

const cuenta = filas[0];
const coincide = await bcrypt.compare(contrasena, cuenta.contrasena);

if (!coincide) {
    throw new ErrorHttp(401, 'Usuario o contrasena incorrectos');
}
```

Lo que hace `bcrypt.compare` internamente:

1. Lee el costo y la sal que están dentro del hash guardado.
2. Calcula el hash de la contraseña que acaba de llegar, usando esa misma sal.
3. Compara ambos resultados en tiempo constante.

Nunca se compara con `===`. Comparar texto directamente sería incorrecto (el hash guardado no es la contraseña) y además filtraría información por el tiempo de respuesta.

**El mismo mensaje para todos los fallos.** Si la API dijera «esa cuenta no existe» para un caso y «contraseña incorrecta» para otro, cualquiera podría averiguar qué usuarios o correos están registrados probando miles de valores. Por eso ambos casos responden exactamente `401 Usuario o contrasena incorrectos`.

**El JWT no lleva la contraseña.** El token contiene el id y el nombre del usuario. La contraseña solo se usa en el momento del login.

---

## 6. Por qué bcrypt y no MD5, SHA o AES

| Algoritmo | ¿Adecuado para contraseñas? | Motivo |
|---|---|---|
| MD5 | No | Muy rápido y con colisiones conocidas. Se rompe por fuerza bruta en segundos. |
| SHA-1 | No | Rápido y obsoleto para seguridad. |
| SHA-256 | No | Rápido: una GPU prueba miles de millones por segundo. |
| AES (cifrado) | No | Es reversible. Si se filtra la clave, se obtienen todas las contraseñas. |
| bcrypt | Sí | Lento a propósito, con sal por contraseña y costo ajustable. |
| Argon2id | Sí | Alternativa moderna, resistente a GPU y ASIC. Requiere una dependencia aparte. |

La velocidad es el punto. Un algoritmo rápido está diseñado para calcular mucho en poco tiempo, que es justo lo que un atacante necesita. bcrypt está diseñado para ser lento: con costo 10, cada intento cuesta milisegundos; multiplicado por millones de intentos, el ataque deja de ser rentable.

**No cambiar el algoritmo a la ligera.** Si en el futuro se migra a Argon2id, hay que hacerlo con un plan: guardar el algoritmo junto al hash, verificar con el viejo y rehashear en el siguiente login exitoso. Mientras tanto, bcrypt con costo 10 es una decisión correcta y ya está implementada.

---

## 7. Reglas para cualquier código nuevo

### 7.1 Si solo consumes la API

Si tu trabajo es una interfaz, una app móvil o un script que llama a la API:

1. **Envía la contraseña en claro solo a `POST /registro` y `POST /login`.** No la hashees en el cliente. Si la hasheas ahí y envías el hash, ese hash pasa a ser la contraseña real y se convierte en un problema de «pass-the-hash».
2. **Usa HTTPS en producción.** La contraseña viaja en el cuerpo de la petición. Sin HTTPS, cualquiera en la red puede leerla.
3. **No guardes la contraseña** en `localStorage`, `sessionStorage`, cookies, logs, analíticas ni en el estado global de la aplicación.
4. **No imprimas el cuerpo completo de `/registro` o `/login`** en la consola. Un `console.log(body)` deja la contraseña en los registros del navegador o del servidor.
5. **Después del login, usa el token.** No necesitas la contraseña para las demás rutas.
6. **No muestres el detalle del error de autenticación.** Un `401` genérico es suficiente; no indiques si falló el usuario o la contraseña.
7. **Si ves un hash en una respuesta de la API, repórtalo como error.** La API no debe devolver `contrasena` en ningún endpoint.

### 7.2 Si agregas o modificas endpoints en el backend

1. **Hashea siempre antes de insertar.** Usa `bcryptjs`, que ya está en `package.json`, con `RONDAS_BCRYPT = 10`.
2. **Verifica siempre con `bcrypt.compare`.** Nunca compares contraseñas con `===`, `==` o `LIKE`.
3. **No registres la contraseña ni el hash en los logs.** El logger actual solo guarda `idUsuario` e identificadores; mantén esa costumbre.
4. **No devuelvas la contraseña ni el hash** en ninguna respuesta. Si haces un `SELECT`, elige las columnas explícitamente.
5. **Mantén `contrasena` como `varchar(255)`.** No la recortes a 60.
6. **No recortes la contraseña.** Nada de `trim()` sobre el campo `contrasena`; los espacios pueden ser parte de la clave.
7. **Si agregas cambio de contraseña**, pide la contraseña actual, verifícala con `bcrypt.compare`, y guarda el nuevo hash. No permitas cambiar la contraseña solo con el token.
8. **Si agregas recuperación de contraseña**, genera un token de un solo uso, con vencimiento corto, y guarda su hash, no el token en claro. El enlace permite establecer una contraseña nueva; nunca «mostrar» la anterior.
9. **Si importas usuarios desde CSV o Excel**, hashea cada contraseña antes del `INSERT` o genera contraseñas temporales y obliga a cambiarlas. Nunca importes contraseñas en texto plano.
10. **Si creas un usuario desde un panel de administración**, aplica exactamente las mismas reglas. No hay una excepción para administradores.

---

## 8. Cómo verificar en MySQL

Estas consultas permiten revisar el estado sin exponer los hashes completos.

**Panorama general:**

```sql
SELECT
  COUNT(*)                                   AS total,
  SUM(contrasena LIKE '$2%')                 AS con_hash_bcrypt,
  SUM(CHAR_LENGTH(contrasena) = 60)          AS con_longitud_60,
  SUM(contrasena NOT LIKE '$2%')             AS posible_texto_plano
FROM usuarios;
```

Ejemplo de resultado en una base sana (los números pueden variar según cuántas cuentas existan):

| total | con_hash_bcrypt | con_longitud_60 | posible_texto_plano |
|---|---|---|---|
| 5 | 5 | 5 | 0 |

Si `posible_texto_plano` es mayor que cero, hay filas que no parecen un hash bcrypt. No las borres a ciegas: revisa la sección 9.

**Detalle por usuario, sin mostrar el hash:**

```sql
SELECT
  id_usuario,
  usuario,
  LEFT(contrasena, 7)        AS prefijo,
  CHAR_LENGTH(contrasena)    AS longitud
FROM usuarios
ORDER BY id_usuario;
```

Ejemplo de resultado con usuarios ficticios:

| id_usuario | usuario | prefijo | longitud |
|---|---|---|---|
| 42 | juan | `$2b$10$` | 60 |
| 57 | maria | `$2b$10$` | 60 |

Los prefijos válidos son `$2a$`, `$2b$` y `$2y$`; todos son bcrypt. Lo importante es que la longitud sea 60 y que el valor empiece por `$2`.

**Regla de higiene:** no ejecutes `SELECT contrasena FROM usuarios` en una terminal compartida, en una grabación de pantalla ni en un chat. Si necesitas comparar, compara longitudes y prefijos, no el valor completo.

---

## 9. Migrar contraseñas que ya estén en texto plano

Esto solo aplica si encuentras filas que no son hashes (por ejemplo, una base vieja o una importación manual). En la base actual de AgronoDigital todas las cuentas ya tienen bcrypt, así que este apartado es una guía para el futuro.

**MySQL no puede calcular bcrypt por sí solo.** `SHA2()` existe, pero no sirve para contraseñas. La conversión tiene que hacerla la aplicación con `bcryptjs`.

### Pasos

1. **Respalda la base** antes de tocar nada.
2. **Prueba el script en una copia**, no en la base real.
3. **Confirma que la columna mide al menos 60 caracteres** (`varchar(255)` es lo ideal).
4. **Ejecuta el script** desde `backend/`, con las dependencias instaladas.
5. **Verifica con las consultas de la sección 8** que ya no queden valores sin hash.
6. **Protege o elimina los respaldos** que contengan las contraseñas viejas en texto plano. Un respaldo con texto plano es tan peligroso como la base original.

### Script de referencia

Guárdalo fuera de Git o en una carpeta de scripts ignorada. Las credenciales se leen de `.env`; nunca se escriben en el archivo.

```js
// migrar_contrasenas.js
// Uso: node migrar_contrasenas.js
// Requiere: npm install bcryptjs mysql2 dotenv
require('dotenv/config');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

const RONDAS = 10;

(async () => {
  const cx = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE
  });

  // Solo filas que no parecen un hash bcrypt.
  const [filas] = await cx.query(
    "SELECT id_usuario, contrasena FROM usuarios WHERE contrasena NOT LIKE '$2%'"
  );

  console.log(`Pendientes: ${filas.length}`);

  for (const fila of filas) {
    const hash = await bcrypt.hash(String(fila.contrasena), RONDAS);
    await cx.execute(
      'UPDATE usuarios SET contrasena = ? WHERE id_usuario = ?',
      [hash, fila.id_usuario]
    );
  }

  console.log(`Migradas: ${filas.length}`);
  await cx.end();
})().catch((error) => {
  console.error('Fallo la migracion:', error.message);
  process.exit(1);
});
```

Por qué está escrito así:

- **No imprime contraseñas ni hashes.** Solo cuenta filas.
- **Es idempotente.** Si se interrumpe, al volver a ejecutarlo el filtro `NOT LIKE '$2%'` salta las filas ya migradas.
- **No necesita una transacción gigante.** Cada `UPDATE` es independiente; una fila migrada no se vuelve a tocar.
- **Las credenciales vienen de `.env`.** No se documentan ni se commitean.

Si la base tiene muchísimos usuarios, procesa por lotes (`LIMIT`) para no mantener la conexión ocupada demasiado tiempo. Si no puedes confiar en el origen de las contraseñas viejas, la opción más segura es **forzar un restablecimiento** en lugar de migrarlas.

---

## 10. Errores comunes y cómo evitarlos

| Síntoma | Causa probable | Solución |
|---|---|---|
| El login siempre responde `401` | Se guardó la contraseña en texto plano o se comparó con `===`. | Hashear en el registro y usar `bcrypt.compare` en el login. |
| `Data too long for column 'contrasena'` | La columna mide menos de 60 caracteres. | Cambiarla a `varchar(255)`. |
| `Invalid salt` o `Not a valid BCrypt hash` | El hash se truncó al copiarlo o la fila tiene texto plano. | Volver a generar el hash y actualizar la fila. |
| Dos usuarios con la misma clave tienen hashes distintos | Es el comportamiento normal de bcrypt. | No hacer nada; la sal es aleatoria. |
| La contraseña con espacios falla | Algún código hace `trim()` sobre la contraseña. | No recortar el campo `contrasena`. |
| Una contraseña muy larga con acentos o emoji falla | bcrypt procesa como máximo 72 **bytes**, no 72 caracteres. | Validar el límite en bytes o pedir una contraseña más corta. |
| `bcrypt.hash is not a function` | Importación incorrecta. | Usar `import bcrypt from 'bcryptjs'` o `require('bcryptjs')`. |
| El hash aparece en una respuesta JSON | El `SELECT` o el objeto de respuesta incluye `contrasena`. | Elegir columnas explícitas y no devolver ese campo. |
| El login tarda demasiado | Costo de bcrypt demasiado alto. | Con 10 rondas es suficiente; medir antes de subir. |
| La API dice que la cuenta no existe | Mensaje distinto para cuenta inexistente y clave mala. | Usar el mismo `401` para ambos casos. |

---

## 11. Lista de verificación

Antes de dar por terminado un cambio relacionado con autenticación:

- [ ] La contraseña se hashea con bcrypt antes del `INSERT`.
- [ ] El login usa `bcrypt.compare`, no una comparación de texto.
- [ ] La columna `usuarios.contrasena` es `varchar(255)`.
- [ ] La contraseña no se recorta con `trim()`.
- [ ] La contraseña y el hash no aparecen en logs.
- [ ] La contraseña y el hash no aparecen en ninguna respuesta.
- [ ] El `401` es idéntico para cuenta inexistente y contraseña incorrecta.
- [ ] El cliente no hashea la contraseña; la envía solo por HTTPS.
- [ ] El JWT no contiene la contraseña.
- [ ] Si hay migración de datos viejos, se probó en una copia y se verificó con las consultas de la sección 8.
- [ ] Los respaldos con contraseñas en texto plano se protegieron o se eliminaron.

**Recomendación pendiente (no implementada todavía):** agregar límite de intentos por IP y por cuenta en `/login`, para frenar ataques de fuerza bruta. bcrypt hace cada intento costoso, pero el límite de intentos sigue siendo necesario.

---

## 12. Glosario

| Término | Significado |
|---|---|
| **Hash** | Resultado de una función de un solo sentido. No se puede revertir. |
| **Sal (salt)** | Valor aleatorio que se añade antes de hashear para que dos contraseñas iguales produzcan hashes distintos. |
| **bcrypt** | Algoritmo de hash lento, con sal incorporada y costo ajustable. |
| **Rondas / costo** | Número de iteraciones. Más rondas = más lento para el servidor y para el atacante. |
| **Pepper** | Secreto adicional que se combina con la contraseña antes de hashear. Opcional; no está implementado. |
| **JWT** | Token firmado que identifica al usuario después del login. No contiene la contraseña. |
| **Texto plano** | La contraseña tal como la escribe el usuario. Nunca debe guardarse. |

---

## 13. Archivos de referencia

| Archivo | Qué contiene |
|---|---|
| `backend/src/routes/auth.ts` | Registro y login; `bcrypt.hash` y `bcrypt.compare`. |
| `backend/src/schemas/auth.ts` | Campos aceptados por `/registro` y `/login`. |
| `backend/src/schemas/comunes.ts` | Validación de `contrasena` (8 a 72 caracteres, sin `trim`). |
| `backend/migraciones/004_usuario_login.sql` | Columna `usuario` y su índice único. |
| `backend/schema.sql` | Definición de la tabla `usuarios`. |
| `backend/package.json` | Dependencia `bcryptjs`. |
| `backend/pruebas/e2e.js` | Comprobaciones de registro, login y duplicados. |

---

*Documento interno de AgronoDigital. Se mantiene fuera del repositorio. No incluye credenciales ni datos reales de usuarios.*
