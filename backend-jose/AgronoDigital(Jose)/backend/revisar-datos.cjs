const Database = require("better-sqlite3");
const db = new Database("./data/agronomodigital.db");

try {
    const tablas = [
        "productos",
        "categorias_insumos",
        "insumos",
        "alias_insumos",
        "fuentes_precio",
        "precios_insumos",
        "requerimientos_cultivo"
    ];

    for (const tabla of tablas) {
        const sql = "SELECT COUNT(*) AS total FROM " + tabla;
        const resultado = db.prepare(sql).get();
        console.log(tabla + ": " + resultado.total + " registros");
    }

    console.log("PRODUCTOS EXISTENTES:");
    console.table(db.prepare("SELECT * FROM productos").all());

} finally {
    db.close();
}
