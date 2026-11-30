// Carga el catálogo de insumos demostrativo en una base con el supercatálogo.
// Es de inspección por defecto; --apply crea un respaldo y aplica en transacción.
const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const ROOT = path.resolve(__dirname, '..');
const SEED = path.join(ROOT, 'catalogos_insumos_maestro.sql');
const VERSION = '002_catalogo_insumos_maestro_sqlite';
const MASTER_CODES = [
  'prod-maiz-blanco', 'prod-maiz-amarillo', 'prod-frijol-rojo-seda',
  'prod-arroz-blanco-grano-de-oro', 'prod-tomate-cocina',
  'prod-chile-verde-dulce', 'prod-loroco', 'prod-platano-maduro-verde',
  'prod-naranja', 'prod-cafe-oro', 'prod-cana-azucar', 'prod-maicillo-sorgo',
  'prod-quesillo-especial-pupusero', 'prod-queso-duro-viejo-malla',
  'prod-leche-cruda'
];
const INPUT_TABLES = [
  'categorias_insumos', 'insumos', 'alias_insumos', 'fuentes_precio',
  'precios_insumos', 'requerimientos_cultivo'
];

function parse(argv) {
  const options = { apply: false, dbPath: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--apply') options.apply = true;
    else if (argv[i] === '--db' && argv[i + 1]) options.dbPath = path.resolve(argv[++i]);
    else throw new Error(`Argumento no reconocido: ${argv[i]}`);
  }
  if (!options.dbPath) throw new Error('Indica --db <ruta-a-sqlite>.');
  return options;
}

function tableExists(db, name) {
  return Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));
}

function assertIntegrity(db, label) {
  const result = db.pragma('integrity_check');
  if (result.length !== 1 || result[0].integrity_check !== 'ok') {
    throw new Error(`${label}: PRAGMA integrity_check no pasó.`);
  }
  if (db.pragma('foreign_key_check').length) throw new Error(`${label}: hay claves foráneas inválidas.`);
}

function assertMasterCatalog(db) {
  const rows = db.prepare(
    'SELECT codigo_estable, id_dashboard FROM identidades_productos ' +
    'WHERE id_dashboard IS NOT NULL ORDER BY id_dashboard'
  ).all();
  if (rows.length !== MASTER_CODES.length || rows.some((row, index) =>
    Number(row.id_dashboard) !== index + 1 || row.codigo_estable !== MASTER_CODES[index]
  )) {
    throw new Error('La base no contiene el supercatálogo actual de 15 productos; no se modificó.');
  }
}

function preflight(db) {
  assertIntegrity(db, 'Prevalidación');
  for (const table of ['identidades_productos', ...INPUT_TABLES, 'migraciones_sqlite_aplicadas']) {
    if (!tableExists(db, table)) throw new Error(`Falta la tabla requerida ${table}; usa la base del catálogo maestro.`);
  }
  assertMasterCatalog(db);

  const applied = db.prepare('SELECT 1 FROM migraciones_sqlite_aplicadas WHERE version=?').get(VERSION);
  if (applied) return true;

  for (const table of INPUT_TABLES) {
    const count = Number(db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get().n);
    if (count !== 0) {
      throw new Error(`La tabla ${table} ya contiene datos; no se sobrescribió ni mezcló el catálogo.`);
    }
  }
  return false;
}

function assertSeed(db) {
  const expected = [
    ['categorias_insumos', 7],
    ['insumos', 19],
    ['alias_insumos', 10],
    ['fuentes_precio', 1],
    ['precios_insumos', 19],
    ['requerimientos_cultivo', 44]
  ];
  for (const [table, count] of expected) {
    const actual = Number(db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get().n);
    if (actual !== count) throw new Error(`Se esperaban ${count} filas en ${table}; se encontraron ${actual}.`);
  }
  const invalidRecipes = Number(db.prepare(
    'SELECT COUNT(*) AS n FROM requerimientos_cultivo r ' +
    'JOIN identidades_productos p ON p.id_producto=r.id_producto ' +
    'WHERE p.id_dashboard IS NULL OR p.id_dashboard > 10'
  ).get().n);
  if (invalidRecipes !== 0) throw new Error('Las dosis demostrativas no quedaron asociadas a cultivos maestros esperados.');
  if (Number(db.prepare('SELECT COUNT(*) AS n FROM fuentes_precio WHERE es_ejemplo=1').get().n) !== 1) {
    throw new Error('La fuente demostrativa no quedó identificada correctamente.');
  }
  assertMasterCatalog(db);
  assertIntegrity(db, 'Validación posterior');
}

async function createVerifiedBackup(db, dbPath) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = `${dbPath}.${stamp}.pre-${VERSION}.bak`;
  await db.backup(target);
  const backup = new Database(target, { readonly: true, fileMustExist: true });
  try {
    assertIntegrity(backup, 'Respaldo');
    assertMasterCatalog(backup);
    if (Number(backup.prepare('SELECT COUNT(*) AS n FROM insumos').get().n) !== 0) {
      throw new Error('El respaldo no conserva el estado inicial esperado del catálogo de insumos.');
    }
  } finally {
    backup.close();
  }
  return target;
}

async function main() {
  const options = parse(process.argv.slice(2));
  if (!fs.existsSync(options.dbPath)) throw new Error(`No existe la base: ${options.dbPath}`);
  if (!fs.existsSync(SEED)) throw new Error(`No existe la semilla: ${SEED}`);

  const db = new Database(options.dbPath, { fileMustExist: true });
  try {
    db.pragma('foreign_keys = ON');
    const alreadyApplied = preflight(db);
    if (alreadyApplied) {
      console.log(`${VERSION}: ya aplicada; sin cambios.`);
      return;
    }
    if (!options.apply) {
      console.log(`${VERSION}: prevalidación correcta; no se escribió nada. Agrega --apply para aplicar.`);
      return;
    }

    const backupPath = await createVerifiedBackup(db, options.dbPath);
    console.log(`Respaldo verificado: ${backupPath}`);
    db.exec('BEGIN IMMEDIATE');
    try {
      preflight(db);
      db.exec(fs.readFileSync(SEED, 'utf8'));
      assertSeed(db);
      db.prepare('INSERT INTO migraciones_sqlite_aplicadas(version) VALUES (?)').run(VERSION);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    console.log(`${VERSION}: aplicado y validado.`);
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error(`Migración detenida: ${error.message}`);
  process.exitCode = 1;
});
