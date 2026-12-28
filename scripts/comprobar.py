"""Repite las cuentas del hallazgo con los datos de este repositorio. No hace falta instalar nada."""
import csv
from collections import Counter
from pathlib import Path

DATOS = Path(__file__).resolve().parent.parent / "datos"


def lee(nombre):
    with open(DATOS / nombre, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


# 1. Las siete parejas
parejas = lee("parejas.csv")
tipos = Counter(p["tipo"] for p in parejas)
assert len(parejas) == 7 and tipos["iglesia"] == 4
anos = sorted(int(p["ano_pelicula"]) for p in parejas)
print(f"1. {len(parejas)} parejas: {tipos['iglesia']} de iglesias y {tipos['particular']} de particulares.")
print(f"   Películas hechas entre {anos[0]} y {anos[-1]}.")

# 2 y 3. ¿Empieza cada relato en la misma hoja, con el mismo desfase?
for n, archivo, fuera, dentro in (
    (2, "relatos-kase-abbo-princeton-43.csv", "princeton43", "emml5106"),
    (3, "relatos-adbara-maryam-weiner-205.csv", "weiner205", "emml8935"),
):
    filas = lee(archivo)
    comunes = [f for f in filas if f[f"inicio_{dentro}"] and f[f"inicio_{fuera}"]]
    desfase = Counter(int(float(f["hojas_de_diferencia"])) for f in comunes)
    columna = sum(f[f"inicio_{fuera}"].split("/")[-1] == f[f"inicio_{dentro}"].split("/")[-1] for f in comunes)
    lado = sum(f[f"inicio_{fuera}"].split("/")[0][-1] == f[f"inicio_{dentro}"].split("/")[0][-1] for f in comunes)
    orden = [int(f[f"orden_{dentro}"]) for f in comunes]
    movidos = sum(a > b for a, b in zip(orden, orden[1:]))
    print(f"{n}. {fuera} y {dentro}: {len(comunes)} relatos en común.")
    print(f"   Hojas de diferencia: {', '.join(f'{k} hojas en {v} relatos' for k, v in desfase.most_common())}.")
    print(f"   Empiezan en la misma cara de la hoja: {lado}. En la misma columna: {columna}. Saltos en el orden: {movidos}.")

print(f"4. Casos que ya se conocían antes de este trabajo: {len(lee('casos-que-ya-se-conocian.csv'))}.")
print(f"5. Pares de imágenes para comprobarlo a ojo: {len(lee('imagenes-a-comparar.csv'))}.")
