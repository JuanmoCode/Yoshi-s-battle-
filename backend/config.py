N = 8
MOVIMIENTOS = [(-2,1),(-2,-1),(2,1),(2,-1),(-1,2),(-1,-2),(1,2),(1,-2)]
CASILLAS_ESPECIALES = [(3,3),(3,4),(4,3),(4,4)]
VALOR_ESPECIAL = 3
VALOR_NORMAL = 1
MONEDAS_NORMALES = 9
PROFUNDIDAD = {"principiante": 2, "intermedio": 4, "experto": 6}
VERDE = "verde"        # MAX (máquina)
ROJO = "rojo"          # MIN (humano)
VALOR_VICTORIA = 1000  #revisar

# Heurística
MODELO_PROBABILIDAD = "logistico"  # "logistico" | "lineal"
PESO_PUNTUACION = 1.0              # peso de la diferencia de puntos actual
PESO_MONEDAS = 1.0                 # peso de las monedas restantes
LOGISTICO_K = 0.7                  # pendiente del modelo logístico
LINEAL_PENDIENTE = 0.15            # pendiente del modelo lineal acotado

MAX_TURNOS = 100
MAX_REPETICIONES = 3   # veces que puede aparecer un mismo estado


