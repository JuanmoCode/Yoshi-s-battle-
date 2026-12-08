
from config import VERDE
from heuristica import evaluar, utilidad_terminal

class Contador:
    def __init__(self):
        self.nodos = 0

def ordenar_movimientos(estado, movimientos):
    # Ordena los movimientos según la cantidad de monedas que se pueden recoger
    return sorted(movimientos, key=lambda m: estado.monedas.get(m, 0), reverse=True)

def alfa_beta(estado, profundidad, alfa, beta, contador=None):
    #paso 0
    if contador is not None:
        contador.nodos += 1

    #paso 1: Si es un estado terminal, devuelve la utilidad del estado
    if estado.es_terminal():
        return utilidad_terminal(estado)
    
    #paso 2: Si la profundidad es 0, devuelve la evaluación heurística del estado
    if profundidad == 0:
        return evaluar(estado)

    #paso 3: Generar los movimientos válidos 
    movimientos = estado.movimientos_validos()

    if not movimientos:
        return alfa_beta(estado.pasar_turno(), profundidad - 1, alfa, beta, contador)

    #paso 4: Ordenar los movimientos según la heurística
    movimientos = ordenar_movimientos(estado, movimientos)

    #paso 5: Recorrer los movimientos válidos

    if estado.turno == VERDE:                      # nodo MAX
        valor = float("-inf")
        for mov in movimientos:
            hijo = estado.aplicar(mov)
            valor = max(valor, alfa_beta(hijo, profundidad - 1, alfa, beta, contador))
            alfa = max(alfa, valor)
            if alfa >= beta:
                break                              # poda
        return valor                               

    valor = float("inf")                           # nodo MIN
    for mov in movimientos:
        hijo = estado.aplicar(mov)
        valor = min(valor, alfa_beta(hijo, profundidad - 1, alfa, beta, contador))
        beta = min(beta, valor)
        if alfa >= beta:
            break                                  # poda
    return valor
    

def mejor_movimiento(estado, profundidad_limite, contador=None):
    movs = estado.movimientos_validos()
    if not movs:
        return (None, evaluar(estado))  # No hay movimientos válidos, devuelve la evaluación del estado actual
    
    alfa = float('-inf')
    beta = float('inf')
    mejor_mov = None
    mejor_valor = float("-inf") 

    for mov in ordenar_movimientos(estado, movs):
        hijo = estado.aplicar(mov)
        valor = alfa_beta(hijo, profundidad_limite - 1, alfa, beta, contador)
        if valor > mejor_valor:
            mejor_valor = valor
            mejor_mov = mov
        alfa = max(alfa, mejor_valor)

    return (mejor_mov, mejor_valor)


def mejor_movimiento_agente(estado, profundidad_limite, contador=None):
    """Elige el mejor movimiento desde el turno actual, sin asumir que es Verde."""
    movs = estado.movimientos_validos()
    if not movs:
        return (None, evaluar(estado))

    alfa = float("-inf")
    beta = float("inf")
    mejor_mov = None

    if estado.turno == VERDE:
        mejor_valor = float("-inf")
        for mov in ordenar_movimientos(estado, movs):
            hijo = estado.aplicar(mov)
            valor = alfa_beta(hijo, profundidad_limite - 1, alfa, beta, contador)
            if valor > mejor_valor:
                mejor_valor = valor
                mejor_mov = mov
            alfa = max(alfa, mejor_valor)
    else:
        mejor_valor = float("inf")
        for mov in ordenar_movimientos(estado, movs):
            hijo = estado.aplicar(mov)
            valor = alfa_beta(hijo, profundidad_limite - 1, alfa, beta, contador)
            if valor < mejor_valor:
                mejor_valor = valor
                mejor_mov = mov
            beta = min(beta, mejor_valor)

    return (mejor_mov, mejor_valor)

