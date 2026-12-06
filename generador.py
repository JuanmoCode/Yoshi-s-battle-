import random
from config import (N, CASILLAS_ESPECIALES, VALOR_ESPECIAL, VALOR_NORMAL,
                    MONEDAS_NORMALES, VERDE)
from estado import Estado

#Devuelve una lista de casillas libres (no ocupadas) en el tablero.
def casillas_libres(ocupadas):
    return [(i, j) for i in range(N) for j in range(N) if (i, j) not in ocupadas]


def generar_estado_inicial():
    # 1. Monedas especiales en el centro
    monedas = {pos: VALOR_ESPECIAL for pos in CASILLAS_ESPECIALES}

    # 2. Monedas normales: random.sample garantiza posiciones DISTINTAS
    libres = casillas_libres(set(monedas))
    for pos in random.sample(libres, MONEDAS_NORMALES):
        monedas[pos] = VALOR_NORMAL

    # 3. Yoshis en casillas sin monedas y distintas entre sí
    libres = casillas_libres(set(monedas))
    verde, rojo = random.sample(libres, 2)

    return Estado(verde, rojo, monedas, 0, 0, VERDE)

