-- Semilla demostrativa para el catálogo maestro de 15 productos.
-- No contiene precios oficiales ni dosis verificadas; aplicar solo mediante
-- sqlite-migrate-insumos-catalogo.cjs o sqlite-initialize-catalogo.cjs.

INSERT INTO categorias_insumos (nombre) VALUES
  ('Semillas'),
  ('Fertilizantes'),
  ('Proteccion de cultivo'),
  ('Riego'),
  ('Mano de obra'),
  ('Maquinaria'),
  ('Otros');

INSERT INTO insumos (id_categoria_insumo, nombre, unidad_base, activo)
SELECT c.id_categoria_insumo, v.nombre, v.unidad_base, 1
FROM (
  SELECT 'Semillas' AS categoria, 'Semilla de maiz' AS nombre, 'kg' AS unidad_base
  UNION ALL SELECT 'Semillas', 'Semilla de frijol', 'kg'
  UNION ALL SELECT 'Semillas', 'Semilla de arroz', 'kg'
  UNION ALL SELECT 'Semillas', 'Semilla de tomate', 'kg'
  UNION ALL SELECT 'Semillas', 'Semilla de chile', 'kg'
  UNION ALL SELECT 'Semillas', 'Plantin de loroco', 'unidad'
  UNION ALL SELECT 'Semillas', 'Hijuelo de platano', 'unidad'
  UNION ALL SELECT 'Semillas', 'Plantin de naranja', 'unidad'
  UNION ALL SELECT 'Semillas', 'Plantin de cafe', 'unidad'
  UNION ALL SELECT 'Semillas', 'Plantin de cacao', 'unidad'
  UNION ALL SELECT 'Fertilizantes', 'Urea 46%', 'kg'
  UNION ALL SELECT 'Fertilizantes', 'Formula 12-24-12', 'kg'
  UNION ALL SELECT 'Fertilizantes', 'Muriato de potasio', 'kg'
  UNION ALL SELECT 'Fertilizantes', 'Cal agricola', 'kg'
  UNION ALL SELECT 'Fertilizantes', 'Abono organico', 'kg'
  UNION ALL SELECT 'Proteccion de cultivo', 'Glifosato', 'litro'
  UNION ALL SELECT 'Proteccion de cultivo', '2,4-D', 'litro'
  UNION ALL SELECT 'Proteccion de cultivo', 'Mancozeb', 'kg'
  UNION ALL SELECT 'Proteccion de cultivo', 'Cipermetrina', 'litro'
) AS v
JOIN categorias_insumos c ON c.nombre = v.categoria;

INSERT INTO alias_insumos (id_insumo, alias)
SELECT i.id_insumo, v.alias
FROM (
  SELECT 'Urea 46%' AS insumo, 'UREA 46%' AS alias
  UNION ALL SELECT 'Urea 46%', 'Urea'
  UNION ALL SELECT 'Urea 46%', 'Fertilizante urea'
  UNION ALL SELECT 'Formula 12-24-12', '12-24-12'
  UNION ALL SELECT 'Formula 12-24-12', 'Formula 12-24-12'
  UNION ALL SELECT 'Glifosato', 'Glifosato 48%'
  UNION ALL SELECT 'Mancozeb', 'Mancozeb 80%'
  UNION ALL SELECT 'Cipermetrina', 'Cipermetrina 20%'
  UNION ALL SELECT 'Semilla de maiz', 'Semilla maiz'
  UNION ALL SELECT 'Semilla de frijol', 'Semilla frijol'
) AS v
JOIN insumos i ON i.nombre = v.insumo;

INSERT INTO fuentes_precio
  (institucion, titulo, fecha_publicacion, es_ejemplo, notas)
VALUES
  ('Datos de ejemplo', 'Precios y dosis de ejemplo para pruebas', '2026-01-01', 1,
   'Cifras ilustrativas; reemplazar con precios y dosis verificados para la zona y temporada.');

INSERT INTO precios_insumos
  (id_insumo, precio_unitario, moneda, vigente_desde, id_fuente)
SELECT i.id_insumo, v.precio_unitario, 'USD', '2026-01-01', f.id_fuente
FROM (
  SELECT 'Semilla de maiz' AS insumo, 2.5000 AS precio_unitario
  UNION ALL SELECT 'Semilla de frijol', 3.0000
  UNION ALL SELECT 'Semilla de arroz', 1.2000
  UNION ALL SELECT 'Semilla de tomate', 60.0000
  UNION ALL SELECT 'Semilla de chile', 80.0000
  UNION ALL SELECT 'Plantin de loroco', 0.3500
  UNION ALL SELECT 'Hijuelo de platano', 0.3000
  UNION ALL SELECT 'Plantin de naranja', 1.5000
  UNION ALL SELECT 'Plantin de cafe', 0.4000
  UNION ALL SELECT 'Plantin de cacao', 0.4500
  UNION ALL SELECT 'Urea 46%', 0.5500
  UNION ALL SELECT 'Formula 12-24-12', 0.6500
  UNION ALL SELECT 'Muriato de potasio', 0.6000
  UNION ALL SELECT 'Cal agricola', 0.1500
  UNION ALL SELECT 'Abono organico', 0.2000
  UNION ALL SELECT 'Glifosato', 6.0000
  UNION ALL SELECT '2,4-D', 5.0000
  UNION ALL SELECT 'Mancozeb', 8.0000
  UNION ALL SELECT 'Cipermetrina', 7.0000
) AS v
JOIN insumos i ON i.nombre = v.insumo
JOIN fuentes_precio f
  ON f.institucion = 'Datos de ejemplo'
 AND f.titulo = 'Precios y dosis de ejemplo para pruebas';

WITH recetas(codigo_producto, insumo, cantidad_por_hectarea, etapa) AS (
  VALUES
    ('prod-maiz-blanco', 'Semilla de maiz', 20.0000, 'general'),
    ('prod-maiz-blanco', 'Urea 46%', 200.0000, 'general'),
    ('prod-maiz-blanco', 'Formula 12-24-12', 250.0000, 'general'),
    ('prod-maiz-blanco', 'Glifosato', 2.0000, 'general'),
    ('prod-maiz-blanco', 'Cipermetrina', 1.0000, 'general'),
    ('prod-maiz-amarillo', 'Semilla de maiz', 20.0000, 'general'),
    ('prod-maiz-amarillo', 'Urea 46%', 200.0000, 'general'),
    ('prod-maiz-amarillo', 'Formula 12-24-12', 250.0000, 'general'),
    ('prod-maiz-amarillo', 'Glifosato', 2.0000, 'general'),
    ('prod-maiz-amarillo', 'Cipermetrina', 1.0000, 'general'),
    ('prod-frijol-rojo-seda', 'Semilla de frijol', 25.0000, 'general'),
    ('prod-frijol-rojo-seda', 'Urea 46%', 100.0000, 'general'),
    ('prod-frijol-rojo-seda', 'Formula 12-24-12', 200.0000, 'general'),
    ('prod-frijol-rojo-seda', 'Mancozeb', 2.0000, 'general'),
    ('prod-frijol-rojo-seda', 'Cipermetrina', 1.0000, 'general'),
    ('prod-arroz-blanco-grano-de-oro', 'Semilla de arroz', 80.0000, 'general'),
    ('prod-arroz-blanco-grano-de-oro', 'Urea 46%', 180.0000, 'general'),
    ('prod-arroz-blanco-grano-de-oro', 'Formula 12-24-12', 150.0000, 'general'),
    ('prod-arroz-blanco-grano-de-oro', 'Glifosato', 2.0000, 'general'),
    ('prod-tomate-cocina', 'Semilla de tomate', 0.3000, 'general'),
    ('prod-tomate-cocina', 'Abono organico', 2000.0000, 'general'),
    ('prod-tomate-cocina', 'Formula 12-24-12', 300.0000, 'general'),
    ('prod-tomate-cocina', 'Mancozeb', 3.0000, 'general'),
    ('prod-tomate-cocina', 'Cipermetrina', 2.0000, 'general'),
    ('prod-chile-verde-dulce', 'Semilla de chile', 0.5000, 'general'),
    ('prod-chile-verde-dulce', 'Abono organico', 2000.0000, 'general'),
    ('prod-chile-verde-dulce', 'Formula 12-24-12', 300.0000, 'general'),
    ('prod-chile-verde-dulce', 'Mancozeb', 3.0000, 'general'),
    ('prod-chile-verde-dulce', 'Cipermetrina', 2.0000, 'general'),
    ('prod-loroco', 'Plantin de loroco', 2500.0000, 'general'),
    ('prod-loroco', 'Abono organico', 1500.0000, 'general'),
    ('prod-loroco', 'Formula 12-24-12', 200.0000, 'general'),
    ('prod-platano-maduro-verde', 'Hijuelo de platano', 1500.0000, 'general'),
    ('prod-platano-maduro-verde', 'Urea 46%', 300.0000, 'general'),
    ('prod-platano-maduro-verde', 'Muriato de potasio', 200.0000, 'general'),
    ('prod-platano-maduro-verde', 'Abono organico', 1000.0000, 'general'),
    ('prod-naranja', 'Plantin de naranja', 400.0000, 'general'),
    ('prod-naranja', 'Urea 46%', 150.0000, 'general'),
    ('prod-naranja', 'Formula 12-24-12', 250.0000, 'general'),
    ('prod-naranja', 'Mancozeb', 2.0000, 'general'),
    ('prod-cafe-oro', 'Plantin de cafe', 2500.0000, 'general'),
    ('prod-cafe-oro', 'Urea 46%', 200.0000, 'general'),
    ('prod-cafe-oro', 'Formula 12-24-12', 250.0000, 'general'),
    ('prod-cafe-oro', 'Mancozeb', 2.0000, 'general')
)
INSERT INTO requerimientos_cultivo
  (id_producto, id_insumo, cantidad_por_hectarea, etapa, es_ejemplo)
SELECT p.id_producto, i.id_insumo, r.cantidad_por_hectarea, r.etapa, 1
FROM recetas r
JOIN identidades_productos p ON p.codigo_estable = r.codigo_producto
JOIN insumos i ON i.nombre = r.insumo;
