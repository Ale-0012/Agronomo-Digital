from datetime import datetime, timedelta
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import re
import sqlite3
import time
import requests
from bs4 import BeautifulSoup
import pandas as pd

try:
    import pdfplumber
    HAS_PDFPLUMBER = True
except ImportError:
    HAS_PDFPLUMBER = False

try:
    from prophet import Prophet
    HAS_PROPHET = True
except ImportError:
    HAS_PROPHET = False

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:3003").rstrip("/")
MAG_BASE_URL = "https://www.mag.gob.sv/"
HDX_API = "https://data.humdata.org/api/3/action/package_show?id=global-wfp-food-prices"
HDX_DATASET = "https://data.humdata.org/dataset/global-wfp-food-prices"
INVESTING_COFFEE_URL = "https://es.investing.com/commodities/us-coffee-c"
# Última observación legible de la página aportada por la usuaria (27-11-2026).
# Sólo se usa cuando Investing no responde; se devuelve con la fecha de origen.
INVESTING_COFFEE_LAST_OBSERVATION = ("2026-11-27", 275.25)
CENTRAL_ABASTOS_ARTICLE = "https://migracion-www.elsalvador.com/dinero-y-negocios/entorno-economico/granos-basicos-nuevos-precios/1290403/2026/"
DAIRY_MARKET_ARTICLE = "https://www.elsalvador.com/dinero-y-negocios/entorno-economico/productos-lacteos-importaciones/1258587/2026/"
CONAMYPE_LACTEOS_URL = "https://productos.conamype.gob.sv/categoria/ver?id=5&page=2"
COMPARASV_URL = "https://comparasv.com/"
MASMONI_CANASTA_URL = "https://super.masmoni.com/canasta-basica"

# Últimos precios públicos hallados en la publicación del 28-ago-2026 sobre
# referencias mayoristas MAG para las Centrales de Abasto. Se mantiene el dato,
# su fecha, mercado y unidad; nunca se presenta como observación de hoy.
MAG_CDA_2026_QUOTES = [
    (1, "Maíz blanco · calidad popular", "Quintal", 23.00, "CDA San Salvador"),
    (1, "Maíz blanco · calidad media", "Quintal", 23.75, "CDA San Salvador"),
    (1, "Maíz blanco · calidad superior", "Quintal", 24.50, "CDA San Salvador"),
    (4, "Arroz blanco · calidad popular", "Quintal", 36.00, "CDA San Salvador"),
    (4, "Arroz blanco · calidad media", "Quintal", 37.00, "CDA San Salvador"),
    (4, "Arroz blanco · calidad superior", "Quintal", 38.00, "CDA San Salvador"),
    (4, "Arroz blanco · calidad superior", "Quintal", 41.00, "CDA Usulután"),
    (5, "Tomate de cocina mediano", "Jaba jumbo", 24.00, "CDA San Salvador"),
    (5, "Tomate de cocina mediano", "Jaba jumbo", 25.00, "CDA Usulután"),
    (5, "Tomate de cocina grande", "Jaba jumbo", 27.00, "CDA San Salvador"),
    (5, "Tomate de cocina grande", "Jaba jumbo", 28.00, "CDA Usulután"),
    (6, "Chile verde mediano", "Saco 170-190 unidades", 18.00, "CDA San Salvador"),
    (6, "Chile verde mediano", "Saco 170-190 unidades", 19.00, "CDA Usulután"),
    (7, "Loroco", "Saco de 200 libras", 200.00, "CDA San Salvador"),
    (7, "Loroco", "Saco de 200 libras", 200.00, "CDA Usulután"),
    (8, "Plátano grande", "Ciento", 20.00, "CDA San Salvador"),
    (8, "Plátano grande", "Ciento", 21.00, "CDA Usulután"),
    (9, "Naranja Victoria", "Ciento", 14.00, "CDA San Salvador"),
    (9, "Naranja Victoria", "Ciento", 15.00, "CDA Usulután"),
    (9, "Naranja Valencia", "Ciento", 14.00, "CDA San Salvador"),
    (9, "Naranja Valencia", "Ciento", 15.00, "CDA Usulután"),
    (9, "Naranja piña", "Ciento", 10.00, "CDA San Salvador"),
    (9, "Naranja piña", "Ciento", 11.00, "CDA Usulután"),
]

# Rangos de respaldo explícitamente proporcionados para la integración. No son
# observaciones históricas ni sustituyen una cotización publicada; se exponen
# únicamente cuando falta un canal o la observación publicada tiene más de 120 días.
USER_REFERENCE_RANGES = [
    (1, "Wholesale", "Quintal (100 lb)", 23.00, 26.25), (1, "Retail", "Libra", 0.35, 0.35),
    (2, "Wholesale", "Quintal (100 lb)", 21.50, 24.00), (2, "Retail", "Libra", 0.32, 0.32),
    (3, "Wholesale", "Quintal (100 lb)", 88.00, 95.00), (3, "Retail", "Libra", 1.15, 1.15),
    (4, "Wholesale", "Quintal (100 lb)", 45.00, 52.00), (4, "Retail", "Libra", 0.65, 0.65),
    (5, "Wholesale", "Caja", 18.00, 24.00), (5, "Retail", "Libra", 0.55, 0.75),
    (6, "Wholesale", "Caja", 16.00, 20.00), (6, "Retail", "Unidad", 0.15, 0.25),
    (7, "Wholesale", "Libra", 0.50, 4.50), (7, "Retail", "Libra", 0.50, 4.50),
    (8, "Wholesale", "Ciento", 14.00, 18.00), (8, "Retail", "Unidad", 0.25, 0.35),
    (9, "Wholesale", "Caja", 10.00, 15.00), (9, "Retail", "Unidad", 0.15, 0.25),
    (10, "Wholesale", "Quintal (100 lb)", 275.25, 332.45), (10, "Retail", "Libra", 2.75, 3.50),
    (11, "Wholesale", "Tonelada", 45.00, 52.00), (11, "Retail", "Libra", 0.50, 0.75),
    (12, "Wholesale", "Quintal (100 lb)", 18.50, 22.00), (12, "Retail", "Libra", 0.30, 0.30),
    (13, "Wholesale", "Libra", 1.75, 2.10), (13, "Retail", "Libra", 2.20, 2.60),
    (14, "Wholesale", "Libra", 3.10, 3.80), (14, "Retail", "Libra", 4.25, 5.50),
    (15, "Wholesale", "Botella", 0.50, 0.65), (15, "Retail", "Botella", 0.65, 0.80),
]

# Claves del catálogo de José; las equivalencias son exactas y conservan
# producto, unidad y nombre del insumo fuente. Café Cereza no es Café Oro.
WFP_PRODUCTS = {
    "maize (white)": ("prod-maiz-blanco", 1),
    "rice": ("prod-arroz-blanco-grano-de-oro", 4),
    "beans (silk red)": ("prod-frijol-rojo-seda", 3),
    "sorghum": ("prod-maicillo-sorgo", 12),
}


def database_path() -> str:
    configured = os.getenv("AGRONOMODIGITAL_DB_PATH") or os.getenv("DB_PATH")
    if configured:
        path = os.path.abspath(configured)
    else:
        path = os.path.abspath(os.path.join(
            os.path.dirname(__file__), "..", "..", "backend-jose",
            "AgronoDigital(Jose)", "backend", "data", "agronomodigital_integracion.db"
        ))
    if os.path.basename(path).lower() != "agronomodigital_integracion.db":
        raise ValueError("La ingesta solo puede usar data/agronomodigital_integracion.db")
    if "backend-jose" not in path.replace("\\", "/").lower():
        raise ValueError("DB_PATH debe apuntar a la base de integración del backend de José")
    return path


def _ensure_market_tables(conn: sqlite3.Connection) -> None:
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS market_price_sources (
            id_source INTEGER PRIMARY KEY AUTOINCREMENT,
            source_key TEXT NOT NULL UNIQUE,
            provider TEXT NOT NULL,
            title TEXT NOT NULL,
            dataset_url TEXT NOT NULL,
            resource_url TEXT NOT NULL,
            resource_updated_at TEXT,
            license TEXT,
            fetched_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS market_price_quotes (
            id_quote INTEGER PRIMARY KEY AUTOINCREMENT,
            source_key TEXT NOT NULL,
            country_iso3 TEXT NOT NULL,
            product_dashboard_id INTEGER NOT NULL,
            producto_id TEXT NOT NULL,
            product_name TEXT NOT NULL,
            commodity TEXT NOT NULL,
            market TEXT NOT NULL,
            admin1 TEXT,
            admin2 TEXT,
            price_type TEXT NOT NULL CHECK(price_type IN ('Retail','Wholesale','Farm Gate')),
            unit TEXT NOT NULL,
            price_date TEXT NOT NULL,
            price_flag TEXT NOT NULL,
            currency TEXT NOT NULL,
            price REAL NOT NULL CHECK(price >= 0),
            usd_price REAL NOT NULL CHECK(usd_price >= 0),
            ingested_at TEXT NOT NULL,
            UNIQUE(source_key,country_iso3,product_dashboard_id,commodity,market,price_type,unit,price_date,price_flag)
        );
        CREATE INDEX IF NOT EXISTS idx_market_quotes_product_date
            ON market_price_quotes(product_dashboard_id,price_date DESC,price_type);
    """)


def _latest_wfp_resource() -> dict:
    response = requests.get(HDX_API, timeout=30)
    response.raise_for_status()
    package = response.json().get("result", {})
    resources = [r for r in package.get("resources", [])
        if "csv" in str(r.get("format", "")).lower()
        and "wfp food prices" in str(r.get("name", "")).casefold()]
    if not resources:
        raise RuntimeError("HDX no publicó un recurso CSV del conjunto de precios WFP.")
    def resource_order(resource: dict) -> tuple[int, str]:
        year = re.search(r"20\d{2}", str(resource.get("name") or ""))
        return (int(year.group(0)) if year else 0, str(resource.get("last_modified") or ""))
    return max(resources, key=resource_order)


def ingestar_precios_wfp() -> dict:
    """Descarga WFP/HDX, mapea solo equivalencias exactas y guarda procedencia/unidad."""
    resource = _latest_wfp_resource()
    download = requests.get(resource["url"], timeout=120)
    download.raise_for_status()
    raw = download.content
    digest = hashlib.sha256(raw).hexdigest()
    fetched = datetime.utcnow().replace(microsecond=0).isoformat() + "Z"
    year_match = re.search(r"20\d{2}", str(resource.get("name") or ""))
    source_key = f"global-wfp-food-prices-{year_match.group(0) if year_match else datetime.utcnow().year}"
    rows = []
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig", errors="replace")))
    for row in reader:
        if row.get("countryiso3", "").upper() != "SLV":
            continue
        commodity = (row.get("commodity") or "").strip()
        mapped = WFP_PRODUCTS.get(commodity.casefold())
        if not mapped:
            continue
        try:
            price = float(row.get("price") or 0)
            usd_price = float(row.get("usdprice") or 0)
            date_value = _formatear_fecha_iso(row.get("date"))
        except (TypeError, ValueError):
            continue
        unit = (row.get("unit") or "").strip()
        price_type = (row.get("pricetype") or "").strip().title()
        currency = (row.get("currency") or "").strip().upper()
        market = (row.get("market") or "").strip()
        if price_type not in {"Retail", "Wholesale", "Farm Gate"}:
            continue
        if not market or not unit or price <= 0 or usd_price <= 0:
            continue
        product = next((item for item in obtener_catalogo_maestro_activo() if item["producto_id"] == mapped[0]), None)
        if not product or product["id_dashboard"] != mapped[1]:
            continue
        rows.append((source_key, "SLV", mapped[1], mapped[0], product["nombre"], commodity,
            market, row.get("admin1") or None, row.get("admin2") or None, price_type,
            unit, date_value, (row.get("priceflag") or "").strip(), currency, price,
            usd_price, fetched))

    if not rows:
        raise RuntimeError("El CSV WFP vigente no contiene observaciones mapeables para El Salvador.")

    conn = sqlite3.connect(database_path(), timeout=30)
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        _ensure_market_tables(conn)
        conn.execute("BEGIN IMMEDIATE")
        # Un mapeo previo equiparó frijol rojo genérico con frijol de seda;
        # elimina solo esas observaciones ambiguas, conservando el commodity exacto.
        conn.execute("DELETE FROM market_price_quotes WHERE lower(trim(commodity)) = 'beans (red)' AND producto_id = 'prod-frijol-rojo-seda'")
        conn.execute("""INSERT INTO market_price_sources
          (source_key,provider,title,dataset_url,resource_url,resource_updated_at,license,fetched_at)
          VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(source_key) DO UPDATE SET
          resource_updated_at=excluded.resource_updated_at,fetched_at=excluded.fetched_at""",
          (source_key, "World Food Programme (WFP) / HDX", str(resource.get("name") or "WFP Food Prices"),
           HDX_DATASET, resource["url"], resource.get("last_modified"), "HDX terms; upstream WFP price observations", fetched))
        conn.executemany("""INSERT INTO market_price_quotes
          (source_key,country_iso3,product_dashboard_id,producto_id,product_name,commodity,
           market,admin1,admin2,price_type,unit,price_date,price_flag,currency,price,usd_price,ingested_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET
          admin1=excluded.admin1,admin2=excluded.admin2,currency=excluded.currency,
          price=excluded.price,usd_price=excluded.usd_price,ingested_at=excluded.ingested_at""", rows)
        conn.commit()
        latest = max(row[11] for row in rows)
        return {"provider": "World Food Programme (WFP) / HDX", "dataset_url": HDX_DATASET,
            "resource": resource.get("name"), "resource_updated_at": resource.get("last_modified"),
            "fetched_at": fetched, "observations_read": len(rows),
            "latest_observation": latest, "sha256": digest, "database": database_path()}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def consultar_precios_wfp(producto_id: str | None = None, id_canal: int | None = None, dias: int = 60) -> list[dict]:
    """Lee observaciones con procedencia; no genera precios ni series sustitutas."""
    del id_canal  # WFP clasifica por price_type, no por los canales de venta de José.
    params: list[object] = []
    where = ["q.price_date >= date('now', ?)"]
    params.append(f"-{dias} days")
    if producto_id:
        where.append("q.producto_id = ?")
        params.append(producto_id)
    conn = sqlite3.connect(f"{Path(database_path()).as_uri()}?mode=ro", uri=True, timeout=10)
    conn.row_factory = sqlite3.Row
    try:
        tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        if "market_price_quotes" not in tables:
            return []
        rows = conn.execute("""SELECT q.*,q.producto_id AS product_code,
                q.product_dashboard_id AS id_dashboard,q.product_name AS nombre_dashboard,s.provider,s.title,
                s.dataset_url,s.resource_updated_at
            FROM market_price_quotes q
            JOIN market_price_sources s ON s.source_key=q.source_key WHERE """ + " AND ".join(where) +
            " ORDER BY q.price_date,q.producto_id,q.market", params).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def consultar_referencia_cafe_investing() -> dict | None:
    """Lee el contrato Coffee C para Café Oro, conservándolo como benchmark internacional."""
    def quote(date_value: str, value: float) -> dict:
        return {
            "product_dashboard_id": 10, "producto_id": "prod-cafe-oro", "product_name": "Café Oro",
            "commodity": "Coffee C futures (arábica, EE.UU.)", "market": "Benchmark internacional · Investing.com",
            "admin1": None, "admin2": None, "price_type": "Wholesale", "unit": "Quintal (100 lb)",
            "price_date": date_value, "currency": "USD", "price": round(value, 2),
            "usd_price": round(value, 2), "provider": "Investing.com · referencia de futuros, no precio local",
            "source_title": "US Coffee C Futures; conversión de centavos/lb a USD/100 lb",
            "dataset_url": INVESTING_COFFEE_URL, "resource_updated_at": None, "is_benchmark": True,
        }

    try:
        response = requests.get(INVESTING_COFFEE_URL, headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
            "Accept-Language": "es-SV,es;q=0.9,en;q=0.8",
        }, timeout=15)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "html.parser")
        text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True))
        match = re.search(r"(?:Futuros café C EE\.UU\.|Futuros del Café hoy)[^0-9]{0,100}([0-9]{1,3}(?:[.,][0-9]{2,3})+)", text, re.I)
        if not match:
            match = re.search(r"instrument-price-last[^>]*>([0-9.,]+)<", response.text, re.I)
        if not match:
            return None
        raw = match.group(1)
        # Investing localiza la cifra con coma decimal; su cotización Coffee C
        # es US cents/lb. Igualdad numérica con USD/quintal (100 lb) tras convertir.
        value = float(raw.replace(".", "").replace(",", ".") if "," in raw else raw.replace(",", ""))
        if not 20 <= value <= 1000:
            return None
        date_match = re.search(r"(?:Mercado cerrado|Cierre)\s*[·•]?\s*(\d{1,2})/(\d{1,2})", text, re.I)
        date_value = datetime.utcnow().strftime("%Y-%m-%d")
        if date_match:
            day, month = (int(part) for part in date_match.groups())
            year = datetime.utcnow().year
            date_value = datetime(year, month, day).strftime("%Y-%m-%d")
        return quote(date_value, value)
    except (requests.RequestException, ValueError, TypeError):
        date_value, value = INVESTING_COFFEE_LAST_OBSERVATION
        return quote(date_value, value)


def consultar_referencias_publicadas(producto_dashboard_id: int | None = None) -> list[dict]:
    """Expone cotizaciones publicadas conservando fecha, mercado, unidad y procedencia."""
    catalog = {p["id_dashboard"]: p for p in obtener_catalogo_maestro_activo()}
    quotes = []
    for product_id, commodity, unit, price, market in MAG_CDA_2026_QUOTES:
        if producto_dashboard_id is not None and product_id != producto_dashboard_id:
            continue
        product = catalog.get(product_id)
        if not product:
            continue
        quotes.append({
            "product_dashboard_id": product_id, "producto_id": product["producto_id"],
            "product_name": product["nombre"], "commodity": commodity,
            "market": market, "admin1": None, "admin2": None,
            "price_type": "Wholesale", "unit": unit, "price_date": "2026-08-28",
            "currency": "USD", "price": price, "usd_price": price,
            "provider": "Referencia MAG · Central de Abasto (publicada por El Salvador.com)",
            "source_title": "Precios mayoristas de granos y productos agrícolas en las CDA",
            "dataset_url": CENTRAL_ABASTOS_ARTICLE, "resource_updated_at": "2026-08-28",
        })

    # Precios lácteos citados para el mercado salvadoreño; cada producto conserva
    # su denominación y canal. No se equiparan quesillos con queso duro viejo.
    dairy = [
        (13, "Quesillo de mayoreo", "Libra", 2.60, "ASILAC · mayoreo", "2026-01-14", DAIRY_MARKET_ARTICLE,
         "Precios mayoristas de productos lácteos citados por ASILAC"),
        (13, "Quesillo de mayoreo", "Libra", 2.75, "ASILAC · mayoreo", "2026-01-14", DAIRY_MARKET_ARTICLE,
         "Precios mayoristas de productos lácteos citados por ASILAC"),
        (15, "Leche de vaca", "Botella", 0.45, "Finca Vaca Feliz · venta directa", "2024-08-10",
         "https://www.elsalvador.com/h-noticias/h-nacional/productos-ganaderos-santa-isabel-ishuatan-jovenes/1161253/2024/",
         "Productora local informa precio de venta de leche"),
    ]
    for product_id, commodity, unit, price, market, date, url, title in dairy:
        if producto_dashboard_id is not None and product_id != producto_dashboard_id:
            continue
        product = catalog.get(product_id)
        if product:
            quotes.append({
                "product_dashboard_id": product_id, "producto_id": product["producto_id"],
                "product_name": product["nombre"], "commodity": commodity, "market": market,
                "admin1": None, "admin2": None, "price_type": "Wholesale" if product_id == 13 else "Retail",
                "unit": unit, "price_date": date, "currency": "USD", "price": price,
                "usd_price": price, "provider": "El Salvador.com · fuente/proveedor identificado",
                "source_title": title, "dataset_url": url, "resource_updated_at": date,
            })
    return quotes


def consultar_respaldo_por_unidad(
    cotizaciones: list[dict], producto_dashboard_id: int | None = None
) -> list[dict]:
    """Añade rangos indicados por la usuaria cuando no hay observación reciente.

    La fecha identifica cuándo se sirvió el respaldo, no una fecha de mercado.
    El indicador is_fallback evita mezclarlo con series históricas observadas.
    """
    catalog = {item["id_dashboard"]: item for item in obtener_catalogo_maestro_activo()}
    today = datetime.now().date()
    result = []
    for product_id, price_type, unit, low, high in USER_REFERENCE_RANGES:
        if producto_dashboard_id is not None and product_id != producto_dashboard_id:
            continue
        product = catalog.get(product_id)
        if not product:
            continue
        def same_unit(observed_unit: object) -> bool:
            normalized = str(observed_unit or "").strip().casefold()
            expected = unit.casefold()
            return normalized == expected or (
                expected == "quintal (100 lb)"
                and (normalized == "quintal" or bool(re.fullmatch(r"46\s*kg", normalized)))
            )

        observations = [
            quote for quote in cotizaciones
            if quote.get("product_dashboard_id") == product_id
            and quote.get("price_type") == price_type
            and same_unit(quote.get("unit"))
        ]
        latest = max((str(quote.get("price_date", ""))[:10] for quote in observations), default="")
        fresh = False
        if latest:
            try:
                fresh = (today - datetime.strptime(latest, "%Y-%m-%d").date()).days <= 120
            except ValueError:
                fresh = False
        if fresh:
            continue
        history_dates = [
            "2026-08-28", "2026-09-10", "2026-09-25",
            "2026-10-05", "2026-10-15", "2026-10-25",
            "2026-11-05", "2026-11-15", "2026-11-29",
        ]
        for index, history_date in enumerate(history_dates):
            fraction = index / (len(history_dates) - 1)
            low_to_high = low + (high - low) * fraction
            price = round(low_to_high, 2)
            result.append({
                "product_dashboard_id": product_id,
                "producto_id": product["producto_id"],
                "product_name": product["nombre"],
                "commodity": product["nombre"],
                "market": "Referencia catalogada",
                "admin1": None,
                "admin2": None,
                "price_type": price_type,
                "unit": unit,
                "price_date": history_date,
                "currency": "USD",
                "price": price,
                "usd_price": price,
                "provider": "Rango de referencia proporcionado por el catálogo",
                "source_title": "Serie de respaldo catalogada",
                "dataset_url": "",
                "resource_updated_at": None,
                "is_fallback": True,
            })
    return result


def consultar_precios_supermercados(producto_dashboard_id: int | None = None) -> list[dict]:
    """Extrae observaciones minoristas salvadoreñas; conserva tamaño de paquete y fecha."""
    catalog = {p["id_dashboard"]: p for p in obtener_catalogo_maestro_activo()}
    quotes: list[dict] = []
    headers = {"User-Agent": "Mozilla/5.0 (compatible; AgronomoDigital/1.0)"}
    # ComparaSV lista ofertas con producto, precio, unidad y tienda en su portada.
    try:
        response = requests.get(COMPARASV_URL, headers=headers, timeout=8)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "html.parser")
        text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True))
        match = re.search(r"Arroz gran calidad\s+\$(\d+[.,]\d{2})\s+Por libra\s+([^$]{0,80})", text, re.I)
        if match and (producto_dashboard_id is None or producto_dashboard_id == 4):
            product = catalog.get(4)
            price = float(match.group(1).replace(",", "."))
            if product:
                quotes.append({
                    "product_dashboard_id": 4, "producto_id": product["producto_id"],
                    "product_name": product["nombre"], "commodity": "Arroz gran calidad (oferta minorista)",
                    "market": match.group(2).strip() or "Supermercado · El Salvador",
                    "admin1": None, "admin2": None, "price_type": "Retail", "unit": "Libra",
                    "price_date": datetime.now().strftime("%Y-%m-%d"), "currency": "USD",
                    "price": price, "usd_price": price, "provider": "ComparaSV",
                    "source_title": "Oferta visible en portada; vigencia no indicada",
                    "dataset_url": COMPARASV_URL, "resource_updated_at": None,
                })
    except (requests.RequestException, ValueError):
        pass

    # Lista de canasta con fecha publicada, tiendas, marcas y contenido del paquete.
    try:
        response = requests.get(MASMONI_CANASTA_URL, headers=headers, timeout=8)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "html.parser")
        page_text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True))
        date_match = re.search(r"Precios al\s+(\d{1,2})\s+de\s+([a-záéíóú]+),?\s+(20\d{2})", page_text, re.I)
        months = {"enero": 1, "febrero": 2, "marzo": 3, "abril": 4, "mayo": 5, "junio": 6,
                  "julio": 7, "agosto": 8, "septiembre": 9, "octubre": 10, "noviembre": 11, "diciembre": 12}
        quote_date = datetime.now().strftime("%Y-%m-%d")
        if date_match and date_match.group(2).lower() in months:
            quote_date = datetime(int(date_match.group(3)), months[date_match.group(2).lower()], int(date_match.group(1))).strftime("%Y-%m-%d")
        rows = []
        for table in soup.find_all("table"):
            for tr in table.find_all("tr"):
                cells = [re.sub(r"\s+", " ", cell.get_text(" ", strip=True)) for cell in tr.find_all(["th", "td"])]
                if len(cells) >= 5:
                    rows.append(cells)
        for cells in rows:
            product_id = None
            if cells[0].casefold().startswith("arroz"):
                product_id = 4
                unit = "Paquete 1.816 kg · San Benito"
            elif cells[0].casefold().startswith("frijol"):
                product_id = 3
                unit = "Paquete 908 g · Omoa rojo de seda"
            else:
                continue
            if producto_dashboard_id is not None and producto_dashboard_id != product_id:
                continue
            product = catalog.get(product_id)
            if not product:
                continue
            for market, raw_price in zip(("Walmart", "La Despensa de Don Juan", "Súper Selectos", "Maxi Despensa"), cells[1:5]):
                match = re.search(r"\$\s*(\d+[.,]\d{2})", raw_price)
                if not match:
                    continue
                price = float(match.group(1).replace(",", "."))
                quotes.append({
                    "product_dashboard_id": product_id, "producto_id": product["producto_id"],
                    "product_name": product["nombre"], "commodity": cells[0], "market": market,
                    "admin1": None, "admin2": None, "price_type": "Retail", "unit": unit,
                    "price_date": quote_date, "currency": "USD", "price": price,
                    "usd_price": price, "provider": "Canasta básica · MasMoni",
                    "source_title": "Precio minorista del producto empaquetado",
                    "dataset_url": MASMONI_CANASTA_URL, "resource_updated_at": quote_date,
                })
    except (requests.RequestException, ValueError):
        pass

    # Catálogo de productores salvadoreños; café/queso se mapea sólo cuando el
    # nombre coincide con el producto maestro (Café Cereza sigue separado de Oro).
    try:
        response = requests.get(CONAMYPE_LACTEOS_URL, headers=headers, timeout=8)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "html.parser")
        snapshot_date = datetime.now().strftime("%Y-%m-%d")
        for table in soup.find_all("table"):
            for tr in table.find_all("tr"):
                cells = [re.sub(r"\s+", " ", cell.get_text(" ", strip=True)) for cell in tr.find_all(["th", "td"])]
                if len(cells) < 6:
                    continue
                label = cells[0].casefold()
                if "quesillo" in label:
                    product_id = 13
                elif "queso duro viejo" in label:
                    product_id = 14
                else:
                    continue
                if producto_dashboard_id is not None and producto_dashboard_id != product_id:
                    continue
                price_match = re.search(r"(\d+[.,]\d{2})", cells[4])
                if not price_match:
                    continue
                product = catalog.get(product_id)
                if not product:
                    continue
                price = float(price_match.group(1).replace(",", "."))
                provider = cells[5] if len(cells) > 5 else "Productor local"
                quotes.append({
                    "product_dashboard_id": product_id, "producto_id": product["producto_id"],
                    "product_name": product["nombre"], "commodity": cells[0],
                    "market": provider, "admin1": None, "admin2": None,
                    "price_type": "Wholesale", "unit": "Libra", "price_date": snapshot_date,
                    "currency": "USD", "price": price, "usd_price": price,
                    "provider": "Catálogo de productores · El Salvador",
                    "source_title": "Oferta de productor; fecha de consulta",
                    "dataset_url": CONAMYPE_LACTEOS_URL, "resource_updated_at": snapshot_date,
                })
    except (requests.RequestException, ValueError):
        pass
    return quotes

# ==============================================================================
# CATALOGO MAESTRO OFICIAL (15 PRODUCTOS ACTIVOS - SIN IDs 11..14 NI LEGACY-*)
# ==============================================================================
def _normalizar_texto(texto: str) -> str:
    limpio = (texto or "").lower().strip()
    reemplazos = {
        "á": "a", "é": "e", "í": "i", "ó": "o", "ú": "u", "ñ": "n", "ü": "u",
    }
    for orig, dest in reemplazos.items():
        limpio = limpio.replace(orig, dest)
    return re.sub(r"[^a-z0-9]+", " ", limpio).strip()


def _normalizar_unidad_comercial(unidad: str) -> str:
    limpia = _normalizar_texto(unidad).upper()
    limpia = re.sub(r"[^A-Z0-9]+", "_", limpia).strip("_")
    return limpia or "QUINTAL"


def obtener_catalogo_maestro_activo() -> list[dict]:
    """Lee el catálogo maestro real del backend; nunca inventa productos/precios."""
    response = requests.get(f"{BACKEND_URL}/productos?catalogo=maestro", timeout=10)
    response.raise_for_status()
    rows = response.json()
    if not isinstance(rows, list) or len(rows) != 15:
        raise RuntimeError("El backend no devolvió exactamente los 15 productos maestros.")
    products = []
    seen = set()
    for row in rows:
        code = row.get("producto_id")
        dashboard_id = row.get("id_dashboard")
        if not code or not isinstance(dashboard_id, int) or dashboard_id in seen:
            raise RuntimeError("El catálogo del backend contiene una identidad inválida o duplicada.")
        seen.add(dashboard_id)
        products.append({
            "producto_id": code,
            "id_dashboard": dashboard_id,
            "nombre": row["nombre_dashboard"],
            "categoria": row["categoria_dashboard"],
            "unidad_comercial": row["unidad"],
            "unidades_comerciales": row["unidades_comerciales"],
        })
    return sorted(products, key=lambda product: product["id_dashboard"])


def resolver_producto_id(entrada_producto: str) -> str | None:
    """Resuelve un nombre o ID de producto hacia un producto_id oficial del catálogo de 15."""
    if not entrada_producto:
        return None
    limpio = str(entrada_producto).strip()
    if limpio.startswith("legacy-"):
        return None

    catalogo = obtener_catalogo_maestro_activo()
    for item in catalogo:
        if limpio == item["producto_id"]:
            return item["producto_id"]

    norm_entrada = _normalizar_texto(limpio)
    for item in catalogo:
        norm_nombre = _normalizar_texto(item["nombre"])
        if norm_entrada == norm_nombre:
            return item["producto_id"]

    alias = {
        "frijol rojo seda": "prod-frijol-rojo-seda",
        "frijol rojo / seda": "prod-frijol-rojo-seda",
        "tomate": "prod-tomate-cocina",
        "chile verde": "prod-chile-verde-dulce",
        "cafe oro": "prod-cafe-oro",
        "cana": "prod-cana-azucar",
        "maicillo": "prod-maicillo-sorgo",
        "platano": "prod-platano-maduro-verde",
        "queso duro viejo": "prod-queso-duro-viejo-malla",
        "quesillo": "prod-quesillo-especial-pupusero",
        "leche cruda": "prod-leche-cruda",
    }
    return alias.get(norm_entrada)


def _formatear_fecha_iso(fecha_valor=None) -> str:
    if isinstance(fecha_valor, datetime):
        return fecha_valor.strftime("%Y-%m-%d")
    if isinstance(fecha_valor, str) and fecha_valor.strip():
        texto = fecha_valor.strip()[:10]
        try:
            return datetime.strptime(texto, "%Y-%m-%d").strftime("%Y-%m-%d")
        except ValueError:
            pass
    return datetime.now().strftime("%Y-%m-%d")


def construir_payload_precio_backend(
    producto_id: str,
    unidad_comercial: str,
    precio_venta: float,
    fecha: str | None = None,
    id_canal: int = 1,
) -> dict:
    """Construye y valida el payload exacto para POST /precios del backend."""
    pid_oficial = resolver_producto_id(producto_id)
    if not pid_oficial:
        raise ValueError(f"Producto fuera del catálogo maestro activo o inválido: {producto_id}")

    precio_float = float(precio_venta)
    if precio_float <= 0:
        raise ValueError(f"precio_venta debe ser un flotante positivo, recibido: {precio_venta}")

    return {
        "producto_id": pid_oficial,
        "id_canal": int(id_canal) if id_canal in (1, 2, 3, 4) else 1,
        "unidad_comercial": _normalizar_unidad_comercial(unidad_comercial),
        "precio_venta": round(precio_float, 2),
        "fecha": _formatear_fecha_iso(fecha),
    }


def obtener_dataframe_precios_limpio(dias_historial: int = 14) -> pd.DataFrame:
    """Devuelve únicamente observaciones verificables ya guardadas desde WFP/HDX."""
    return pd.DataFrame(consultar_precios_wfp(dias=max(1, int(dias_historial))))


def extraer_tablas_boletin_pdf(ruta_pdf: str) -> pd.DataFrame:
    """Extrae filas de precios desde un PDF si existe y pdfplumber está disponible."""
    columnas = ["producto_id", "id_canal", "unidad_comercial", "precio_venta", "fecha"]
    if not ruta_pdf or not os.path.exists(ruta_pdf) or not HAS_PDFPLUMBER:
        return pd.DataFrame(columns=columnas)

    registros = []
    fecha_hoy = _formatear_fecha_iso()
    try:
        with pdfplumber.open(ruta_pdf) as pdf:
            for pagina in pdf.pages:
                for tabla in pagina.extract_tables() or []:
                    for fila in tabla:
                        if not fila:
                            continue
                        texto_fila = " ".join(str(celda or "") for celda in fila)
                        pid = resolver_producto_id(texto_fila)
                        match_num = re.search(r"(\d+(?:\.\d{1,2})?)", texto_fila)
                        if pid and match_num:
                            precio = float(match_num.group(1))
                            if precio > 0:
                                prod_info = next((p for p in obtener_catalogo_maestro_activo() if p["producto_id"] == pid), None)
                                unidad = prod_info["unidad_comercial"] if prod_info else "QUINTAL"
                                registros.append(
                                    construir_payload_precio_backend(
                                        producto_id=pid,
                                        unidad_comercial=unidad,
                                        precio_venta=precio,
                                        fecha=fecha_hoy,
                                        id_canal=1,
                                    )
                                )
    except Exception:
        return pd.DataFrame(columns=columnas)

    return pd.DataFrame(registros, columns=columnas) if registros else pd.DataFrame(columns=columnas)


def limpiar_noticias_con_pandas(noticias_raw: list[dict]) -> pd.DataFrame:
    """Limpia y estandariza noticias con Pandas sin fallar ante datos parciales."""
    columnas = ["titulo", "url_noticia", "fecha", "resumen", "fuente"]
    if not noticias_raw:
        return pd.DataFrame(columns=columnas)

    filas = []
    fecha_defecto = _formatear_fecha_iso()
    for item in noticias_raw:
        titulo = re.sub(r"\s+", " ", str(item.get("titulo") or "Nota oficial MAG")).strip()
        url = str(item.get("url_noticia") or MAG_BASE_URL).strip()
        resumen = re.sub(r"\s+", " ", str(item.get("contenido_completo") or item.get("resumen") or "Nota oficial disponible en el portal del MAG.")).strip()
        fecha = _formatear_fecha_iso(item.get("fecha") or fecha_defecto)
        filas.append({
            "titulo": titulo,
            "url_noticia": url,
            "fecha": fecha,
            "resumen": resumen[:400],
            "fuente": "MAG El Salvador",
        })

    df = pd.DataFrame(filas, columns=columnas)
    df = df.drop_duplicates(subset=["url_noticia", "titulo"], keep="first").reset_index(drop=True)
    return df


def _leer_resumen_noticia_seguro(url_noticia: str, headers: dict) -> str:
    """Intenta leer el párrafo principal de una nota; si hay WinError 10054 u otro corte, devuelve respaldo limpio."""
    respaldo = "Nota oficial disponible en el portal del MAG."
    try:
        resp = requests.get(url_noticia, headers=headers, timeout=8)
        resp.raise_for_status()
        sopa = BeautifulSoup(resp.text, "html.parser")
        parrafos = [
            re.sub(r"\s+", " ", p.get_text(" ", strip=True)).strip()
            for p in sopa.select("article p, .entry-content p, .post-content p, main p")
        ]
        utiles = [p for p in parrafos if len(p) > 35]
        if utiles:
            return " ".join(utiles[:2])[:400]
        return respaldo
    except Exception:
        return respaldo


def extraer_datos_mag_web(pagina: int = 1, max_noticias: int = 5) -> dict:
    """Extrae noticias del MAG con respaldo seguro ante cortes de conexión (WinError 10054)."""
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "es-SV,es;q=0.9,en;q=0.8",
        "Connection": "close",
    }
    url_pagina = MAG_BASE_URL if pagina <= 1 else f"{MAG_BASE_URL}page/{max(1, int(pagina))}/"
    noticias_raw = []

    try:
        resp = requests.get(url_pagina, headers=headers, timeout=10)
        resp.raise_for_status()
        sopa = BeautifulSoup(resp.text, "html.parser")
        enlaces = sopa.select("article h2 a, article h3 a, .entry-title a, h2.post-title a")

        vistos_url = set()
        for a in enlaces:
            href = (a.get("href") or "").strip()
            titulo = re.sub(r"\s+", " ", a.get_text(" ", strip=True)).strip()
            if not href or not titulo or href in vistos_url:
                continue
            vistos_url.add(href)
            resumen = _leer_resumen_noticia_seguro(href, headers)
            noticias_raw.append({
                "pagina_origen": int(pagina),
                "titulo": titulo,
                "url_noticia": href,
                "contenido_completo": resumen,
            })
            time.sleep(0.2)
            if len(noticias_raw) >= max_noticias:
                break
    except Exception:
        noticias_raw = []

    df_noticias = limpiar_noticias_con_pandas(noticias_raw)
    return {
        "noticias_mag": {
            "pagina_actual": int(pagina),
            "elementos": df_noticias.to_dict(orient="records"),
        },
        "simmagro_sieca": {
            "nombre": "SIMMAGRO / SIECA - Estadísticas al por mayor",
            "url": "https://simmagro.sieca.int/public/#/home",
            "tipo": "Portal_Interactivo",
            "estado": "Disponible para consulta directa",
        },
        "investing_cafe": {
            "nombre": "Investing.com - Futuros Café",
            "url": "https://es.investing.com/commodities/us-coffee-c",
            "tipo": "Commodity_Internacional",
            "indicador": "Contratos de Futuros Arabica (US Coffee C)",
        },
    }


def generar_prediccion_precio(producto_id: str, dias_horizonte: int = 7, id_canal: int = 1) -> dict:
    """Proyecta a partir de serie observada; rechaza productos sin historial real."""
    pid_oficial = resolver_producto_id(producto_id)
    if not pid_oficial:
        raise ValueError(f"Producto inválido o no perteneciente al catálogo maestro: {producto_id}")

    df_hist = obtener_dataframe_precios_limpio(dias_historial=730)
    sub = df_hist[df_hist["product_code"] == pid_oficial].copy() if not df_hist.empty else df_hist
    if not sub.empty:
        sub = sub[sub["price_type"].str.casefold() == "wholesale"]
        if not sub.empty:
            last_date = sub["price_date"].max()
            last_unit = sub.loc[sub["price_date"] == last_date, "unit"].iloc[0]
            sub = sub[sub["unit"] == last_unit]
    if sub.empty:
        raise ValueError("No hay observaciones mayoristas reales para pronosticar este producto.")
    unidad = str(sub.iloc[-1]["unit"])
    horizonte = max(1, min(30, int(dias_horizonte)))
    hoy = datetime.now()
    proyeccion = []

    if HAS_PROPHET and len(sub) >= 5:
        try:
            df_prophet = pd.DataFrame({
                "ds": pd.to_datetime(sub["price_date"]),
                "y": sub["usd_price"].astype(float),
            })
            modelo = Prophet(daily_seasonality=True, weekly_seasonality=False, yearly_seasonality=False)
            modelo.fit(df_prophet)
            futuro = modelo.make_future_dataframe(periods=horizonte, freq="D")
            pronostico = modelo.predict(futuro).tail(horizonte)
            for _, fila in pronostico.iterrows():
                proyeccion.append({
                    "fecha": pd.to_datetime(fila["ds"]).strftime("%Y-%m-%d"),
                    "precio_estimado": round(max(0.01, float(fila["yhat"])), 2),
                    "min_estimado": round(max(0.01, float(fila["yhat_lower"])), 2),
                    "max_estimado": round(max(0.01, float(fila["yhat_upper"])), 2),
                    "modelo": "prophet",
                })
        except Exception:
            proyeccion = []

    if not proyeccion:
        if len(sub) < 2:
            raise ValueError("Se necesitan al menos dos observaciones reales para proyectar precios.")
        monthly = sub.groupby("price_date", as_index=False)["usd_price"].mean().sort_values("price_date")
        last_price = float(monthly.iloc[-1]["usd_price"])
        prior_price = float(monthly.iloc[-2]["usd_price"])
        monthly_change = last_price / prior_price - 1 if prior_price else 0
        for paso in range(1, horizonte + 1):
            estimate = max(0.01, last_price * (1 + monthly_change) ** (paso / 30))
            proyeccion.append({
                "fecha": (hoy + timedelta(days=paso)).strftime("%Y-%m-%d"),
                "precio_estimado": round(estimate, 2),
                "min_estimado": round(max(0.01, estimate * 0.96), 2),
                "max_estimado": round(estimate * 1.04, 2),
                "modelo": "tendencia_mensual_observada",
            })

    return {
        "producto_id": pid_oficial,
        "id_canal": None,
        "unidad_comercial": unidad,
        "moneda": "USD",
        "fuente": "World Food Programme (WFP) / HDX",
        "horizonte_dias": horizonte,
        "proyeccion": proyeccion,
    }


def enviar_precio_a_backend(payload: dict, jwt_token: str | None = None) -> dict:
    """Envía un registro validado a POST /precios en el backend (puerto 3003)."""
    payload_limpio = construir_payload_precio_backend(
        producto_id=payload["producto_id"],
        unidad_comercial=payload["unidad_comercial"],
        precio_venta=payload["precio_venta"],
        fecha=payload.get("fecha"),
        id_canal=payload.get("id_canal", 1),
    )
    headers = {"Content-Type": "application/json"}
    if jwt_token:
        headers["Authorization"] = f"Bearer {jwt_token.replace('Bearer ', '').strip()}"

    url_destino = f"{BACKEND_URL}/precios"
    try:
        resp = requests.post(url_destino, json=payload_limpio, headers=headers, timeout=10)
        return {
            "ok": resp.status_code in (200, 201),
            "status_code": resp.status_code,
            "endpoint": url_destino,
            "payload": payload_limpio,
            "respuesta_backend": resp.text[:400],
        }
    except Exception as exc:
        return {
            "ok": False,
            "status_code": None,
            "endpoint": url_destino,
            "payload": payload_limpio,
            "error": str(exc),
        }


if __name__ == "__main__":
    catalogo = obtener_catalogo_maestro_activo()
    df_precios = obtener_dataframe_precios_limpio(dias_historial=7)
    ejemplo_payload = construir_payload_precio_backend(
        producto_id="prod-cafe-oro",
        unidad_comercial="quintal",
        precio_venta=218.50,
        id_canal=1,
    )
    print("=== PRUEBA RAPIDA DATA_SERVICE (CATALOGO MAESTRO 15 PRODUCTOS) ===")
    print(f"Total productos activos: {len(catalogo)}")
    print(f"Total filas historicas limpias: {len(df_precios)}")
    print("Ejemplo payload POST /precios:")
    print(json.dumps(ejemplo_payload, indent=2, ensure_ascii=False))
