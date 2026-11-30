// Runner SQLite explícito para la migración 002. No se importa desde el API.
// Solo inspecciona por defecto; la tarea actual no ejecuta --apply.
const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const MIGRATION_ID = '002_catalogo_estable_unidades_precios_sqlite';
const SQL_PATH = path.resolve(__dirname, '..', 'propuestas', `${MIGRATION_ID}.sql`);
const OLD_PRODUCTS = [
    [1, 'Maiz blanco', 'quintal', 'grano'],
    [2, 'Maiz amarillo', 'quintal', 'grano'],
    [3, 'Frijol rojo', 'quintal', 'grano'],
    [4, 'Arroz blanco', 'quintal', 'grano'],
    [5, 'Tomate', 'caja', 'hortaliza'],
    [6, 'Chile verde', 'caja', 'hortaliza'],
    [7, 'Loroco', 'libra', 'hortaliza'],
    [8, 'Platano', 'racimo', 'fruta'],
    [9, 'Naranja', 'quintal', 'fruta'],
    [10, 'Cafe oro', 'quintal', 'grano'],
    [11, 'Cacao', 'quintal', 'grano'],
    [12, 'Yuca', 'quintal', 'tuberculo'],
    [13, 'Ayote', 'unidad', 'hortaliza'],
    [14, 'Pepino', 'unidad', 'hortaliza']
];
const MASTER_NAMES = new Map([
    [1, 'Maíz Blanco'], [2, 'Maíz Amarillo'], [3, 'Frijol Rojo / Seda'],
    [4, 'Arroz Blanco (Grano de Oro)'], [5, 'Tomate de Cocina'],
    [6, 'Chile Verde Dulce'], [7, 'Loroco'], [8, 'Plátano Maduro o Verde'],
    [9, 'Naranja'], [10, 'Café Oro'], [11, 'Caña de Azúcar'],
    [12, 'Maicillo (Sorgo)'], [13, 'Quesillo (Especial Pupusero)'],
    [14, 'Queso Duro Viejo / Malla'], [15, 'Leche Cruda']
]);
const MASTER_CODES = new Map([
    [1, 'prod-maiz-blanco'], [2, 'prod-maiz-amarillo'], [3, 'prod-frijol-rojo-seda'],
    [4, 'prod-arroz-blanco-grano-de-oro'], [5, 'prod-tomate-cocina'],
    [6, 'prod-chile-verde-dulce'], [7, 'prod-loroco'], [8, 'prod-platano-maduro-verde'],
    [9, 'prod-naranja'], [10, 'prod-cafe-oro'], [11, 'prod-cana-azucar'],
    [12, 'prod-maicillo-sorgo'], [13, 'prod-quesillo-especial-pupusero'],
    [14, 'prod-queso-duro-viejo-malla'], [15, 'prod-leche-cruda']
]);
const MASTER_CATEGORIES = new Map([
    [1, 'Granos Básicos'], [2, 'Granos Básicos'], [3, 'Granos Básicos'], [4, 'Granos Básicos'],
    [5, 'Hortalizas y Frutas'], [6, 'Hortalizas y Frutas'], [7, 'Hortalizas y Frutas'],
    [8, 'Hortalizas y Frutas'], [9, 'Hortalizas y Frutas'],
    [10, 'Cultivos Tradicionales y Agroexportación'], [11, 'Cultivos Tradicionales y Agroexportación'],
    [12, 'Granos Básicos'], [13, 'Sector Lácteo y Ganadería'],
    [14, 'Sector Lácteo y Ganadería'], [15, 'Sector Lácteo y Ganadería']
]);
const MASTER_UNITS = new Map([
    [1, ['QUINTAL']], [2, ['QUINTAL']], [3, ['QUINTAL']], [4, ['QUINTAL']],
    [5, ['CAJA']], [6, ['CAJA']], [7, ['SACO']], [8, ['JABA']],
    [9, ['CIENTO']], [10, ['QUINTAL']], [11, ['QUINTAL', 'LIBRA']],
    [12, ['QUINTAL']], [13, ['LIBRA']], [14, ['LIBRA']], [15, ['BOTELLA']]
]);
const CREATED_OBJECTS = [
    ['table', 'identidades_productos'], ['table', 'unidades_comerciales'],
    ['table', 'unidades_comerciales_producto'],
    ['index', 'idx_historial_producto_unidad_canal_fecha'],
    ['trigger', 'trg_historial_precio_unidad_insert'],
    ['trigger', 'trg_historial_precio_unidad_update']
];

function args(argv) {
    const parsed = { apply: false, dbPath: null };
    for (let i = 0; i < argv.length; i += 1) {
        if (argv[i] === '--apply') parsed.apply = true;
        else if (argv[i] === '--db' && argv[i + 1]) parsed.dbPath = path.resolve(argv[++i]);
        else throw new Error(`Argumento no reconocido: ${argv[i]}`);
    }
    if (!parsed.dbPath) throw new Error('Indica --db <ruta-a-sqlite>.');
    return parsed;
}

function tableExists(db, name) {
    return Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));
}
function columnExists(db, table, column) {
    return db.pragma(`table_info(${table})`).some((row) => row.name === column);
}
function objectExists(db, type, name) {
    return Boolean(db.prepare('SELECT 1 FROM sqlite_master WHERE type=? AND name=?').get(type, name));
}
function assertIntegrity(db, label) {
    const integrity = db.pragma('integrity_check');
    if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') {
        throw new Error(`${label}: PRAGMA integrity_check no pasó.`);
    }
    if (db.pragma('foreign_key_check').length) throw new Error(`${label}: hay errores de claves foráneas.`);
}
function hasPartialArtifacts(db) {
    return CREATED_OBJECTS.some(([type, name]) => objectExists(db, type, name))
        || columnExists(db, 'historial_precios', 'unidad_comercial')
        || columnExists(db, 'historial_precios', 'producto_nombre_historico');
}
function preflight(db) {
    assertIntegrity(db, 'Prevalidación');
    for (const table of ['productos', 'historial_precios', 'canales_venta']) {
        if (!tableExists(db, table)) throw new Error(`Falta la tabla requerida ${table}.`);
    }

    if (tableExists(db, 'migraciones_sqlite_aplicadas')) {
        const applied = db.prepare('SELECT version FROM migraciones_sqlite_aplicadas WHERE version=?').get(MIGRATION_ID);
        if (applied) return { alreadyApplied: true };
        const superseded = db.prepare(
            "SELECT version FROM migraciones_sqlite_aplicadas WHERE version='001_catalogo_unidades_precios_sqlite'"
        ).get();
        if (superseded) throw new Error('La migración 001 incompatible aparece registrada; detener y auditar sin reparar automáticamente.');
    }
    if (hasPartialArtifacts(db)) {
        throw new Error('Hay artefactos de la migración anterior o una aplicación parcial; detener y auditar.');
    }

    const rows = db.prepare('SELECT id_producto, nombre, unidad, tipo_producto FROM productos ORDER BY id_producto').all();
    if (rows.length !== OLD_PRODUCTS.length) throw new Error('Se esperaba el catálogo heredado exacto de 14 productos.');
    for (const [id, nombre, unidad, tipo] of OLD_PRODUCTS) {
        const row = rows.find((item) => Number(item.id_producto) === id);
        if (!row || row.nombre !== nombre || row.unidad !== unidad || row.tipo_producto !== tipo) {
            throw new Error(`La identidad heredada ${id} no coincide con el catálogo esperado; no se modifica.`);
        }
    }

    const newMasterNames = [11, 12, 13, 14, 15].map((id) => MASTER_NAMES.get(id));
    const conflictingNames = newMasterNames.filter((name) =>
        db.prepare('SELECT 1 FROM productos WHERE nombre=?').get(name)
    );
    if (conflictingNames.length) {
        throw new Error(`Hay nombres maestros ya presentes fuera del flujo esperado: ${conflictingNames.join(', ')}.`);
    }
    return { alreadyApplied: false };
}

function captureHistoricalSnapshot(db) {
    const products = db.prepare(
        'SELECT id_producto, nombre, unidad, tipo_producto, activo FROM productos WHERE id_producto BETWEEN 11 AND 14 ORDER BY id_producto'
    ).all();
    const prices = db.prepare(
        'SELECT id_precio, id_producto, id_canal, fecha, precio_venta FROM historial_precios ORDER BY id_precio'
    ).all();
    const refs = {};
    for (const table of ['siembras', 'publicaciones', 'estimaciones', 'requerimientos_cultivo']) {
        if (tableExists(db, table) && columnExists(db, table, 'id_producto')) {
            refs[table] = db.prepare(`SELECT id_producto, COUNT(*) AS n FROM ${table} GROUP BY id_producto ORDER BY id_producto`).all();
        }
    }
    return JSON.stringify({ products, prices, refs });
}

function checkPostconditions(db, historicalSnapshot) {
    const identities = db.prepare(
        'SELECT codigo_estable, id_producto, id_dashboard, nombre_dashboard, categoria_dashboard FROM identidades_productos WHERE id_dashboard IS NOT NULL ORDER BY id_dashboard'
    ).all();
    if (identities.length !== 15) throw new Error(`Se esperaban 15 identidades maestras; hay ${identities.length}.`);
    for (let id = 1; id <= 15; id += 1) {
        const row = identities.find((item) => Number(item.id_dashboard) === id);
        if (!row || row.nombre_dashboard !== MASTER_NAMES.get(id)
            || row.codigo_estable !== MASTER_CODES.get(id)
            || row.categoria_dashboard !== MASTER_CATEGORIES.get(id)) {
            throw new Error(`Mapeo maestro incorrecto para ID Dashboard ${id}.`);
        }
        const internalId = Number(row.id_producto);
        if ((id <= 10 && internalId !== id) || (id >= 11 && internalId <= 14)) {
            throw new Error(`El ID interno del producto Dashboard ${id} reutiliza una identidad histórica o no coincide con su identidad existente.`);
        }
    }
    const legacy = db.prepare(
        'SELECT codigo_estable, id_producto FROM identidades_productos WHERE codigo_estable IN (\'legacy-cacao\',\'legacy-yuca\',\'legacy-ayote\',\'legacy-pepino\') ORDER BY id_producto'
    ).all();
    if (JSON.stringify(legacy.map((r) => Number(r.id_producto))) !== JSON.stringify([11, 12, 13, 14])) {
        throw new Error('No se conservaron las cuatro identidades históricas en sus IDs internos originales.');
    }
    const pairs = db.prepare(
        'SELECT i.id_dashboard, u.unidad_comercial FROM identidades_productos i ' +
            'JOIN unidades_comerciales_producto u ON u.id_producto=i.id_producto ' +
            'WHERE i.id_dashboard IS NOT NULL ORDER BY i.id_dashboard, u.unidad_comercial'
    ).all();
    const expectedCount = [...MASTER_UNITS.values()].reduce((n, units) => n + units.length, 0);
    if (pairs.length !== expectedCount) throw new Error(`Se esperaban ${expectedCount} unidades producto; hay ${pairs.length}.`);
    for (const [id, expected] of MASTER_UNITS) {
        const actual = pairs.filter((row) => Number(row.id_dashboard) === id).map((row) => row.unidad_comercial).sort();
        if (JSON.stringify(actual) !== JSON.stringify([...expected].sort())) throw new Error(`Unidades incorrectas para producto Dashboard ${id}.`);
    }
    if (db.prepare('SELECT COUNT(*) AS n FROM historial_precios WHERE unidad_comercial IS NOT NULL').get().n !== 0) {
        throw new Error('La migración asignó unidades a precios históricos.');
    }
    if (historicalSnapshot !== captureHistoricalSnapshot(db)) throw new Error('Cambió una identidad histórica, precio o referencia protegida.');
    assertIntegrity(db, 'Validación posterior');
}

async function backupVerified(db, dbPath) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const target = `${dbPath}.${stamp}.pre-${MIGRATION_ID}.bak`;
    await db.backup(target);
    if (!fs.statSync(target).size) throw new Error('El respaldo está vacío.');
    const copy = new Database(target, { readonly: true, fileMustExist: true });
    try {
        assertIntegrity(copy, 'Respaldo');
        for (const table of ['productos', 'historial_precios']) {
            const before = db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
            const after = copy.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
            if (before !== after) throw new Error(`El respaldo no coincide en ${table}.`);
        }
    } finally {
        copy.close();
    }
    return target;
}

async function main() {
    const options = args(process.argv.slice(2));
    if (!fs.existsSync(options.dbPath)) throw new Error(`No existe la base: ${options.dbPath}`);
    if (!fs.existsSync(SQL_PATH)) throw new Error(`No existe el borrador SQL: ${SQL_PATH}`);

    if (!options.apply) {
        const db = new Database(options.dbPath, { readonly: true, fileMustExist: true });
        try {
            db.pragma('foreign_keys = ON');
            const state = preflight(db);
            console.log(state.alreadyApplied ? `${MIGRATION_ID}: aplicada.` : `${MIGRATION_ID}: prevalidación correcta; no se escribió nada.`);
        } finally {
            db.close();
        }
        return;
    }

    const db = new Database(options.dbPath, { fileMustExist: true });
    try {
        db.pragma('foreign_keys = ON');
        const state = preflight(db);
        if (state.alreadyApplied) {
            console.log(`${MIGRATION_ID}: ya aplicada; sin cambios.`);
            return;
        }
        const snapshot = captureHistoricalSnapshot(db);
        const backup = await backupVerified(db, options.dbPath);
        console.log(`Respaldo verificado: ${backup}`);
        db.exec('BEGIN IMMEDIATE');
        try {
            db.exec('CREATE TABLE IF NOT EXISTS migraciones_sqlite_aplicadas (version TEXT PRIMARY KEY, aplicada_en TEXT NOT NULL DEFAULT (datetime(\'now\')))');
            preflight(db);
            db.exec(fs.readFileSync(SQL_PATH, 'utf8'));
            checkPostconditions(db, snapshot);
            db.prepare('INSERT INTO migraciones_sqlite_aplicadas(version) VALUES (?)').run(MIGRATION_ID);
            db.exec('COMMIT');
        } catch (error) {
            db.exec('ROLLBACK');
            throw error;
        }
        console.log(`${MIGRATION_ID}: aplicada y validada.`);
    } finally {
        db.close();
    }
}

main().catch((error) => {
    console.error(`Migración detenida: ${error.message}`);
    process.exitCode = 1;
});
