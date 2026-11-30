// Actualiza unidades del catálogo maestro sin tocar IDs ni borrar unidades antiguas.
// Solo escribe en data/agronomodigital_integracion.db, con --apply y respaldo previo.
const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const ROOT = path.resolve(__dirname, '..');
const VERSION = '003_unidades_comerciales_dashboard';
const DB_EXPECTED = path.join(ROOT, 'data', 'agronomodigital_integracion.db');
const MASTER_CODES = [
  'prod-maiz-blanco', 'prod-maiz-amarillo', 'prod-frijol-rojo-seda',
  'prod-arroz-blanco-grano-de-oro', 'prod-tomate-cocina', 'prod-chile-verde-dulce',
  'prod-loroco', 'prod-platano-maduro-verde', 'prod-naranja', 'prod-cafe-oro',
  'prod-cana-azucar', 'prod-maicillo-sorgo', 'prod-quesillo-especial-pupusero',
  'prod-queso-duro-viejo-malla', 'prod-leche-cruda'
];
const UNITS = [
  ['QUINTAL', 'Quintal (100 lb)'], ['LIBRA', 'Libra'], ['CAJA', 'Caja'],
  ['SACO', 'Saco'], ['JABA', 'Jaba'], ['CIENTO', 'Ciento'], ['BOTELLA', 'Botella'],
  ['UNIDAD', 'Unidad'], ['TONELADA', 'Tonelada'], ['CARTON', 'Cartón']
];
const PRODUCTS = [
  [1, 'quintal (100 lb)', ['QUINTAL', 'LIBRA']], [2, 'quintal (100 lb)', ['QUINTAL', 'LIBRA']],
  [3, 'quintal (100 lb)', ['QUINTAL', 'LIBRA']], [4, 'quintal (100 lb)', ['QUINTAL', 'LIBRA']],
  [5, 'caja', ['CAJA', 'LIBRA']], [6, 'caja', ['CAJA', 'UNIDAD']],
  [7, 'libra', ['LIBRA']], [8, 'ciento', ['CIENTO', 'UNIDAD']],
  [9, 'caja', ['CAJA', 'UNIDAD']], [10, 'quintal (100 lb)', ['QUINTAL', 'LIBRA']],
  [11, 'tonelada', ['TONELADA', 'UNIDAD']], [12, 'quintal (100 lb)', ['QUINTAL', 'LIBRA']],
  [13, 'libra', ['LIBRA']], [14, 'libra', ['LIBRA']], [15, 'botella', ['BOTELLA']]
];

function parse(argv) {
  const options = { apply: false, dbPath: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--apply') options.apply = true;
    else if (argv[i] === '--db' && argv[i + 1]) options.dbPath = path.resolve(argv[++i]);
    else throw new Error(`Argumento no reconocido: ${argv[i]}`);
  }
  if (!options.dbPath) throw new Error('Indica --db data/agronomodigital_integracion.db.');
  if (options.dbPath.toLowerCase() !== DB_EXPECTED.toLowerCase()) {
    throw new Error(`Destino no permitido. Esta migración solo acepta ${DB_EXPECTED}`);
  }
  return options;
}

function verify(db) {
  const integrity = db.pragma('integrity_check');
  if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') throw new Error('integrity_check falló.');
  if (db.pragma('foreign_key_check').length) throw new Error('La base contiene claves foráneas inválidas.');
  for (const table of ['productos', 'identidades_productos', 'unidades_comerciales', 'unidades_comerciales_producto', 'migraciones_sqlite_aplicadas']) {
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table)) throw new Error(`Falta tabla ${table}.`);
  }
  const identities = db.prepare('SELECT id_dashboard,codigo_estable,id_producto FROM identidades_productos WHERE id_dashboard IS NOT NULL ORDER BY id_dashboard').all();
  if (identities.length !== MASTER_CODES.length || identities.some((row, index) => Number(row.id_dashboard) !== index + 1 || row.codigo_estable !== MASTER_CODES[index])) {
    throw new Error('Los 15 IDs/claves del catálogo maestro no coinciden; no se modificó la base.');
  }
  return identities;
}

async function backupVerified(db, dbPath, identities) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = `${dbPath}.${stamp}.pre-${VERSION}.bak`;
  await db.backup(backupPath);
  const copy = new Database(backupPath, { readonly: true, fileMustExist: true });
  try {
    const check = copy.pragma('integrity_check');
    if (check.length !== 1 || check[0].integrity_check !== 'ok') throw new Error('El respaldo no pasó integrity_check.');
    const snapshot = copy.prepare('SELECT id_dashboard,codigo_estable,id_producto FROM identidades_productos WHERE id_dashboard IS NOT NULL ORDER BY id_dashboard').all();
    if (JSON.stringify(snapshot) !== JSON.stringify(identities)) throw new Error('El respaldo no conserva el catálogo maestro.');
  } finally {
    copy.close();
  }
  return backupPath;
}

async function main() {
  const options = parse(process.argv.slice(2));
  if (!fs.existsSync(options.dbPath)) throw new Error(`No existe el destino permitido: ${options.dbPath}`);
  const db = new Database(options.dbPath, { fileMustExist: true });
  try {
    db.pragma('foreign_keys = ON');
    const identities = verify(db);
    const applied = db.prepare('SELECT 1 FROM migraciones_sqlite_aplicadas WHERE version=?').get(VERSION);
    if (applied) {
      console.log(`${VERSION}: ya registrada; sin cambios.`);
      return;
    }
    if (!options.apply) {
      console.log(`${VERSION}: prevalidación correcta para ${identities.length} productos; no se escribió nada. Agrega --apply para aplicar.`);
      return;
    }

    const backupPath = await backupVerified(db, options.dbPath, identities);
    console.log(`Respaldo verificado: ${backupPath}`);
    db.exec('BEGIN IMMEDIATE');
    try {
      verify(db);
      const insertUnit = db.prepare('INSERT INTO unidades_comerciales (codigo,nombre) VALUES (?,?) ON CONFLICT(codigo) DO NOTHING');
      for (const [code, name] of UNITS) insertUnit.run(code, name);
      const insertProductUnit = db.prepare(
        'INSERT INTO unidades_comerciales_producto (id_producto,unidad_comercial) VALUES (?,?) ON CONFLICT DO NOTHING'
      );
      const updateUnit = db.prepare('UPDATE productos SET unidad=? WHERE id_producto=?');
      for (const [dashboardId, unit, commercialUnits] of PRODUCTS) {
        const identity = identities.find((row) => Number(row.id_dashboard) === dashboardId);
        if (!identity) throw new Error(`No hay identidad para Dashboard ID ${dashboardId}.`);
        for (const commercialUnit of commercialUnits) insertProductUnit.run(identity.id_producto, commercialUnit);
        updateUnit.run(unit, identity.id_producto);
      }
      db.prepare('INSERT INTO migraciones_sqlite_aplicadas(version) VALUES (?)').run(VERSION);
      for (const [dashboardId, unit, commercialUnits] of PRODUCTS) {
        const identity = identities.find((row) => Number(row.id_dashboard) === dashboardId);
        const product = db.prepare('SELECT unidad FROM productos WHERE id_producto=?').get(identity.id_producto);
        if (product.unidad !== unit) throw new Error(`No se actualizó la unidad del producto ${dashboardId}.`);
        for (const commercialUnit of commercialUnits) {
          if (!db.prepare('SELECT 1 FROM unidades_comerciales_producto WHERE id_producto=? AND unidad_comercial=?').get(identity.id_producto, commercialUnit)) {
            throw new Error(`Falta unidad ${commercialUnit} para producto ${dashboardId}.`);
          }
        }
      }
      verify(db);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    console.log(`${VERSION}: aplicada; claves estables preservadas y unidades comerciales configuradas.`);
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error(`Migración detenida: ${error.message}`);
  process.exitCode = 1;
});
