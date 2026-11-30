-- BORRADOR DE MIGRACIÓN SQLITE. NO EJECUTAR SIN AUTORIZACIÓN EXPLÍCITA.
-- El runner dedicado debe ejecutar este archivo en una única transacción.
-- Conserva productos e IDs heredados; los IDs 11–14 no se reutilizan.

CREATE TABLE identidades_productos (
    codigo_estable TEXT NOT NULL PRIMARY KEY,
    id_producto INTEGER NOT NULL UNIQUE,
    id_dashboard INTEGER UNIQUE,
    nombre_dashboard TEXT,
    categoria_dashboard TEXT,
    FOREIGN KEY (id_producto) REFERENCES productos(id_producto)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (id_dashboard IS NULL OR id_dashboard BETWEEN 1 AND 15),
    CHECK (categoria_dashboard IS NULL OR categoria_dashboard IN (
        'Granos Básicos',
        'Hortalizas y Frutas',
        'Cultivos Tradicionales y Agroexportación',
        'Sector Lácteo y Ganadería'
    )),
    CHECK (
        (id_dashboard IS NULL AND nombre_dashboard IS NULL AND categoria_dashboard IS NULL)
        OR (id_dashboard IS NOT NULL AND nombre_dashboard IS NOT NULL AND categoria_dashboard IS NOT NULL)
    )
);

CREATE TABLE unidades_comerciales (
    codigo TEXT NOT NULL PRIMARY KEY,
    nombre TEXT NOT NULL UNIQUE,
    CHECK (codigo = UPPER(TRIM(codigo)))
);

CREATE TABLE unidades_comerciales_producto (
    id_producto INTEGER NOT NULL,
    unidad_comercial TEXT NOT NULL,
    PRIMARY KEY (id_producto, unidad_comercial),
    FOREIGN KEY (id_producto) REFERENCES productos(id_producto)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    FOREIGN KEY (unidad_comercial) REFERENCES unidades_comerciales(codigo)
        ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO unidades_comerciales (codigo, nombre) VALUES
  ('QUINTAL', 'Quintal'),
  ('LIBRA', 'Libra'),
  ('CAJA', 'Caja'),
  ('SACO', 'Saco'),
  ('JABA', 'Jaba'),
  ('CIENTO', 'Ciento'),
  ('BOTELLA', 'Botella');

ALTER TABLE historial_precios ADD COLUMN unidad_comercial TEXT
    REFERENCES unidades_comerciales(codigo);

-- Los IDs 1–10 conservan sus identidades históricas y se vinculan con el
-- catálogo maestro. Los IDs 11–14 permanecen exclusivamente históricos.
INSERT INTO identidades_productos
    (codigo_estable, id_producto, id_dashboard, nombre_dashboard, categoria_dashboard)
VALUES
  ('prod-maiz-blanco', 1, 1, 'Maíz Blanco', 'Granos Básicos'),
  ('prod-maiz-amarillo', 2, 2, 'Maíz Amarillo', 'Granos Básicos'),
  ('prod-frijol-rojo-seda', 3, 3, 'Frijol Rojo / Seda', 'Granos Básicos'),
  ('prod-arroz-blanco-grano-de-oro', 4, 4, 'Arroz Blanco (Grano de Oro)', 'Granos Básicos'),
  ('prod-tomate-cocina', 5, 5, 'Tomate de Cocina', 'Hortalizas y Frutas'),
  ('prod-chile-verde-dulce', 6, 6, 'Chile Verde Dulce', 'Hortalizas y Frutas'),
  ('prod-loroco', 7, 7, 'Loroco', 'Hortalizas y Frutas'),
  ('prod-platano-maduro-verde', 8, 8, 'Plátano Maduro o Verde', 'Hortalizas y Frutas'),
  ('prod-naranja', 9, 9, 'Naranja', 'Hortalizas y Frutas'),
  ('prod-cafe-oro', 10, 10, 'Café Oro', 'Cultivos Tradicionales y Agroexportación'),
  ('legacy-cacao', 11, NULL, NULL, NULL),
  ('legacy-yuca', 12, NULL, NULL, NULL),
  ('legacy-ayote', 13, NULL, NULL, NULL),
  ('legacy-pepino', 14, NULL, NULL, NULL);

-- Crear productos nuevos sin asignarles IDs históricos. No modificar la unidad
-- operacional heredada de productos existentes.
INSERT INTO productos (nombre, unidad, tipo_producto, activo) VALUES
  ('Caña de Azúcar', 'quintal', 'cultivo_industrial', 1),
  ('Maicillo (Sorgo)', 'quintal', 'grano', 1),
  ('Quesillo (Especial Pupusero)', 'libra', 'lacteo', 1),
  ('Queso Duro Viejo / Malla', 'libra', 'lacteo', 1),
  ('Leche Cruda', 'botella', 'lacteo', 1);

INSERT INTO identidades_productos
    (codigo_estable, id_producto, id_dashboard, nombre_dashboard, categoria_dashboard)
SELECT 'prod-cana-azucar', id_producto, 11, 'Caña de Azúcar',
       'Cultivos Tradicionales y Agroexportación'
FROM productos WHERE nombre = 'Caña de Azúcar';
INSERT INTO identidades_productos
    (codigo_estable, id_producto, id_dashboard, nombre_dashboard, categoria_dashboard)
SELECT 'prod-maicillo-sorgo', id_producto, 12, 'Maicillo (Sorgo)', 'Granos Básicos'
FROM productos WHERE nombre = 'Maicillo (Sorgo)';
INSERT INTO identidades_productos
    (codigo_estable, id_producto, id_dashboard, nombre_dashboard, categoria_dashboard)
SELECT 'prod-quesillo-especial-pupusero', id_producto, 13,
       'Quesillo (Especial Pupusero)', 'Sector Lácteo y Ganadería'
FROM productos WHERE nombre = 'Quesillo (Especial Pupusero)';
INSERT INTO identidades_productos
    (codigo_estable, id_producto, id_dashboard, nombre_dashboard, categoria_dashboard)
SELECT 'prod-queso-duro-viejo-malla', id_producto, 14,
       'Queso Duro Viejo / Malla', 'Sector Lácteo y Ganadería'
FROM productos WHERE nombre = 'Queso Duro Viejo / Malla';
INSERT INTO identidades_productos
    (codigo_estable, id_producto, id_dashboard, nombre_dashboard, categoria_dashboard)
SELECT 'prod-leche-cruda', id_producto, 15, 'Leche Cruda', 'Sector Lácteo y Ganadería'
FROM productos WHERE nombre = 'Leche Cruda';

INSERT INTO unidades_comerciales_producto (id_producto, unidad_comercial)
SELECT id_producto, 'QUINTAL' FROM identidades_productos WHERE id_dashboard IN (1, 2, 3, 4, 10, 12);
INSERT INTO unidades_comerciales_producto (id_producto, unidad_comercial)
SELECT id_producto, 'CAJA' FROM identidades_productos WHERE id_dashboard IN (5, 6);
INSERT INTO unidades_comerciales_producto (id_producto, unidad_comercial)
SELECT id_producto, 'SACO' FROM identidades_productos WHERE id_dashboard = 7;
INSERT INTO unidades_comerciales_producto (id_producto, unidad_comercial)
SELECT id_producto, 'JABA' FROM identidades_productos WHERE id_dashboard = 8;
INSERT INTO unidades_comerciales_producto (id_producto, unidad_comercial)
SELECT id_producto, 'CIENTO' FROM identidades_productos WHERE id_dashboard = 9;
INSERT INTO unidades_comerciales_producto (id_producto, unidad_comercial)
SELECT id_producto, 'QUINTAL' FROM identidades_productos WHERE id_dashboard = 11;
INSERT INTO unidades_comerciales_producto (id_producto, unidad_comercial)
SELECT id_producto, 'LIBRA' FROM identidades_productos WHERE id_dashboard IN (11, 13, 14);
INSERT INTO unidades_comerciales_producto (id_producto, unidad_comercial)
SELECT id_producto, 'BOTELLA' FROM identidades_productos WHERE id_dashboard = 15;

CREATE INDEX idx_historial_producto_unidad_canal_fecha
    ON historial_precios(id_producto, unidad_comercial, id_canal, fecha, id_precio);

CREATE TRIGGER trg_historial_precio_unidad_insert
BEFORE INSERT ON historial_precios
WHEN NEW.unidad_comercial IS NULL
  OR NEW.unidad_comercial <> UPPER(TRIM(NEW.unidad_comercial))
  OR NOT EXISTS (
      SELECT 1 FROM unidades_comerciales u WHERE u.codigo = NEW.unidad_comercial
  )
  OR (NEW.id_producto IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM unidades_comerciales_producto up
      WHERE up.id_producto = NEW.id_producto
        AND up.unidad_comercial = NEW.unidad_comercial
  ))
BEGIN
    SELECT RAISE(ABORT, 'unidad_comercial obligatoria, canonica y habilitada para el alcance');
END;

CREATE TRIGGER trg_historial_precio_unidad_update
BEFORE UPDATE OF id_producto, unidad_comercial ON historial_precios
WHEN NEW.unidad_comercial IS NULL
  OR NEW.unidad_comercial <> UPPER(TRIM(NEW.unidad_comercial))
  OR NOT EXISTS (
      SELECT 1 FROM unidades_comerciales u WHERE u.codigo = NEW.unidad_comercial
  )
  OR (NEW.id_producto IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM unidades_comerciales_producto up
      WHERE up.id_producto = NEW.id_producto
        AND up.unidad_comercial = NEW.unidad_comercial
  ))
BEGIN
    SELECT RAISE(ABORT, 'unidad_comercial obligatoria, canonica y habilitada para el alcance');
END;

CREATE TRIGGER trg_unidad_producto_proteger_delete
BEFORE DELETE ON unidades_comerciales_producto
WHEN EXISTS (
    SELECT 1 FROM historial_precios h
    WHERE h.id_producto = OLD.id_producto
      AND h.unidad_comercial = OLD.unidad_comercial
)
BEGIN
    SELECT RAISE(ABORT, 'unidad comercial con historial asociado');
END;

CREATE TRIGGER trg_unidad_producto_proteger_update
BEFORE UPDATE OF id_producto, unidad_comercial ON unidades_comerciales_producto
WHEN EXISTS (
    SELECT 1 FROM historial_precios h
    WHERE h.id_producto = OLD.id_producto
      AND h.unidad_comercial = OLD.unidad_comercial
)
BEGIN
    SELECT RAISE(ABORT, 'unidad comercial con historial asociado');
END;

CREATE TRIGGER trg_identidad_producto_proteger_delete
BEFORE DELETE ON identidades_productos
WHEN EXISTS (SELECT 1 FROM historial_precios h WHERE h.id_producto = OLD.id_producto)
BEGIN
    SELECT RAISE(ABORT, 'identidad de producto con historial asociado');
END;

CREATE TRIGGER trg_identidad_producto_proteger_update
BEFORE UPDATE OF codigo_estable, id_producto ON identidades_productos
WHEN EXISTS (SELECT 1 FROM historial_precios h WHERE h.id_producto = OLD.id_producto)
BEGIN
    SELECT RAISE(ABORT, 'identidad de producto con historial asociado');
END;
