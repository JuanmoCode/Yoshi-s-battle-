import type {
  Coordinate,
  Difficulty,
  GameResponse,
  LegalMovesResponse,
  Player,
  ResultResponse,
} from '../types/game'

const REQUEST_TIMEOUT_MS = 90_000
let warmUpPromise: Promise<void> | null = null

class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function apiBaseUrl(): string {
  const configuredUrl = import.meta.env.VITE_API_URL?.trim()
  if (configuredUrl) return configuredUrl.replace(/\/+$/, '')
  if (import.meta.env.DEV) return 'http://localhost:8000'
  throw new Error('Falta configurar VITE_API_URL con la URL del backend.')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isCoordinate(value: unknown): value is Coordinate {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((part) => Number.isInteger(part) && part >= 0 && part < 8)
  )
}

function isPlayer(value: unknown): value is Player {
  return value === 'verde' || value === 'rojo'
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value))
}

function isGameResponse(value: unknown): value is GameResponse {
  if (!isRecord(value) || !isRecord(value.estado)) return false
  const state = value.estado
  const move = value.ultima_jugada
  const validMove =
    move === null ||
    (isRecord(move) &&
      isPlayer(move.jugador) &&
      isCoordinate(move.origen) &&
      isCoordinate(move.destino) &&
      isNullableNumber(move.moneda_recogida) &&
      isNullableNumber(move.evaluacion) &&
      (move.nodos_visitados === null ||
        (typeof move.nodos_visitados === 'number' &&
          Number.isInteger(move.nodos_visitados))))

  return (
    typeof value.partida_id === 'string' &&
    (value.dificultad === 'principiante' ||
      value.dificultad === 'intermedio' ||
      value.dificultad === 'experto') &&
    isCoordinate(state.pos_verde) &&
    isCoordinate(state.pos_rojo) &&
    Array.isArray(state.monedas) &&
    state.monedas.every(
      (coin) =>
        isRecord(coin) &&
        isCoordinate(coin.posicion) &&
        typeof coin.valor === 'number' &&
        Number.isFinite(coin.valor),
    ) &&
    typeof state.puntos_verde === 'number' &&
    typeof state.puntos_rojo === 'number' &&
    isPlayer(state.turno) &&
    Array.isArray(state.movimientos_validos) &&
    state.movimientos_validos.every(isCoordinate) &&
    typeof state.finalizada === 'boolean' &&
    (state.ganador === null || isPlayer(state.ganador)) &&
    validMove
  )
}

function isLegalMovesResponse(value: unknown): value is LegalMovesResponse {
  return (
    isRecord(value) &&
    typeof value.partida_id === 'string' &&
    isPlayer(value.turno) &&
    Array.isArray(value.movimientos) &&
    value.movimientos.every(isCoordinate)
  )
}

function isResultResponse(value: unknown): value is ResultResponse {
  return (
    isRecord(value) &&
    typeof value.partida_id === 'string' &&
    typeof value.finalizada === 'boolean' &&
    (value.ganador === null || isPlayer(value.ganador)) &&
    typeof value.puntos_verde === 'number' &&
    typeof value.puntos_rojo === 'number'
  )
}

function detailMessage(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined
  const detail = payload.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map((item) =>
        isRecord(item) && typeof item.msg === 'string' ? item.msg : '',
      )
      .filter(Boolean)
      .join('. ')
  }
  return undefined
}

export function warmUpBackend(): Promise<void> {
  if (warmUpPromise) return warmUpPromise

  warmUpPromise = request('/health')
    .then((payload) => {
      if (!isRecord(payload) || payload.status !== 'ok') {
        throw new Error('El backend no respondió correctamente a la comprobación de salud.')
      }
    })
    .catch((error: unknown) => {
      warmUpPromise = null
      throw error
    })

  return warmUpPromise
}

async function request(path: string, init: RequestInit = {}): Promise<unknown> {
  const controller = new AbortController()
  const timeout = window.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS,
  )
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')

  let response: Response
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    })
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('El backend tardó demasiado en responder. Inténtalo otra vez.')
    }
    if (error instanceof Error) {
      throw new Error(`No se pudo conectar con el backend: ${error.message}`)
    }
    throw new Error('No se pudo conectar con el backend.')
  } finally {
    window.clearTimeout(timeout)
  }

  const responseText = await response.text()
  let payload: unknown = null
  if (responseText) {
    try {
      payload = JSON.parse(responseText) as unknown
    } catch {
      if (response.ok) {
        throw new Error('El backend devolvió una respuesta JSON inválida.')
      }
      payload = responseText
    }
  }

  if (!response.ok) {
    const message =
      detailMessage(payload) ??
      (typeof payload === 'string' ? payload : `Error HTTP ${response.status}`)
    throw new ApiError(message, response.status)
  }
  if (payload === null) {
    throw new Error('El backend devolvió una respuesta vacía.')
  }
  return payload
}

function parseGameResponse(payload: unknown): GameResponse {
  if (!isGameResponse(payload)) {
    throw new Error('El backend devolvió un estado de partida con formato inválido.')
  }
  return payload
}

export async function createGame(
  difficulty: Difficulty,
): Promise<GameResponse> {
  const payload = await request('/api/partidas', {
    method: 'POST',
    body: JSON.stringify({ dificultad: difficulty }),
  })
  return parseGameResponse(payload)
}

export async function getGameState(
  gameId: string,
): Promise<GameResponse> {
  return parseGameResponse(await request(`/api/partidas/${gameId}`))
}

export async function getLegalMoves(
  gameId: string,
): Promise<LegalMovesResponse> {
  const payload = await request(
    `/api/partidas/${gameId}/movimientos-validos`,
  )
  if (!isLegalMovesResponse(payload)) {
    throw new Error('El backend devolvió movimientos con formato inválido.')
  }
  return payload
}

export async function submitHumanMove(
  gameId: string,
  destination: Coordinate,
): Promise<GameResponse> {
  const payload = await request(`/api/partidas/${gameId}/movimientos`, {
    method: 'POST',
    body: JSON.stringify({ destino: destination }),
  })
  return parseGameResponse(payload)
}

export async function takeMachineTurn(
  gameId: string,
): Promise<GameResponse> {
  return parseGameResponse(
    await request(`/api/partidas/${gameId}/turno-maquina`, {
      method: 'POST',
    }),
  )
}

export async function getGameResult(
  gameId: string,
): Promise<ResultResponse> {
  const payload = await request(`/api/partidas/${gameId}/resultado`)
  if (!isResultResponse(payload)) {
    throw new Error('El backend devolvió un resultado con formato inválido.')
  }
  return payload
}
