const fs = require("fs");
const Database = require("better-sqlite3");

const db = new Database("./data/agronomodigital.db");

try {
    const esquema = fs.readFileSync("./schema.sql", "utf8");
    db.exec(esquema);

    console.log("ESQUEMA CREADO CORRECTAMENTE");

    const tablas = db.prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
    ).all();

    console.table(tablas);
} finally {
    db.close();
}
