// Barrera de seguridad: el contenido de backend/migraciones fue escrito para
// MySQL y no se debe intentar ejecutar sobre SQLite. El runner de catálogo
// SQLite vive en backend/scripts y exige una ruta explícita.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const directorioMigraciones = join(__dirname, '..', '..', 'migraciones');

export async function correrMigraciones(directorio = directorioMigraciones): Promise<string[]> {
    const archivos = readdirSync(directorio)
        .filter((archivo) => archivo.endsWith('.sql'))
        .sort();

    if (archivos.length > 0) {
        throw new Error(
            `No se ejecutó ninguna migración. backend/migraciones contiene SQL legado ` +
            `incompatible con SQLite (${archivos.join(', ')}). Usa el runner SQLite ` +
            `dedicado con ruta explícita después de autorización.`
        );
    }

    return [];
}

if (process.argv[1] && process.argv[1].endsWith('correr.ts')) {
    correrMigraciones()
        .then(() => {
            process.stdout.write('No hay migraciones SQLite aprobadas en el directorio legado.\n');
            process.exit(0);
        })
        .catch((error) => {
            process.stderr.write(`${error.message}\n`);
            process.exit(1);
        });
}
