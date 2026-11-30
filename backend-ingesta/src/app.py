import importlib.util
import logging
import re
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

logger = logging.getLogger("uvicorn.error")

try:
    from data_service import (
        BACKEND_URL,
        HAS_PDFPLUMBER,
        HAS_PROPHET,
        construir_payload_precio_backend,
        consultar_precios_wfp,
        consultar_referencia_cafe_investing,
        consultar_referencias_publicadas,
        consultar_precios_supermercados,
        consultar_respaldo_por_unidad,
        enviar_precio_a_backend,
        extraer_datos_mag_web,
        generar_prediccion_precio,
        ingestar_precios_wfp,
        obtener_catalogo_maestro_activo,
        obtener_dataframe_precios_limpio,
        resolver_producto_id,
    )
except ImportError:
    _ruta_guion = Path(__file__).resolve().with_name("data-service.py")
    if not _ruta_guion.exists():
        raise
    _spec = importlib.util.spec_from_file_location("data_service", _ruta_guion)
    _mod = importlib.util.module_from_spec(_spec)
    assert _spec.loader is not None
    _spec.loader.exec_module(_mod)

    BACKEND_URL = _mod.BACKEND_URL
    HAS_PDFPLUMBER = _mod.HAS_PDFPLUMBER
    HAS_PROPHET = _mod.HAS_PROPHET
    construir_payload_precio_backend = _mod.construir_payload_precio_backend
    consultar_precios_wfp = _mod.consultar_precios_wfp
    consultar_referencia_cafe_investing = _mod.consultar_referencia_cafe_investing
    consultar_referencias_publicadas = _mod.consultar_referencias_publicadas
    consultar_precios_supermercados = _mod.consultar_precios_supermercados
    consultar_respaldo_por_unidad = _mod.consultar_respaldo_por_unidad
    enviar_precio_a_backend = _mod.enviar_precio_a_backend
    extraer_datos_mag_web = _mod.extraer_datos_mag_web
    generar_prediccion_precio = _mod.generar_prediccion_precio
    ingestar_precios_wfp = _mod.ingestar_precios_wfp
    obtener_catalogo_maestro_activo = _mod.obtener_catalogo_maestro_activo
    obtener_dataframe_precios_limpio = _mod.obtener_dataframe_precios_limpio
    resolver_producto_id = _mod.resolver_producto_id

app = FastAPI(
    title="API de Ingesta y Precios - AgrónomoDigital",
    version="2.0",
    description="Microservicio de ingesta, limpieza (Pandas), noticias MAG y predicción (Prophet) alineado al catálogo maestro de 15 productos.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PrecioIngestaRequest(BaseModel):
    producto_id: str = Field(..., example="prod-cafe-oro")
    id_canal: int = Field(default=1, ge=1, le=4)
    unidad_comercial: str = Field(..., example="QUINTAL")
    precio_venta: float = Field(..., gt=0, example=218.50)
    fecha: str | None = Field(default=None, example="2026-11-29")


@app.get("/health")
def health_check():
    logger.info("GET /health recibido")
    response = {
        "status": "ok",
        "servicio": "backend-ingesta-de-datos",
        "backend_destino": BACKEND_URL,
        "catalogo_activo_total": len(obtener_catalogo_maestro_activo()),
        "dependencias": {
            "pdfplumber": HAS_PDFPLUMBER,
            "prophet": HAS_PROPHET,
        },
    }
    logger.info("GET /health completado: HTTP 200")
    return response


@app.get("/catalogo")
def listar_catalogo():
    productos = obtener_catalogo_maestro_activo()
    return {
        "total": len(productos),
        "productos": productos,
    }


@app.get("/precios/historico")
def obtener_historico_precios(
    producto_id: str | None = Query(default=None, description="ID o nombre del producto del catálogo maestro"),
    id_canal: int | None = Query(default=None, ge=1, le=4, description="Canal comercial (1..4)"),
    dias: int = Query(default=730, ge=1, le=3650, description="Días de historial a devolver"),
):
    codigo_producto = None
    if producto_id:
        codigo_producto = resolver_producto_id(producto_id)
        if not codigo_producto:
            raise HTTPException(
                status_code=404,
                detail=f"Producto '{producto_id}' no pertenece al catálogo maestro de 15 productos.",
            )
    registros = consultar_precios_wfp(producto_id=codigo_producto, id_canal=id_canal, dias=dias)
    return {
        "total_registros": len(registros),
        "filtros": {
            "producto_id": producto_id,
            "id_canal": id_canal,
            "dias": dias,
        },
        "datos": registros,
    }


@app.get("/precios/mercado")
def obtener_precios_mercado(producto_dashboard_id: int | None = Query(default=None, ge=1, le=15)):
    catalog = {item["id_dashboard"]: item["producto_id"] for item in obtener_catalogo_maestro_activo()}
    if producto_dashboard_id is not None and producto_dashboard_id not in catalog:
        raise HTTPException(status_code=404, detail="El producto no pertenece al catálogo maestro.")
    rows = consultar_precios_wfp(producto_id=catalog.get(producto_dashboard_id), dias=730)
    quotes = []
    for row in rows:
        unit = row["unit"]
        price = row["price"]
        usd_price = row["usd_price"]
        source_unit = None
        source_price = None
        if row["price_type"] == "Wholesale" and re.fullmatch(r"46\s*kg", str(unit).strip(), re.I) and row["id_dashboard"] in {1, 2, 3, 4, 10, 12}:
            factor = 45.359237 / 46
            source_unit = unit
            source_price = usd_price
            unit = "Quintal (100 lb)"
            price = round(price * factor, 4)
            usd_price = round(usd_price * factor, 4)
        quote = {
            "product_dashboard_id": row["id_dashboard"],
            "producto_id": row["product_code"],
            "product_name": row["nombre_dashboard"],
            "commodity": row["commodity"],
            "market": row["market"],
            "admin1": row["admin1"],
            "admin2": row["admin2"],
            "price_type": row["price_type"],
            "unit": unit,
            "price_date": row["price_date"],
            "currency": row["currency"],
            "price": price,
            "usd_price": usd_price,
            "provider": row["provider"],
            "source_title": row["title"],
            "dataset_url": row["dataset_url"],
            "resource_updated_at": row["resource_updated_at"],
        }
        if source_unit is not None:
            quote["source_unit"] = source_unit
            quote["source_price"] = source_price
        quotes.append(quote)
    quotes.extend(consultar_referencias_publicadas(producto_dashboard_id))
    quotes.extend(consultar_precios_supermercados(producto_dashboard_id))
    if producto_dashboard_id in (None, 10):
        coffee_benchmark = consultar_referencia_cafe_investing()
        if coffee_benchmark:
            quotes.append(coffee_benchmark)
    quotes.extend(consultar_respaldo_por_unidad(quotes, producto_dashboard_id))
    return {"total": len(quotes), "provider": "WFP/HDX y referencias identificadas por fuente", "quotes": quotes}


@app.get("/prediccion/{producto_id}")
def obtener_prediccion(
    producto_id: str,
    dias: int = Query(default=7, ge=1, le=30),
    id_canal: int = Query(default=1, ge=1, le=4),
):
    try:
        return generar_prediccion_precio(
            producto_id=producto_id,
            dias_horizonte=dias,
            id_canal=id_canal,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/noticias")
def obtener_noticias(
    pagina: int = Query(default=1, ge=1, le=20),
    limite: int = Query(default=5, ge=1, le=15),
):
    return extraer_datos_mag_web(pagina=pagina, max_noticias=limite)


@app.post("/precios/validar")
def validar_payload_precio(item: PrecioIngestaRequest):
    try:
        payload = construir_payload_precio_backend(
            producto_id=item.producto_id,
            unidad_comercial=item.unidad_comercial,
            precio_venta=item.precio_venta,
            fecha=item.fecha,
            id_canal=item.id_canal,
        )
        return {"valido": True, "payload": payload}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/sync/precios")
def sincronizar_precios_backend(
    request: Request,
):
    client_host = request.client.host if request.client else "desconocido"
    logger.info("POST /sync/precios recibido desde %s", client_host)
    if request.client and request.client.host not in {"127.0.0.1", "::1", "localhost", "testclient"}:
        logger.warning("POST /sync/precios rechazado desde %s: HTTP 403", client_host)
        raise HTTPException(status_code=403, detail="La sincronización solo se permite desde localhost.")
    try:
        response = ingestar_precios_wfp()
        logger.info("POST /sync/precios completado: HTTP 200")
        return response
    except Exception as exc:
        logger.exception("POST /sync/precios falló: HTTP 502")
        raise HTTPException(status_code=502, detail=f"No se completó la ingesta WFP/HDX: {exc}") from exc
