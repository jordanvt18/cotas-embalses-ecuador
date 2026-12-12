"""Datos del panel y validación temporal del pronóstico de cota."""
import json
from pathlib import Path

import pandas as pd

from constantes import ARCHIVO_COTAS_PROCESADAS, EMBALSES


def pronostico(serie):
    """Elegir por horizonte con datos antiguos y medir en el último año aparte."""
    s = serie.dropna().asfreq("D")
    resultados = []
    for h in range(1, 8):
        candidatos = pd.DataFrame({
            "Persistencia": s,
            "Media de 7 días": s.rolling(7).mean(),
            "Tendencia atenuada": s + (s - s.shift(3)) / 3 * sum(.8**k for k in range(h)),
        })
        # En cada origen sólo se conocen las lecturas hasta ese día.
        errores = candidatos.rsub(s.shift(-h), axis=0).dropna()
        corte = s.index[-1] - pd.Timedelta(days=365)
        ajuste = errores.loc[errores.index + pd.Timedelta(days=h) <= corte]
        prueba = errores.loc[errores.index >= corte]
        disponibles = candidatos.iloc[-1].dropna()
        if len(ajuste) < 90 or len(prueba) < 90:
            return []
        modelo = ajuste[disponibles.index].abs().mean().idxmin()
        valor = disponibles[modelo]
        residuo = prueba[modelo]
        resultados.append({
            "fecha": (s.index[-1] + pd.Timedelta(days=h)).date().isoformat(),
            "modelo": modelo, "valor": round(float(valor), 2),
            "bajo": round(float(valor + residuo.quantile(.1)), 2),
            "alto": round(float(valor + residuo.quantile(.9)), 2),
            "mae": round(float(residuo.abs().mean()), 2),
            "base": round(float(prueba["Persistencia"].abs().mean()), 2),
            "n": len(residuo)
        })
    return resultados


def panel(df):
    tabla = df.pivot(index="fecha", columns="embalse", values="cota_msnm").sort_index()
    datos = {}
    for nombre, c in EMBALSES.items():
        s = tabla[nombre]
        tabla[nombre + "_margen_sobre_min"] = s - c["cota_min"]
        tabla[nombre + "_margen_bajo_max"] = c["cota_max"] - s
        tabla[nombre + "_dentro_de_banda"] = s.between(c["cota_min"], c["cota_max"]).where(s.notna())
        if c.get("cota_critica") is not None:
            tabla[nombre + "_distancia_a_critico"] = s - c["cota_critica"]
        datos[nombre] = {
            "serie": [[d.date().isoformat(), float(v)] for d, v in s.dropna().items()][-366:],
            "min": c["cota_min"], "max": c["cota_max"], "critica": c.get("cota_critica"),
            "futuro": pronostico(s)
        }
    ARCHIVO_COTAS_PROCESADAS.parent.mkdir(exist_ok=True, parents=True)
    tabla.round(2).to_csv(ARCHIVO_COTAS_PROCESADAS, lineterminator="\n")
    plantilla = Path(__file__).with_name("panel.html").read_text(encoding="utf-8")
    return plantilla.replace("__SERIES__", json.dumps(datos, allow_nan=False))
