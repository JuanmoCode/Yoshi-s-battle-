# Yoshi's Battle

Juego por turnos de Yoshis y monedas. Las reglas, los movimientos legales, el
marcador y la IA se ejecutan en Python; `api.py` los expone para que un futuro
frontend React, TypeScript, Vite y Phaser pueda consumirlos.

## Ejecutar localmente

Requiere Python 3.12 o posterior. Los comandos se ejecutan desde `backend/`:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn api:app --reload
```

La API estará en `http://localhost:8000`. La documentación interactiva de
FastAPI está en `/docs` y el estado de salud en `/health`.

Ejecuta las pruebas con:

```bash
pytest
```

## Contrato HTTP

Las coordenadas se representan como `[fila, columna]`, con índices de `0` a
`7`. Las posiciones y puntuaciones devueltas por la API son la fuente de verdad;
el cliente solo debe renderizar el estado recibido.

| Método | Ruta | Uso |
| --- | --- | --- |
| `POST` | `/api/partidas` | Crear partida. Cuerpo: `{"dificultad":"principiante"}`. |
| `GET` | `/api/partidas/{id}` | Obtener estado, monedas, turno, jugadas legales y última jugada. |
| `GET` | `/api/partidas/{id}/movimientos-validos` | Obtener las jugadas permitidas para el turno actual. |
| `POST` | `/api/partidas/{id}/turno-maquina` | Ejecutar el movimiento de la máquina cuando juega Verde. |
| `POST` | `/api/partidas/{id}/movimientos` | Enviar una jugada humana. Cuerpo: `{"destino":[fila,columna]}`. |
| `GET` | `/api/partidas/{id}/resultado` | Consultar finalización, ganador y puntuaciones. |

Una partida comienza con Verde (la máquina). Después de crearla, el frontend
debe llamar a `turno-maquina` para obtener y animar la primera jugada. Tras cada
jugada humana, la respuesta devuelve el nuevo estado; si el turno resultante es
Verde, el frontend solicita su movimiento con el mismo endpoint de máquina.
`ultima_jugada` informa el origen, destino, jugador, moneda recogida y, para la
máquina, evaluación y nodos visitados.

La API responde `404` para identificadores inexistentes, `409` si se intenta
jugar fuera de turno o después del final, y `422` para entradas inválidas o
movimientos ilegales. La documentación OpenAPI generada está en `/openapi.json`.

Las partidas se guardan en memoria del proceso y no sobreviven a un reinicio o
redespliegue. Esta primera versión está pensada para partidas de una sola
sesión; no escala a varias instancias de API ni proporciona persistencia.

## Desplegar el backend en Render

El repositorio incluye `render.yaml` como Blueprint:

1. Crea un Blueprint nuevo en Render y selecciona este repositorio.
2. Render instalará `requirements.txt`, arrancará `uvicorn api:app` y usará
   `/health` para comprobar el servicio.
3. Configura la variable `CORS_ORIGINS` con los orígenes permitidos del
   frontend, separados por comas y sin rutas, por ejemplo:
   `https://yoshis-battle.vercel.app`.
4. Espera a que el despliegue termine y comprueba la URL de `/health` y `/docs`.

Por defecto, la API permite `https://yoshi-s-battle-5mzf.vercel.app` y, en
desarrollo local, `http://localhost:5173` y `http://127.0.0.1:5173`. La variable
`CORS_ORIGINS` agrega otros orígenes permitidos, separados por comas. `.env.example`
sirve como referencia para configurar esa variable en Render; no se necesita
dotenv en producción.

## Preparación del frontend en Vercel

El frontend aún no está creado. Al añadirlo, configura el proyecto de Vercel
para usar su directorio raíz y define `VITE_API_URL` con la URL base de Render,
por ejemplo `https://yoshis-battle-api.onrender.com`. Usa esa variable en la
capa de servicios del frontend en lugar de fijar una URL local.

Añade el dominio de producción de Vercel a `CORS_ORIGINS` en Render. Para
despliegues preview, agrega también los orígenes preview necesarios. Los assets
del juego se sirven desde `frontend/public/assets/` en el build estático de
Vite; no son necesarios para ejecutar la API.
