from config import MOVIMIENTOS, N, VERDE, ROJO

# estado.py: clase Estado (inmutable)

class Estado:

    def __init__(self, pos_verde, pos_rojo, monedas, pts_verde, pts_rojo, turno):
        self.pos_verde = pos_verde
        self.pos_rojo = pos_rojo
        self.monedas = monedas          # dict {(fila, col): valor}
        self.pts_verde = pts_verde
        self.pts_rojo = pts_rojo
        self.turno = turno

    def pos_actual(self):
        return self.pos_verde if self.turno == "verde" else self.pos_rojo

    def pos_oponente(self):
        return self.pos_rojo if self.turno == "verde" else self.pos_verde

    #saltos de caballo desde la posición actual, evitando la casilla del oponente y saltar fuera del tablero
    def saltos(self, origen, bloqueada):
        movs = []
        for df, dc in MOVIMIENTOS:
            f, c = origen[0] + df, origen[1] + dc
            if 0 <= f < N and 0 <= c < N and (f, c) != bloqueada:
                movs.append((f, c))
        return movs

    
    def movimientos_validos(self):
        return self.saltos(self.pos_actual(), self.pos_oponente())

    def aplicar(self,destino):
        if destino not in self.movimientos_validos():
            raise ValueError("Movimiento inválido")
        monedas = self.monedas.copy()
        pts_verde, pts_rojo = self.pts_verde, self.pts_rojo

        if destino in monedas:
            if self.turno == "verde":
                pts_verde += monedas[destino]
            else:
                pts_rojo += monedas[destino]
            del monedas[destino]

        if self.turno == "verde":
            return Estado(destino, self.pos_rojo, monedas, pts_verde, pts_rojo, "rojo")
        else:
            return Estado(self.pos_verde, destino, monedas, pts_verde, pts_rojo, "verde")

    def pasar_turno(self):
        nuevo = ROJO if self.turno == VERDE else VERDE
        return Estado(self.pos_verde, self.pos_rojo, self.monedas,
                      self.pts_verde, self.pts_rojo, nuevo)


    def es_terminal(self):
        # Un estado es terminal si no hay monedas o si ninguno de los jugadores puede moverse
        if not self.monedas:
            return True
        verde_puede = self.saltos(self.pos_verde, self.pos_rojo)
        rojo_puede = self.saltos(self.pos_rojo, self.pos_verde)
        return not verde_puede and not rojo_puede


    def ganador(self):
        if self.pts_verde > self.pts_rojo:
            return "verde"
        elif self.pts_rojo > self.pts_verde:
            return "rojo"
        else:
            return None
    
    
