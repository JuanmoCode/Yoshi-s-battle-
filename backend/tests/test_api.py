from fastapi.testclient import TestClient

import api


client = TestClient(api.app)


def create_game(difficulty: str = "principiante") -> dict:
    response = client.post("/api/partidas", json={"dificultad": difficulty})
    assert response.status_code == 201
    return response.json()


def test_create_game_exposes_backend_state_and_legal_moves():
    game = create_game()
    state = game["estado"]

    assert game["dificultad"] == "principiante"
    assert state["turno"] == "verde"
    assert state["finalizada"] is False
    assert len(state["monedas"]) == 13
    assert state["movimientos_validos"]
    assert len(state["pos_verde"]) == 2
    assert len(state["pos_rojo"]) == 2

    moves = client.get(
        f"/api/partidas/{game['partida_id']}/movimientos-validos"
    )
    assert moves.status_code == 200
    assert moves.json()["movimientos"] == state["movimientos_validos"]


def test_machine_and_human_turns_update_state_and_last_move():
    game = create_game()
    partida_id = game["partida_id"]

    wrong_turn = client.post(
        f"/api/partidas/{partida_id}/movimientos",
        json={"destino": game["estado"]["movimientos_validos"][0]},
    )
    assert wrong_turn.status_code == 409

    machine = client.post(f"/api/partidas/{partida_id}/turno-maquina")
    assert machine.status_code == 200
    after_machine = machine.json()
    assert after_machine["estado"]["turno"] == "rojo"
    assert after_machine["ultima_jugada"]["jugador"] == "verde"

    human_destination = after_machine["estado"]["movimientos_validos"][0]
    human = client.post(
        f"/api/partidas/{partida_id}/movimientos",
        json={"destino": human_destination},
    )
    assert human.status_code == 200
    after_human = human.json()
    assert after_human["estado"]["turno"] == "verde"
    assert after_human["ultima_jugada"]["jugador"] == "rojo"
    assert after_human["ultima_jugada"]["destino"] == human_destination


def test_rejects_invalid_difficulty_and_illegal_move():
    invalid_difficulty = client.post(
        "/api/partidas",
        json={"dificultad": "imposible"},
    )
    assert invalid_difficulty.status_code == 422

    game = create_game()
    partida_id = game["partida_id"]
    machine = client.post(f"/api/partidas/{partida_id}/turno-maquina").json()
    illegal_move = client.post(
        f"/api/partidas/{partida_id}/movimientos",
        json={"destino": [0, 0]},
    )
    assert illegal_move.status_code == 422
    assert "válido" in illegal_move.json()["detail"]
    assert machine["estado"]["turno"] == "rojo"


def test_game_result_and_not_found_responses():
    game = create_game()
    partida_id = game["partida_id"]

    result = client.get(f"/api/partidas/{partida_id}/resultado")
    assert result.status_code == 200
    assert result.json()["finalizada"] is False
    assert result.json()["ganador"] is None

    missing = client.get("/api/partidas/no-existe")
    assert missing.status_code == 404


def test_cors_allows_local_vite_origin():
    response = client.options(
        "/api/partidas",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_cors_allows_production_frontend_preflight():
    response = client.options(
        "/api/partidas",
        headers={
            "Origin": "https://yoshi-s-battle-5mzf.vercel.app",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert response.status_code == 200
    assert (
        response.headers["access-control-allow-origin"]
        == "https://yoshi-s-battle-5mzf.vercel.app"
    )
