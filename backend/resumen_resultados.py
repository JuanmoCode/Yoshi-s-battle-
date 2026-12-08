import csv
from collections import Counter

filas = list(csv.DictReader(open("resultados_experimento.csv", encoding="utf-8")))

for a, b in [("principiante", "intermedio"), ("principiante", "experto"),
             ("intermedio", "experto")]:
    g = [r for r in filas if {r["verde"], r["rojo"]} == {a, b}]
    print(a, "vs", b, len(g))
    print("  por perfil:", Counter(r["ganador_perfil"] for r in g))
    print("  por color: ", Counter(r["ganador"] for r in g))
    print("  finales:   ", Counter(r["motivo"] for r in g))