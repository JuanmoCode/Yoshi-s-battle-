from collections import Counter

from config import MAX_TURNOS, MAX_REPETICIONES


class ControlFin:
    def __init__(self):
        self.vistos = Counter()
        self.turnos = 0

    def revisar(self, estado):
        """Registra el estado. Devuelve el motivo de corte o None."""
        clave = (estado.pos_verde, estado.pos_rojo,
                 frozenset(estado.monedas.items()), estado.turno,
                 estado.pts_verde, estado.pts_rojo)
        self.vistos[clave] += 1

        if self.vistos[clave] >= MAX_REPETICIONES:
            return "repeticion"
        if self.turnos >= MAX_TURNOS:
            return "limite_turnos"

        self.turnos += 1
        return None