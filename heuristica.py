# Primero se implementa una utilidad simple


from config import ROJO, VALOR_VICTORIA, VERDE


def evaluar(estado):
    return estado.pts_verde - estado.pts_rojo

def utilidad_terminal(estado):
    diferencia = estado.pts_verde - estado.pts_rojo
    yoshi = estado.ganador()
    if yoshi == VERDE:
        return VALOR_VICTORIA + diferencia
    if yoshi == ROJO:
        return -VALOR_VICTORIA + diferencia
    return 0   # empate

