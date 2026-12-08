import os
import threading
from dataclasses import dataclass, field
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from config import N, PROFUNDIDAD, ROJO, VERDE
from estado import Estado
from generador import generar_estado_inicial
from minimax import Contador, mejor_movimiento
from control_fin import ControlFin


Difficulty = Literal["principiante", "intermedio", "experto"]
Player = Literal["verde", "rojo"]
Coordinate = tuple[
    Annotated[int, Field(ge=0, le=N - 1)],
    Annotated[int, Field(ge=0, le=N - 1)],
]


class CreateGameRequest(BaseModel):
    dificultad: Difficulty = "principiante"


class MoveRequest(BaseModel):
    destino: Coordinate


class CoinResponse(BaseModel):
    posicion: Coordinate
    valor: int


class MoveResponse(BaseModel):
    jugador: Player
    origen: Coordinate
    destino: Coordinate
    moneda_recogida: int | None = None
    evaluacion: float | None = None
    nodos_visitados: int | None = None


class GameStateResponse(BaseModel):
    pos_verde: Coordinate
    pos_rojo: Coordinate
    monedas: list[CoinResponse]
    puntos_verde: int
    puntos_rojo: int
    turno: Player
    movimientos_validos: list[Coordinate]
    finalizada: bool
    ganador: Player | None


class GameResponse(BaseModel):
    partida_id: str
    dificultad: Difficulty
    estado: GameStateResponse
    ultima_jugada: MoveResponse | None = None


class LegalMovesResponse(BaseModel):
    partida_id: str
    turno: Player
    movimientos: list[Coordinate]


class ResultResponse(BaseModel):
    partida_id: str
    finalizada: bool
    ganador: Player | None
    puntos_verde: int
    puntos_rojo: int


@dataclass
class GameSession:
    estado: Estado
    dificultad: Difficulty
    lock: threading.RLock = field(default_factory=threading.RLock)
    ultima_jugada: MoveResponse | None = None
    control_fin: ControlFin = field(default_factory=ControlFin)
    motivo_corte: str | None = None


_partidas: dict[str, GameSession] = {}
_partidas_lock = threading.Lock()

_DEFAULT_CORS_ORIGINS = (
    "https://yoshi-s-battle-5mzf.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
)


def _cors_origins() -> list[str]:
    configured = os.getenv("CORS_ORIGINS", "")
    origins = (*_DEFAULT_CORS_ORIGINS, *configured.split(","))
    return list(
        dict.fromkeys(
            origin.strip().rstrip("/") for origin in origins if origin.strip()
        )
    )


app = FastAPI(
    title="Yoshi's Battle API",
    description="API del juego Yoshi's Battle. La lógica y el estado de cada partida se ejecutan en el backend.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


def _get_session(partida_id: str) -> GameSession:
    with _partidas_lock:
        partida = _partidas.get(partida_id)
    if partida is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No existe una partida con ese identificador.",
        )
    return partida


def _normalizar_turno(estado: Estado) -> Estado:
    if not estado.es_terminal() and not estado.movimientos_validos():
        return estado.pasar_turno()
    return estado


def _partida_terminada(partida: "GameSession") -> bool:
    return partida.estado.es_terminal() or partida.motivo_corte is not None


def _actualizar_control_fin(partida: "GameSession") -> None:
    if partida.estado.es_terminal():
        partida.motivo_corte = None
        return
    partida.motivo_corte = partida.control_fin.revisar(partida.estado)


def _game_response(partida_id: str, partida: GameSession) -> GameResponse:
    estado = partida.estado
    finalizada = _partida_terminada(partida)
    monedas = [
        CoinResponse(posicion=posicion, valor=valor)
        for posicion, valor in sorted(estado.monedas.items())
    ]
    movimientos = [] if finalizada else estado.movimientos_validos()

    return GameResponse(
        partida_id=partida_id,
        dificultad=partida.dificultad,
        estado=GameStateResponse(
            pos_verde=estado.pos_verde,
            pos_rojo=estado.pos_rojo,
            monedas=monedas,
            puntos_verde=estado.pts_verde,
            puntos_rojo=estado.pts_rojo,
            turno=estado.turno,
            movimientos_validos=movimientos,
            finalizada=finalizada,
            ganador=estado.ganador() if finalizada else None,
        ),
        ultima_jugada=partida.ultima_jugada,
    )


@app.get("/", tags=["información"])
def root() -> dict[str, str]:
    return {
        "nombre": "Yoshi's Battle API",
        "documentacion": "/docs",
        "salud": "/health",
    }


@app.get("/health", tags=["información"])
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post(
    "/api/partidas",
    response_model=GameResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["partidas"],
    summary="Crear una partida",
)
def crear_partida(request: CreateGameRequest) -> GameResponse:
    partida_id = str(uuid4())
    estado = _normalizar_turno(generar_estado_inicial())
    partida = GameSession(estado=estado, dificultad=request.dificultad)
    _actualizar_control_fin(partida)
    with _partidas_lock:
        _partidas[partida_id] = partida
    return _game_response(partida_id, partida)


@app.get(
    "/api/partidas/{partida_id}",
    response_model=GameResponse,
    tags=["partidas"],
    summary="Consultar el estado de una partida",
)
def consultar_partida(partida_id: str) -> GameResponse:
    partida = _get_session(partida_id)
    with partida.lock:
        return _game_response(partida_id, partida)


@app.get(
    "/api/partidas/{partida_id}/movimientos-validos",
    response_model=LegalMovesResponse,
    tags=["partidas"],
    summary="Consultar los movimientos legales del turno actual",
)
def consultar_movimientos(partida_id: str) -> LegalMovesResponse:
    partida = _get_session(partida_id)
    with partida.lock:
        movimientos = (
            [] if _partida_terminada(partida) else partida.estado.movimientos_validos()
        )
        return LegalMovesResponse(
            partida_id=partida_id,
            turno=partida.estado.turno,
            movimientos=movimientos,
        )


@app.post(
    "/api/partidas/{partida_id}/movimientos",
    response_model=GameResponse,
    tags=["partidas"],
    summary="Aplicar un movimiento del jugador humano",
)
def mover_jugador(partida_id: str, request: MoveRequest) -> GameResponse:
    partida = _get_session(partida_id)
    with partida.lock:
        estado = partida.estado
        if _partida_terminada(partida):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="La partida ya terminó.",
            )
        if estado.turno != ROJO:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No es el turno del jugador humano.",
            )
        if request.destino not in estado.movimientos_validos():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="El destino no es un movimiento válido.",
            )

        origen = estado.pos_rojo
        moneda_recogida = estado.monedas.get(request.destino)
        partida.estado = _normalizar_turno(estado.aplicar(request.destino))
        _actualizar_control_fin(partida)
        partida.ultima_jugada = MoveResponse(
            jugador=ROJO,
            origen=origen,
            destino=request.destino,
            moneda_recogida=moneda_recogida,
        )
        return _game_response(partida_id, partida)


@app.post(
    "/api/partidas/{partida_id}/turno-maquina",
    response_model=GameResponse,
    tags=["partidas"],
    summary="Ejecutar el turno de la máquina",
)
def turno_maquina(partida_id: str) -> GameResponse:
    partida = _get_session(partida_id)
    with partida.lock:
        estado = partida.estado
        if _partida_terminada(partida):
            return _game_response(partida_id, partida)
        if estado.turno != VERDE:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No es el turno de la máquina.",
            )

        movimientos = estado.movimientos_validos()
        if not movimientos:
            partida.estado = _normalizar_turno(estado)
            _actualizar_control_fin(partida)
            partida.ultima_jugada = None
            return _game_response(partida_id, partida)

        origen = estado.pos_verde
        contador = Contador()
        destino, evaluacion = mejor_movimiento(
            estado,
            PROFUNDIDAD[partida.dificultad],
            contador,
        )
        if destino is None:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="La máquina no pudo elegir un movimiento válido.",
            )

        moneda_recogida = estado.monedas.get(destino)
        partida.estado = _normalizar_turno(estado.aplicar(destino))
        _actualizar_control_fin(partida)
        partida.ultima_jugada = MoveResponse(
            jugador=VERDE,
            origen=origen,
            destino=destino,
            moneda_recogida=moneda_recogida,
            evaluacion=evaluacion,
            nodos_visitados=contador.nodos,
        )
        return _game_response(partida_id, partida)


@app.get(
    "/api/partidas/{partida_id}/resultado",
    response_model=ResultResponse,
    tags=["partidas"],
    summary="Consultar el resultado de una partida",
)
def consultar_resultado(partida_id: str) -> ResultResponse:
    partida = _get_session(partida_id)
    with partida.lock:
        estado = partida.estado
        finalizada = _partida_terminada(partida)
        return ResultResponse(
            partida_id=partida_id,
            finalizada=finalizada,
            ganador=estado.ganador() if finalizada else None,
            puntos_verde=estado.pts_verde,
            puntos_rojo=estado.pts_rojo,
        )
