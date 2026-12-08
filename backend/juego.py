from config import N, PROFUNDIDAD, VERDE, ROJO
from minimax import Contador, mejor_movimiento
from control_fin import ControlFin

def mostrar_estado(estado):
    print(f"\nTurno: {estado.turno}")
    print(f"Puntos -> Verde (máquina): {estado.pts_verde} | Rojo (humano): {estado.pts_rojo}")

    matriz = [["." for _ in range(N)] for _ in range(N)]
    for (f, c), valor in estado.monedas.items():
        matriz[f][c] = str(valor)
    matriz[estado.pos_verde[0]][estado.pos_verde[1]] = "V"
    matriz[estado.pos_rojo[0]][estado.pos_rojo[1]] = "R"

    print("    " + " ".join(f"{c:2}" for c in range(N)))
    for i, fila in enumerate(matriz):
        print(f"{i:2}  " + " ".join(f"{celda:2}" for celda in fila))


def pedir_movimiento_humano(estado):
    validos = estado.movimientos_validos()
    print("Movimientos válidos:", validos)
    while True:
        try:
            fila = int(input("Fila destino (0-7): "))
            columna = int(input("Columna destino (0-7): "))
        except ValueError:
            print("Ingrese números enteros.")
            continue
        if (fila, columna) in validos:
            return (fila, columna)
        print("Movimiento inválido. Intente de nuevo.")

    
def turno_maquina(estado, nivel):
    print(f"Turno de la máquina (nivel {nivel})...")
    contador = Contador()
    destino, valor = mejor_movimiento(estado, PROFUNDIDAD[nivel], contador)
    print(f"Mueve a {destino} | valor: {valor} | nodos visitados: {contador.nodos}")
    return estado.aplicar(destino)

def turno_humano(estado):
    print("Turno del humano")
    return estado.aplicar(pedir_movimiento_humano(estado))

def jugar(estado_inicial, nivel):
    estado = estado_inicial
    control = ControlFin()
    while not estado.es_terminal():
        corte = control.revisar(estado)
        if corte:
            print(f"\nJuego terminado por límite automático: {corte}.")
            break
        mostrar_estado(estado)
        if not estado.movimientos_validos():
            print(f"{estado.turno} no tiene movimientos: pasa el turno.")
            estado = estado.pasar_turno()
            continue
        if estado.turno == VERDE:
            estado = turno_maquina(estado, nivel)
        else:
            estado = turno_humano(estado)

    mostrar_estado(estado)
    print("\nJuego terminado.")
    g = estado.ganador()
    if g is None:
        print("Empate.")
    else:
        print(f"Ganador: {'máquina (verde)' if g == VERDE else 'humano (rojo)'}")
    return g




