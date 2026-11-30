// Inicializador explícito para una base nueva o un esquema sin datos.
// Nunca se importa desde el inicio del servidor. Requiere --apply y --db.
const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const ROOT = path.resolve(__dirname, '..');
const SCHEMA = path.join(ROOT, 'schema.sql');
const LEGACY_SEED = path.join(ROOT, 'catalogos.sql');
const MASTER_SEED = path.join(ROOT, 'propuestas', 'catalogo_maestro_base_nueva.sql');
const SUPPLIES_SEED = path.join(ROOT, 'catalogos_insumos_maestro.sql');
const VERSION = 'catalogo_maestro_completo_002';

function parse(argv) {
    const result = { apply: false, dbPath: null };
    for (let i = 0; i < argv.length; i += 1) {
        if (argv[i] === '--apply') result.apply = true;
        else if (argv[i] === '--db' && argv[i + 1]) result.dbPath = path.resolve(argv[++i]);
        else throw new Error(`Argumento no reconocido: ${argv[i]}`);
    }
    if (!result.dbPath) throw new Error('Indica --db <ruta-a-sqlite>.');
    return result;
}

function assertPristine(db) {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
    for (const { name } of tables) {
        if (name === 'migraciones_sqlite_aplicadas') continue;
        const count = db.prepare(`SELECT COUNT(*) AS n FROM "${name.replace(/"/g, '""')}"`).get().n;
        if (Number(count) !== 0) throw new Error(`La tabla ${name} ya tiene datos; este inicializador solo admite una base sin datos.`);
    }
}

function assertCatalog(db) {
    const identities = db.prepare('SELECT id_dashboard, id_producto, codigo_estable FROM identidades_productos WHERE id_dashboard IS NOT NULL ORDER BY id_dashboard').all();
    if (identities.length !== 15 || identities.some((row, index) => Number(row.id_dashboard) !== index + 1)) {
        throw new Error('La semilla no produjo exactamente los IDs de Dashboard 1–15.');
    }
    if (identities.some((row) =>
        (Number(row.id_dashboard) <= 10 && Number(row.id_producto) !== Number(row.id_dashboard))
        || (Number(row.id_dashboard) >= 11 && Number(row.id_producto) <= 14)
    )) throw new Error('La semilla reutilizó un ID interno histórico para un nuevo producto maestro.');
    if (db.prepare('SELECT COUNT(*) AS n FROM identidades_productos WHERE codigo_estable LIKE \'legacy-%\'').get().n !== 4) {
        throw new Error('No se preservaron las cuatro identidades históricas.');
    }
    if (db.prepare('SELECT COUNT(*) AS n FROM unidades_comerciales_producto').get().n !== 16) {
        throw new Error('La semilla no produjo las 16 relaciones producto/unidad esperadas.');
    }
    const expectedSupplies = [
        ['categorias_insumos', 7],
        ['insumos', 19],
        ['alias_insumos', 10],
        ['fuentes_precio', 1],
        ['precios_insumos', 19],
        ['requerimientos_cultivo', 44]
    ];
    for (const [table, expected] of expectedSupplies) {
        const actual = Number(db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get().n);
        if (actual !== expected) {
            throw new Error(`Se esperaban ${expected} filas en ${table}; se encontraron ${actual}.`);
        }
    }
    const invalidRecipes = Number(db.prepare(
        'SELECT COUNT(*) AS n FROM requerimientos_cultivo r ' +
        'JOIN identidades_productos p ON p.id_producto=r.id_producto ' +
        'WHERE p.id_dashboard IS NULL OR p.id_dashboard > 10'
    ).get().n);
    if (invalidRecipes !== 0) throw new Error('La semilla vinculó dosis a productos ajenos al catálogo maestro.');
    if (db.pragma('foreign_key_check').length) throw new Error('La inicialización dejó claves foráneas inválidas.');
    const integrity = db.pragma('integrity_check');
    if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') throw new Error('PRAGMA integrity_check falló.');
}

async function backup(db, dbPath) {
    const target = `${dbPath}.${new Date().toISOString().replace(/[:.]/g, '-')}.pre-${VERSION}.bak`;
    await db.backup(target);
    const copy = new Database(target, { readonly: true, fileMustExist: true });
    try {
        const result = copy.pragma('integrity_check');
        if (result.length !== 1 || result[0].integrity_check !== 'ok') throw new Error('El respaldo no pasó integrity_check.');
    } finally {
        copy.close();
    }
    return target;
}

async function main() {
    const options = parse(process.argv.slice(2));
    for (const file of [SCHEMA, LEGACY_SEED, MASTER_SEED, SUPPLIES_SEED]) {
        if (!fs.existsSync(file)) throw new Error(`Falta el archivo requerido: ${file}`);
    }
    if (!options.apply) {
        console.log(`Modo inspección. Para inicializar ${options.dbPath}, se requiere --apply; no se escribió nada.`);
        return;
    }

    const existed = fs.existsSync(options.dbPath);
    fs.mkdirSync(path.dirname(options.dbPath), { recursive: true });
    const db = new Database(options.dbPath);
    try {
        db.pragma('foreign_keys = ON');
        assertPristine(db);
        if (existed && fs.statSync(options.dbPath).size > 0) {
            const backupPath = await backup(db, options.dbPath);
            console.log(`Respaldo verificado: ${backupPath}`);
        }
        db.exec('BEGIN IMMEDIATE');
        try {
            db.exec(fs.readFileSync(SCHEMA, 'utf8'));
            db.exec(fs.readFileSync(LEGACY_SEED, 'utf8'));
            db.exec(fs.readFileSync(MASTER_SEED, 'utf8'));
            db.exec(fs.readFileSync(SUPPLIES_SEED, 'utf8'));
            db.exec('CREATE TABLE IF NOT EXISTS migraciones_sqlite_aplicadas (version TEXT PRIMARY KEY, aplicada_en TEXT NOT NULL DEFAULT (datetime(\'now\')))');
            db.prepare('INSERT INTO migraciones_sqlite_aplicadas(version) VALUES (?)').run(VERSION);
            assertCatalog(db);
            db.exec('COMMIT');
        } catch (error) {
            db.exec('ROLLBACK');
            throw error;
        }
        console.log(`${VERSION}: catálogo inicializado y validado.`);
    } finally {
        db.close();
    }
}

main().catch((error) => {
    console.error(`Inicialización detenida: ${error.message}`);
    process.exitCode = 1;
});
