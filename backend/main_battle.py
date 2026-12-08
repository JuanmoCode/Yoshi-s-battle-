import argparse
import csv
import random

from config import PROFUNDIDAD
from generador import generar_estado_inicial
from minimax import Contador, mejor_movimiento_agente


PROFILES = {
    "principiante": PROFUNDIDAD["principiante"],
    "intermedio": PROFUNDIDAD["intermedio"],
    "experto": PROFUNDIDAD["experto"],
}


def jugar_partida(profundidad_verde, profundidad_rojo, seed):
    random.seed(seed)
    estado = generar_estado_inicial()
    contador_nodos = {"verde": 0, "rojo": 0}
    visitados = set()
    motivo = "normal"

    while not estado.es_terminal():
        clave = (estado.pos_verde, estado.pos_rojo,
                 frozenset(estado.monedas.items()), estado.turno)
        if clave in visitados:
            motivo = "ciclo"
            break
        visitados.add(clave)
        movimientos = estado.movimientos_validos()
        if not movimientos:
            estado = estado.pasar_turno()
            continue

        profundidad = (
            profundidad_verde if estado.turno == "verde"
            else profundidad_rojo
        )
        contador = Contador()
        destino, _ = mejor_movimiento_agente(
            estado,
            profundidad,
            contador,
        )
        if destino is None:
            break

        contador_nodos[estado.turno] += contador.nodos
        estado = estado.aplicar(destino)

    if estado.pts_verde > estado.pts_rojo:
        ganador = "verde"
    elif estado.pts_rojo > estado.pts_verde:
        ganador = "rojo"
    else:
        ganador = "empate"

    return {
        "seed": seed,
        "ganador": ganador,
        "puntos_verde": estado.pts_verde,
        "puntos_rojo": estado.pts_rojo,
        "nodos_verde": contador_nodos["verde"],
        "nodos_rojo": contador_nodos["rojo"],
        "motivo": motivo,
    }


def ejecutar_enfrentamiento(perfil_1, perfil_2, partidas):
    profundidades = {
        perfil_1: PROFILES[perfil_1],
        perfil_2: PROFILES[perfil_2],
    }
    resultados = []

    for indice in range(partidas):
        seed = 1000 + indice // 2

        if indice % 2 == 0:
            verde = perfil_1
            rojo = perfil_2
        else:
            verde = perfil_2
            rojo = perfil_1

        resultado = jugar_partida(
            profundidades[verde],
            profundidades[rojo],
            seed,
        )

        if resultado["ganador"] == "verde":
            ganador_perfil = verde
        elif resultado["ganador"] == "rojo":
            ganador_perfil = rojo
        else:
            ganador_perfil = "empate"

        resultado["verde"] = verde
        resultado["rojo"] = rojo
        resultado["ganador_perfil"] = ganador_perfil
        resultados.append(resultado)

    victorias_1 = sum(r["ganador_perfil"] == perfil_1 for r in resultados)
    victorias_2 = sum(r["ganador_perfil"] == perfil_2 for r in resultados)
    empates = sum(r["ganador_perfil"] == "empate" for r in resultados)

    print(
        f"{perfil_1} vs {perfil_2}: "
        f"{victorias_1}-{victorias_2}-{empates} "
        f"({perfil_1}-{perfil_2}-empates)"
    )

    return resultados


def guardar_csv(resultados, ruta):
    if not resultados:
        return

    with open(ruta, "w", newline="", encoding="utf-8") as archivo:
        escritor = csv.DictWriter(archivo, fieldnames=resultados[0].keys())
        escritor.writeheader()
        escritor.writerows(resultados)


def main():
    parser = argparse.ArgumentParser(
        description="Ejecuta enfrentamientos experimentales entre agentes."
    )
    parser.add_argument(
        "--partidas",
        type=int,
        default=10,
        help="Numero de partidas por enfrentamiento.",
    )
    parser.add_argument(
        "--csv",
        default="resultados_experimento.csv",
        help="Archivo CSV de salida.",
    )
    args = parser.parse_args()

    enfrentamientos = [
        ("principiante", "intermedio"),
        ("principiante", "experto"),
        ("intermedio", "experto"),
    ]

    todos = []
    for perfil_1, perfil_2 in enfrentamientos:
        todos.extend(
            ejecutar_enfrentamiento(perfil_1, perfil_2, args.partidas)
        )

    guardar_csv(todos, args.csv)
    print(f"Resultados guardados en {args.csv}")


if __name__ == "__main__":
    main()
