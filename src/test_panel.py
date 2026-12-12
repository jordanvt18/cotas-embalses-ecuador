"""Pruebas locales sin llamadas de red: python -m unittest discover -s src."""
import unittest
from unittest.mock import patch

import pandas as pd

from panel import pronostico
from scraper import cota_diaria_del_mes


class PanelTest(unittest.TestCase):
    def test_fin_de_mes(self):
        for mes, ultimo, siguiente in [
            ("2024-02", "29", "2024-03"),
            ("2025-12", "31", "2026-01"),
        ]:
            with self.subTest(mes=mes), patch("scraper._llamar_api") as api:
                api.return_value = [
                    {"loctimestamp": fecha + "T05:00:00Z", "valueedit": 2123.4}
                    for fecha in [mes + "-" + ultimo, siguiente + "-01"]
                ]
                filas = cota_diaria_del_mes(mes + "-01", "Mazar")
                self.assertEqual(api.call_args.args[-1], siguiente + "-02")
                self.assertEqual([f["fecha"] for f in filas], [mes + "-" + ultimo])

    def test_serie_plana(self):
        s = pd.Series(2100., index=pd.date_range(end="2025-12-31", periods=800))
        futuro = pronostico(s)
        self.assertEqual(len(futuro), 7)
        self.assertEqual(futuro[-1]["fecha"], "2026-01-07")
        self.assertTrue(all(p["valor"] == 2100 and p["mae"] == 0 for p in futuro))
        self.assertEqual(pronostico(s.tail(10)), [])

    def test_huecos_no_se_interpolan(self):
        s = pd.Series(2100., index=pd.date_range(end="2025-12-31", periods=800))
        s.iloc[-2] = float("nan")
        self.assertEqual(pronostico(s)[0]["n"], 363)
        self.assertEqual(pronostico(s)[0]["modelo"], "Persistencia")


if __name__ == "__main__":
    unittest.main()
