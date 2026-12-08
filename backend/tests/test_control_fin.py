from control_fin import ControlFin
from estado import Estado


def test_control_fin_detecta_repeticion():
    control = ControlFin()
    estado = Estado((0, 0), (7, 7), {(3, 3): 3}, 0, 0, "verde")

    assert control.revisar(estado) is None
    assert control.revisar(estado) is None
    assert control.revisar(estado) == "repeticion"


def test_control_fin_detecta_limite_de_turnos():
    control = ControlFin()

    estados = [
        Estado(
            (fila, 0),
            (7 - fila, 7),
            {(3, 3): 3},
            0,
            0,
            "verde",
        )
        for fila in range(101)
    ]

    motivo = None
    for estado in estados:
        motivo = control.revisar(estado)

    assert motivo == "limite_turnos"
