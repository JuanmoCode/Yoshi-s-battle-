import math
from collections import deque
from functools import lru_cache

from config import (LINEAL_PENDIENTE, LOGISTICO_K, MODELO_PROBABILIDAD,
                    MOVIMIENTOS, N, PESO_MONEDAS, PESO_PUNTUACION, ROJO,
                    VALOR_VICTORIA, VERDE)


# ---------------------------------------------------------------------------
# Distancia real de movimiento (saltos de caballo sobre el tablero)
# ---------------------------------------------------------------------------

@lru_cache(maxsize=None)
def _distancias_desde(origen, bloqueada):
    """Distancias mínimas en saltos de caballo desde `origen`.

    `bloqueada` es la casilla ocupada por el otro Yoshi, que no puede pisarse.
    Devuelve una tupla de N*N enteros; -1 indica una casilla inalcanzable.
    """
    distancias = [-1] * (N * N)
    distancias[origen[0] * N + origen[1]] = 0

    cola = deque([origen])
    while cola:
        fila, columna = cola.popleft()
        distancia_actual = distancias[fila * N + columna]

        for df, dc in MOVIMIENTOS:
            nf, nc = fila + df, columna + dc
            if not (0 <= nf < N and 0 <= nc < N):
                continue
            if (nf, nc) == bloqueada:
                continue

            indice = nf * N + nc
            if distancias[indice] == -1:
                distancias[indice] = distancia_actual + 1
                cola.append((nf, nc))

    return tuple(distancias)


def distancia_caballo(origen, destino, bloqueada):
    """Número mínimo de saltos de caballo entre dos casillas.

    Devuelve infinito si el destino no es alcanzable.
    """
    distancia = _distancias_desde(origen, bloqueada)[destino[0] * N + destino[1]]
    return float("inf") if distancia < 0 else distancia


# ---------------------------------------------------------------------------
# Ventaja de llegada a cada moneda
# ---------------------------------------------------------------------------

def tiempos_llegada(estado, moneda):
    """Turnos propios estimados para que cada Yoshi alcance `moneda`."""
    t_verde = distancia_caballo(estado.pos_verde, moneda, estado.pos_rojo)
    t_rojo = distancia_caballo(estado.pos_rojo, moneda, estado.pos_verde)
    return t_verde, t_rojo


def ventaja_llegada(estado, moneda):
    """Ventaja de la máquina para llegar a `moneda`, en turnos.

    Un valor positivo favorece a Verde y uno negativo favorece a Rojo.
    Se descuenta medio turno al jugador al que le toca mover, porque llegará
    antes si ambos necesitan la misma cantidad de saltos.
    """
    t_verde, t_rojo = tiempos_llegada(estado, moneda)

    if math.isinf(t_verde) and math.isinf(t_rojo):
        return 0.0
    if math.isinf(t_verde):
        return float("-inf")
    if math.isinf(t_rojo):
        return float("inf")

    ajuste_turno = 0.5 if estado.turno == VERDE else -0.5
    return (t_rojo - t_verde) + ajuste_turno


# ---------------------------------------------------------------------------
# Modelos de probabilidad
# ---------------------------------------------------------------------------

def probabilidad_logistica(ventaja):
    """Transforma la ventaja de llegada en una probabilidad gradual (0, 1)."""
    if math.isinf(ventaja):
        return 1.0 if ventaja > 0 else 0.0
    return 1.0 / (1.0 + math.exp(-LOGISTICO_K * ventaja))


def probabilidad_lineal(ventaja):
    """Transformación lineal de la ventaja, acotada al intervalo [0, 1]."""
    if math.isinf(ventaja):
        return 1.0 if ventaja > 0 else 0.0
    return max(0.0, min(1.0, 0.5 + LINEAL_PENDIENTE * ventaja))


MODELOS_PROBABILIDAD = {
    "logistico": probabilidad_logistica,
    "lineal": probabilidad_lineal,
}


def obtener_modelo(nombre=None):
    """Devuelve el modelo de probabilidad indicado o el configurado por defecto."""
    nombre = nombre or MODELO_PROBABILIDAD
    try:
        return MODELOS_PROBABILIDAD[nombre]
    except KeyError:
        opciones = ", ".join(sorted(MODELOS_PROBABILIDAD))
        raise ValueError(f"Modelo de probabilidad desconocido: {nombre!r}. Use: {opciones}")


# ---------------------------------------------------------------------------
# Evaluación heurística
# ---------------------------------------------------------------------------

def evaluar(estado, modelo=None):
    """Heurística desde la perspectiva de la máquina (Verde)."""
    probabilidad = obtener_modelo(modelo)

    valor = PESO_PUNTUACION * (estado.pts_verde - estado.pts_rojo)

    for moneda, puntos in estado.monedas.items():
        p = probabilidad(ventaja_llegada(estado, moneda))
        valor += PESO_MONEDAS * puntos * (2.0 * p - 1.0)

    return valor


def utilidad_terminal(estado):
    diferencia = estado.pts_verde - estado.pts_rojo
    yoshi = estado.ganador()
    if yoshi == VERDE:
        return VALOR_VICTORIA + diferencia
    if yoshi == ROJO:
        return -VALOR_VICTORIA + diferencia
    return 0   # empate
