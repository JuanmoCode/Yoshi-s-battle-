from generador import generar_estado_inicial
from juego import jugar

NIVELES = {1: "principiante", 2: "intermedio", 3: "experto"}

def pedir_nivel():
    while True:
        try:
            n = int(input("Nivel de dificultad (1=principiante, 2=intermedio, 3=experto): "))
        except ValueError:
            print("Ingrese un número entero.")
            continue
        if n in NIVELES:
            return NIVELES[n]
        print("Nivel inválido.")


def main():
    nivel = pedir_nivel()
    jugar(generar_estado_inicial(), nivel)

if __name__ == "__main__":
    main()