# Contrato propuesto de integración: Dashboard AgrónomoDigital y backend de José

**Estado:** propuesta para revisión; no representa un contrato confirmado por el backend.  
**Alcance:** diseño de integración y ejemplos de payload. No se conectó la API ni se cambió el código de la aplicación.

## 1. Principios del contrato

1. El catálogo maestro del Dashboard conserva sus 15 IDs y nombres. El backend deberá exponer una clave estable que permita mapear cada producto; no se debe depender del orden de las respuestas.
2. Las cuatro etiquetas actuales del Dashboard se mantienen como etiquetas visibles. `tipo_producto` del backend se traduce en una capa adaptadora.
3. Todo precio se expresa con su alcance y dimensiones independientes: producto (si aplica), `tipo_precio`, `canal_id` (si aplica), `mercado_id` (si aplica), unidad, moneda y fecha efectiva. Un importe sin el contexto requerido no es comparable.
4. No se hacen conversiones implícitas. La equivalencia QUINTAL ↔ LIBRA de Caña solo se habilita tras confirmar la definición de ambas unidades y su factor.
5. Los datos demostrativos permanecen disponibles como fallback por producto hasta validar cobertura, significado, unidades y calidad de los datos reales.
6. El cliente no interpreta `precio_venta` ni `precio_venta_quintal` como los precios mayorista/minorista actuales sin validación explícita.

## 2. Catálogo maestro preservado

Los IDs y nombres que deben seguir identificando los productos del Dashboard son:

| ID | Nombre visible | Categoría visible actual |
|---:|---|---|
| 1 | Maíz Blanco | Granos Básicos |
| 2 | Maíz Amarillo | Granos Básicos |
| 3 | Frijol Rojo / Seda | Granos Básicos |
| 4 | Arroz Blanco (Grano de Oro) | Granos Básicos |
| 5 | Tomate de Cocina | Hortalizas y Frutas |
| 6 | Chile Verde Dulce | Hortalizas y Frutas |
| 7 | Loroco | Hortalizas y Frutas |
| 8 | Plátano Maduro o Verde | Hortalizas y Frutas |
| 9 | Naranja | Hortalizas y Frutas |
| 10 | Café Oro | Cultivos Tradicionales y Agroexportación |
| 11 | Caña de Azúcar | Cultivos Tradicionales y Agroexportación |
| 12 | Maicillo (Sorgo) | Granos Básicos |
| 13 | Quesillo (Especial Pupusero) | Sector Lácteo y Ganadería |
| 14 | Queso Duro Viejo / Malla | Sector Lácteo y Ganadería |
| 15 | Leche Cruda | Sector Lácteo y Ganadería |

Los valores de categoría visibles son exactamente: `Granos Básicos`, `Hortalizas y Frutas`, `Cultivos Tradicionales y Agroexportación` y `Sector Lácteo y Ganadería`. Los códigos internos propuestos a continuación son solo un mapeo técnico; no cambian las etiquetas.

### Equivalencia propuesta de `tipo_producto`

| `tipo_producto` del backend | Categoría visible del Dashboard | Estado |
|---|---|---|
| `grano` | Granos Básicos | Propuesta; confirmar los valores reales y si `maicillo` cae en este código |
| `hortaliza` | Hortalizas y Frutas | Propuesta |
| `fruta` | Hortalizas y Frutas | Propuesta |
| `tuberculo` | Hortalizas y Frutas | Propuesta; confirmar si aplica a algún producto del catálogo maestro |
| `cultivo_industrial` | Cultivos Tradicionales y Agroexportación | Propuesta; confirmar Caña y Café |
| `lacteo` | Sector Lácteo y Ganadería | Propuesta |

Si llega un código desconocido, el adaptador debe conservar el producto y el código original, reportarlo como valor no mapeado y evitar inventar una etiqueta o asignarlo silenciosamente a otra categoría. Hay que acordar si se muestra una categoría de reserva o se oculta del filtro hasta resolver el mapeo.

## 3. Unidades

### Representación

Se recomienda separar el código de unidad del texto que ve el usuario:

```json
{
  "unidad_codigo": "QUINTAL",
  "unidad_nombre": "Quintal",
  "unidad_cantidad": 1,
  "unidad_base_codigo": null,
  "factor_a_unidad_base": null
}
```

`unidad_codigo` se usa para reglas y agrupación; `unidad_nombre` es presentación. El adaptador genera la cadena que requiere el Dashboard según el producto y el contexto. No se debe convertir únicamente por coincidir el nombre o el código.

### Mapeo de presentación propuesto

| Código backend | Cadena actual posible | Condición |
|---|---|---|
| `QUINTAL_100_LB` | `Quintal (100 lb)` | Para los productos cuyo catálogo maestro ya especifica 100 lb (granos básicos). Confirmar que el backend define el quintal así. |
| `QUINTAL` | `Quintal` | Para productos cuyo catálogo usa esa etiqueta; no asumir automáticamente que equivale a `QUINTAL_100_LB`. |
| `LIBRA` | `Libra` en catálogo o `libra` en precio minorista | La presentación actual varía en mayúsculas; usar un formato de salida por contexto sin perder el código canónico. |
| `CAJA` | `Caja` | No inferir contenido/peso de la caja. |
| `SACO` | `Saco` | No inferir peso/contenido. |
| `JABA` | `Jaba` | No inferir cantidad por jaba. |
| `CIENTO` | `Ciento` | No inferir unidades/peso distintos de la definición confirmada. |
| `BOTELLA` | `Botella` o `botella` | Confirmar volumen/estándar de la botella antes de comparar. |
| `UNIDAD` | `unidad` | No equivale a caja, jaba o ciento. |

El Dashboard actualmente compara grupos por cadena normalizada. Solo normaliza mayúsculas/minúsculas, espacios y, para venta minorista, `Libra (1 lb)` a `libra`. Por ello, el adaptador debe producir claves canónicas adicionales para comparar, sin cambiar etiquetas visibles y sin combinar unidades con distinta definición.

### Caso especial: Caña de Azúcar

El catálogo actual representa Caña de Azúcar (ID 11) con unidad `Quintal`; el backend puede tener precios tanto por `QUINTAL` como por `LIBRA`. Propuesta:

- Tratar los dos precios como observaciones separadas con `unidad_codigo` explícito.
- Para el precio por `QUINTAL`, mostrar `Quintal` mientras el Dashboard conserve esa unidad de catálogo. No presentarlo como `Quintal (100 lb)` hasta confirmar esa definición.
- Para el precio por `LIBRA`, mostrarlo como una unidad alternativa en Precios/Comparativa solo si esas vistas admiten seleccionar unidad/precio por observación. No reemplazar automáticamente `product.unit`.
- No incluir ambos importes en un mismo ranking ni compararlos como si tuvieran la misma unidad.
- Permitir conversión únicamente si José confirma qué significa exactamente cada unidad, la relación física y un factor aplicable al producto/calidad/mercado. Si la equivalencia no está confirmada, no convertir ni simular ingreso minorista.

## 4. Contrato de precios

### Distinción semántica

- **Precio mayorista del Dashboard:** valor de demostración `wholesale`, presentado por `product.unit`.
- **Precio minorista del Dashboard:** valor de demostración `retail`, presentado por `retailUnit`.
- **`precio_venta` del backend:** campo backend cuyo significado, canal, unidad, moneda, fecha y si es observado, sugerido o transaccional aún deben confirmarse. El nombre por sí solo no permite asignarlo a mayorista ni minorista.
- **`precio_venta_quintal`:** nombre de campo específico que no se debe tratar como precio universal, ni asignar a productos comercializados por caja, jaba, libra o botella. Incluso en productos por quintal requiere confirmación de unidad exacta, moneda, mercado/canal, período y fuente.

### Dimensiones que no deben confundirse

- **`tipo_precio`:** nivel o naturaleza del precio, por ejemplo mayorista, minorista u otro nivel que se acuerde. No identifica por sí solo un canal comercial.
- **`canal_id`:** identificador del canal comercial del backend. Los canales actuales informados son Mercado local, Intermediario, Exportación y Venta directa. No son sinónimos de mayorista/minorista.
- **`mercado_id`:** ubicación o plaza donde se observó el precio. No equivale al canal ni al tipo de precio.

Estas dimensiones se conservan por separado en filtros, agrupaciones y reportes. No inferir equivalencias entre ellas ni derivar una de otra.

### Información que falta para mostrar ambos precios

Para cada observación real se necesita al menos:

- `producto_id` estable y asociación con ID maestro local;
- `tipo_precio` inequívoco (`MAYORISTA`, `MINORISTA` u otro nivel acordado), separado de `canal_id`;
- `canal_id` cuando el dato corresponda a un canal comercial, separado de `tipo_precio`;
- `mercado_id` cuando exista una ubicación/plaza de observación, separado de ambos campos anteriores;
- `valor` numérico no ambiguo;
- `unidad_codigo` y nombre/definición de la unidad;
- `moneda`;
- `fecha_hora` de observación y/o vigencia;
- ubicación o plaza cuando aplique; si existe `mercado_id`, conservarlo como identificador independiente;
- fuente comercial/origen del precio (por ejemplo, productor, observación de mercado u otra fuente por acordar) y sistema que registró el dato, en campos separados; además del estado/calidad;
- regla de selección del último dato y tratamiento de duplicados.

No asumir que un precio de productor (`precio_venta`) es el de mercado mayorista ni minorista. Puede representar un precio transaccional, publicado o de referencia; José debe confirmar qué caso es.

### Precios genéricos sin producto ni canal

Si el backend entrega un precio genérico sin producto asociado y sin canal comercial, conservarlo como una **modalidad independiente** (por ejemplo, `modalidad: "GENERICO"`) con `producto_id: null` y `canal_id: null`, si el esquema acordado permite esos valores. No asociarlo automáticamente a uno o más productos del catálogo, ni usarlo para rellenar precios faltantes, rankings, comparativas o simulaciones por producto. José y Yenifer deben acordar explícitamente su significado, presentación, filtros, vigencia y uso antes de incorporarlo a una función del Dashboard. Si la respuesta real no permite representar claramente ese alcance, mantenerlo fuera de las vistas por producto hasta acordar el contrato.

### Modalidades de asociación que debe contemplar el contrato

Antes de modificar `POST /precios`, José y Yenifer deben evaluar y acordar explícitamente el comportamiento para cada uno de estos alcances:

1. **Producto y canal asociados:** precio vinculado a un producto y a un canal comercial.
2. **Producto asociado sin canal:** precio vinculado a un producto, pero sin `canal_id`.
3. **Canal asociado sin producto:** precio vinculado a un canal, pero sin `producto_id`.
4. **Precio genérico sin producto ni canal:** precio independiente sin `producto_id` ni `canal_id`.

Estas modalidades no deben colapsarse ni asignarse entre sí automáticamente. La revisión de `POST /precios` debe definir cuáles acepta, cómo los representa, valida y consulta, y cómo conserva la compatibilidad con los datos existentes. No eliminar ninguna capacidad existente de asociación o registro sin acuerdo explícito de José y Yenifer.

### Fallback

Mantener el registro demostrativo local y distinguir su procedencia en el modelo de vista, por ejemplo `data_origin: "demonstration" | "live_api"`. Este campo sería interno del adaptador/UI y no una capacidad atribuida al backend. Usar dato real solo cuando haya una observación válida y contextualizada para el mismo producto, tipo de precio, canal, unidad y mercado aplicables. Si falta un tipo de precio, presentar el otro como real y mantener el ausente como demostrativo claramente rotulado; nunca rellenar una unidad faltante inventándola. Retirar el fallback para una combinación de producto/canal/mercado solo tras validar los datos reales y acordar el comportamiento de error/desactualización.

## 5. Históricos para Trends

Cada punto histórico requiere:

```json
{
  "observacion_id": "obs-901",
  "producto_id": "prod-cana-azucar",
  "tipo_precio": "MAYORISTA",
  "valor": 14.25,
  "moneda": "USD",
  "unidad_codigo": "QUINTAL",
  "mercado_id": "mercado-central",
  "fecha_hora": "2026-11-27T15:00:00-06:00",
  "fuente_precio": "observacion_mercado",
  "sistema_registro": "sistema-jose",
  "estado": "validado"
}
```

Necesita además un rango temporal, granularidad o paginación acordados; el cliente no debe fabricar puntos intermedios para aparentar observaciones. Tendencias, porcentajes y gráficos deben calcularse por producto/alcance + tipo de precio + canal + unidad + mercado + moneda, sin mezclar series incompatibles.

### Separación entre históricos de Cacao y nuevos precios de Caña

Cacao, Yuca, Ayote y Pepino no forman parte de los 15 productos del catálogo local actual según el catálogo preservado en este contrato. Sus registros históricos deben permanecer asociados a sus propias identidades históricas y no atribuirse a Caña, Maicillo, Quesillo o Queso por reutilización o coincidencia de IDs, ni por semejanza de nombre, rubro, precio o unidad. La identidad debe verificarse con una clave estable del backend y su correspondencia histórica; un ID numérico reciclado no es evidencia suficiente. Antes de integrar cualquiera de esos históricos, se debe identificar su entidad canónica y decidir si se amplía el catálogo en una etapa autorizada. Los precios nuevos de Caña, Maicillo, Quesillo y Queso deben quedar ligados a sus respectivas claves confirmadas y fechas de observación, como series independientes. No mezclar, renombrar ni reasignar registros históricos para hacerlos pasar por precios de esos productos actuales.

**Regla de identidad:** los IDs históricos del backend correspondientes a Cacao, Yuca, Ayote y Pepino no deben reasignarse a Caña, Maicillo, Quesillo ni Queso. Cada producto nuevo debe contar con un identificador estable propio en el backend. El Dashboard debe usar una tabla explícita de correspondencias entre sus 15 IDs locales y las claves de producto del backend que José confirme; no debe inferir ni reconstruir esa relación por coincidencia o reutilización de IDs.

## 6. Endpoints propuestos y ejemplos JSON

Los ejemplos son **payloads ilustrativos del contrato deseado**, no respuestas comprobadas ni evidencia de capacidades actuales del backend. Los nombres de campos, valores, filtros, envolturas `data`/`meta` y formas de respuesta son propuestas que deben validarse con José. Las rutas indicadas por el proyecto también son propuestas hasta confirmar método, autenticación, filtros, paginación y forma real. En todos los casos se propone respuesta JSON UTF-8.

### `GET /productos`

Debe devolver los productos maestros y la clave estable que permita mapearlos a los 15 IDs locales.

```json
{
  "data": [
    {
      "producto_id": "prod-cana-azucar",
      "codigo": "CANA_AZUCAR",
      "nombre": "Caña de Azúcar",
      "tipo_producto": "cultivo_industrial",
      "activo": true,
      "unidades_disponibles": ["QUINTAL", "LIBRA"]
    },
    {
      "producto_id": "prod-maiz-blanco",
      "codigo": "MAIZ_BLANCO",
      "nombre": "Maíz Blanco",
      "tipo_producto": "grano",
      "activo": true,
      "unidades_disponibles": ["QUINTAL_100_LB"]
    }
  ],
  "meta": { "total": 2 }
}
```

Para respuesta completa, `data` contiene todos los productos relevantes. El backend no necesita replicar las etiquetas visibles del Dashboard si mantiene `tipo_producto` estable; la correspondencia se aplica en el adaptador.

### `GET /canales/:id/productos`

Devuelve qué productos y unidades están disponibles para el canal identificado. El ejemplo usa "Mayorista" solo con fines ilustrativos y **no representa los cuatro canales actuales del backend informados para este proyecto**: Mercado local, Intermediario, Exportación y Venta directa. Se debe confirmar con José cuál es la forma real de identificar estos canales. Un canal comercial no equivale al `tipo_precio` mayorista/minorista ni al `mercado_id` de una ubicación/plaza.

```json
{
  "data": {
    "canal_id": "mercado-local",
    "nombre": "Mercado local",
    "productos": [
      {
        "producto_id": "prod-cana-azucar",
        "unidades": ["QUINTAL", "LIBRA"],
        "activo": true
      },
      {
        "producto_id": "prod-maiz-blanco",
        "unidades": ["QUINTAL_100_LB"],
        "activo": true
      }
    ]
  }
}
```

### `GET /precios`

Debe aceptar filtros acordados, idealmente `producto_id`, `modalidad`, `tipo_precio`, `canal_id`, `unidad_codigo`, `mercado_id`, `desde`, `hasta`, `page` y `page_size`. Son dimensiones distintas: `tipo_precio` indica nivel (mayorista/minorista u otro), `canal_id` identifica el canal comercial y `mercado_id` la ubicación/plaza. El ejemplo expresa registros observados; la API real deberá confirmar nombres y sintaxis. `fuente_precio` identifica el origen comercial del precio y `sistema_registro` el sistema que guardó el dato; ninguno implica que el backend sea la fuente comercial.

```json
{
  "data": [
    {
      "observacion_id": "obs-901",
      "producto_id": "prod-cana-azucar",
      "tipo_precio": "MAYORISTA",
      "canal_id": "mercado-local",
      "valor": 14.25,
      "moneda": "USD",
      "unidad_codigo": "QUINTAL",
      "mercado_id": "mercado-central",
      "fecha_hora": "2026-11-27T15:00:00-06:00",
      "fuente_precio": "observacion_mercado",
      "sistema_registro": "sistema-jose",
      "estado": "validado"
    },
    {
      "observacion_id": "obs-902",
      "producto_id": "prod-cana-azucar",
      "tipo_precio": "MAYORISTA",
      "canal_id": "mercado-local",
      "valor": 0.16,
      "moneda": "USD",
      "unidad_codigo": "LIBRA",
      "mercado_id": "mercado-central",
      "fecha_hora": "2026-11-27T15:00:00-06:00",
      "fuente_precio": "observacion_mercado",
      "sistema_registro": "sistema-jose",
      "estado": "validado"
    }
  ],
  "meta": {
    "total": 2,
    "page": 1,
    "page_size": 50,
    "has_more": false
  }
}
```

Estos dos registros se devuelven por separado y no son comparables directamente. Un precio genérico, sin producto ni canal, debe devolverse o filtrarse como modalidad independiente conforme al acuerdo pendiente; no debe mezclarse en `data` como si perteneciera a Caña u otro producto. Si se incluye en este endpoint, su alcance debe ser explícito (`modalidad: "GENERICO"`, `producto_id: null`, `canal_id: null` en esta propuesta).

Forma ilustrativa de un registro genérico propuesto (no es una respuesta real verificada):

```json
{
  "observacion_id": "obs-generico-1",
  "modalidad": "GENERICO",
  "producto_id": null,
  "tipo_precio": "GENERAL",
  "canal_id": null,
  "valor": 15.0,
  "moneda": "USD",
  "unidad_codigo": "QUINTAL",
  "mercado_id": "mercado-central",
  "fecha_hora": "2026-11-27T15:00:00-06:00",
  "fuente_precio": "referencia_general",
  "sistema_registro": "sistema-jose",
  "estado": "validado"
}
```

### `GET /precios/ultimo`

Debe definir qué significa “último”: por producto/alcance + `tipo_precio` + canal + unidad + mercado + moneda, sin colapsar esas dimensiones. Si hay filtros, la sintaxis debe acordarse. Los precios genéricos deben conservarse en una modalidad o grupo de alcance independiente, sin producto ni canal, y no convertirse en el último precio de ningún producto. José y Yenifer deben decidir si `/precios/ultimo` los incluye por defecto, requiere un filtro explícito o los expone por separado.

```json
{
  "data": [
    {
      "producto_id": "prod-cana-azucar",
      "modalidad": "POR_PRODUCTO",
      "ultimo_por": ["tipo_precio", "canal_id", "unidad_codigo", "mercado_id", "moneda"],
      "precios": [
        {
          "tipo_precio": "MAYORISTA",
          "canal_id": "mercado-local",
          "valor": 14.25,
          "moneda": "USD",
          "unidad_codigo": "QUINTAL",
          "mercado_id": "mercado-central",
          "fecha_hora": "2026-11-27T15:00:00-06:00",
          "fuente_precio": "observacion_mercado",
          "sistema_registro": "sistema-jose",
          "observacion_id": "obs-901"
        },
        {
          "tipo_precio": "MAYORISTA",
          "canal_id": "mercado-local",
          "valor": 0.16,
          "moneda": "USD",
          "unidad_codigo": "LIBRA",
          "mercado_id": "mercado-central",
          "fecha_hora": "2026-11-27T15:00:00-06:00",
          "fuente_precio": "observacion_mercado",
          "sistema_registro": "sistema-jose",
          "observacion_id": "obs-902"
        }
      ]
    }
  ]
}
```

Para alimentar `Trends`, además de `ultimo`, se requiere que `GET /precios` permita recuperar observaciones dentro de un período, o definir un endpoint histórico dedicado; el endpoint de último precio por sí solo no genera serie temporal.

## 7. Capa de servicios y adaptadores

Estructura sugerida, sin requerir cambios inmediatos en páginas:

```text
src/
  services/
    httpClient.ts             # URL base, headers, errores y timeout
    productosService.ts       # GET /productos y GET /canales/:id/productos
    preciosService.ts         # GET /precios y GET /precios/ultimo
  adapters/
    productAdapter.ts         # DTO backend -> modelo AgriculturalProduct
    categoryAdapter.ts        # tipo_producto -> ProductCategory
    unitAdapter.ts            # código/unidad backend -> códigos y etiquetas UI
    priceAdapter.ts           # observaciones -> modelo de precio por canal/unidad
  repositories/
    dashboardRepository.ts    # API, validación, fallback demo y estado de cobertura
  types/
    backend.ts                # DTOs de transporte separados de tipos UI
```

Flujo recomendado:

```text
JSON backend -> DTO validado -> adaptadores/mapeos -> repositorio -> modelo UI
                                                   ↘ fallback demostrativo señalado
```

Las páginas actuales deberían seguir recibiendo modelos de presentación compatibles mientras se migra la fuente bajo ellas. El repositorio resolvería errores, ausencia de observaciones y fallback. La capa no debe mutar ni eliminar la información original del backend: conservar código original, unidad original, fuente y fecha facilita auditoría.

Claves de asociación recomendadas:

- Tabla explícita de `producto_id` backend/código de producto ↔ ID maestro local (1–15). No asociar por nombre traducido como mecanismo principal.
- Mapa `tipo_producto` ↔ categoría visible, versionado y con manejo de códigos desconocidos.
- Tabla de códigos de unidad y definición física por producto cuando aplique.
- Precio indexado por producto/alcance + tipo de precio + canal + unidad + mercado + moneda; histórico adicionalmente por fecha/observación.

## 8. Funciones que se deben preservar

| Función | Requisito de integración |
|---|---|
| Catálogo | Conservar IDs, nombres, cuatro etiquetas visibles, descripción/imagen/unidad; respetar filtros y rutas. |
| Precios | Mostrar tipo, valor, unidad, moneda, mercado y fecha; distinguir `fuente_precio` de `sistema_registro` y permitir fallback demostrativo por cobertura incompleta. |
| Comparativa | Comparar solo registros con misma definición de producto/moneda/tipo de precio/unidad/mercado o con conversión validada. |
| Rankings | Ordenar precios dentro de un grupo comparable; excluir o separar unidades distintas. |
| Simulador | Calcular solo con precio y unidad compatibles y conversión explícita; evitar presentar ingreso bruto con unidad supuesta. |
| Tendencias | Graficar observaciones históricas reales agrupadas por producto, tipo, unidad y mercado; mantener demo diferenciada si faltan puntos. |
| Reportes | Incluir procedencia, período, unidad, canal, filtros y cobertura de datos; distinguir demo y real, y no sumar/comparar unidades incompatibles. Confirmar qué módulo o formato de reportes está vigente, ya que no quedó identificado en la auditoría del Dashboard. |

## 9. ProductSelector: restricción vigente

`ProductSelector` filtra actualmente el catálogo visible a `product.id === 8`. Este contrato no propone cambiarlo. Al integrar el endpoint, el adaptador puede obtener y normalizar todos los productos, pero esa pantalla seguirá presentando solo el ID 8 mientras se conserve la restricción actual. No debe confundirse una lista de API completa con la cobertura efectiva de esa vista. Catálogo y endpoint deben conservar los 15 IDs y nombres aunque esa pantalla muestre una selección restringida.

## 10. Decisiones pendientes con José

1. ¿Cuál es el esquema y tipo exactos de `producto_id`? ¿Existe una clave/código estable para mapear los 15 IDs actuales?
2. ¿Cuáles son todos los valores válidos de `tipo_producto` y qué clasificación corresponde a cada producto, en especial Maicillo, Café, Caña y tubérculos?
3. ¿Cuáles son los códigos oficiales de unidad y la definición física de `QUINTAL`, `LIBRA`, `CAJA`, `SACO`, `JABA`, `CIENTO` y `BOTELLA`?
4. Para Caña, ¿`QUINTAL` es exactamente 100 lb? ¿`LIBRA` es peso neto? ¿Se permite una conversión fija y bajo qué contexto?
5. ¿Qué significa `precio_venta` y qué representa `precio_venta_quintal`? ¿Qué campo distingue precios mayoristas y minoristas? ¿Hay ambos valores o se requieren fuentes/endpoints diferentes?
6. ¿Cuál es la moneda, plaza/mercado, fuente, fecha y regla de vigencia de cada precio?
7. ¿Cómo se identifican canales y cómo se relacionan con tipos de precio? ¿Qué acepta `/canales/:id/productos` como `id`?
8. ¿Qué filtros, paginación, orden, autenticación, errores y formato de fechas usa cada endpoint? ¿`/precios/ultimo` devuelve último dato por cada dimensión comparable?
9. ¿Existe endpoint de históricos o `/precios` entrega suficiente historia? ¿Qué rango y granularidad están disponibles?
10. ¿Cuál es la identidad de los históricos de Cacao, y cómo se evita asociarlos a Caña? ¿Cacao pertenece a otro catálogo o servicio?
11. ¿Cómo deben tratarse los precios genéricos sin producto ni canal en `GET /precios` y `GET /precios/ultimo`: incluirlos por defecto, requerir filtro explícito o responderlos en una modalidad/consulta separada? ¿Qué presentación o uso se acuerda con Yenifer?
12. ¿Cuál es el comportamiento acordado para códigos de categoría/unidad desconocidos, observaciones incompletas, datos desactualizados y errores API?
13. ¿Qué son los reportes actuales (pantalla, exportación o reporte externo) y qué campos/filtros deben conservar?

## 11. Criterios de aceptación antes de implementar

- Mapeo verificable y unívoco para los 15 IDs, sin sustitución por coincidencia de nombres.
- Valores reales de categorías y unidades acordados; las etiquetas visibles siguen siendo las cuatro actuales.
- Semántica de `precio_venta` y `precio_venta_quintal` confirmada por producto/unidad/mercado.
- Precios separados por tipo, unidad, mercado y fecha, con fallback claramente identificable.
- Caña QUINTAL/LIBRA separada hasta validar equivalencia.
- Históricos de Cacao y Caña identificados con claves de producto distintas.
- Casos de dato ausente y endpoint caído acordados para mantener todas las vistas.
- `ProductSelector` permanece restringido al ID 8 mientras esa sea la instrucción vigente.
