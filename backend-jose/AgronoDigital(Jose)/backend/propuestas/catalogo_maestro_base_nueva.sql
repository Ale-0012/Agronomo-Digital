-- SEMILLA PARA BASE SQLITE NUEVA. NO EJECUTAR MANUALMENTE.
-- El inicializador dedicado aplica schema.sql, catalogos.sql y esta semilla
-- dentro de una transacción. Conserva los productos legacy 1–14 y enlaza al
-- catálogo maestro sin reutilizar sus IDs 11–14.

INSERT INTO unidades_comerciales (codigo, nombre) VALUES
  ('QUINTAL', 'Quintal'),
  ('LIBRA', 'Libra'),
  ('CAJA', 'Caja'),
  ('SACO', 'Saco'),
  ('JABA', 'Jaba'),
  ('CIENTO', 'Ciento'),
  ('BOTELLA', 'Botella');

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

-- IDs internos generados por SQLite. Son distintos de las identidades legacy
-- Cacao/Yuca/Ayote/Pepino y no se fijan a los IDs locales del Dashboard.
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
