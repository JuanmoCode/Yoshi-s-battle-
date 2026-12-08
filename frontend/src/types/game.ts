export type Difficulty = 'principiante' | 'intermedio' | 'experto'
export type Player = 'verde' | 'rojo'
export type Coordinate = [number, number]

export interface Coin {
  posicion: Coordinate
  valor: number
}

export interface LastMove {
  jugador: Player
  origen: Coordinate
  destino: Coordinate
  moneda_recogida: number | null
  evaluacion: number | null
  nodos_visitados: number | null
}

export interface GameState {
  pos_verde: Coordinate
  pos_rojo: Coordinate
  monedas: Coin[]
  puntos_verde: number
  puntos_rojo: number
  turno: Player
  movimientos_validos: Coordinate[]
  finalizada: boolean
  ganador: Player | null
}

export interface GameResponse {
  partida_id: string
  dificultad: Difficulty
  estado: GameState
  ultima_jugada: LastMove | null
}

export interface LegalMovesResponse {
  partida_id: string
  turno: Player
  movimientos: Coordinate[]
}

export interface ResultResponse {
  partida_id: string
  finalizada: boolean
  ganador: Player | null
  puntos_verde: number
  puntos_rojo: number
}

export const DIFFICULTIES: Difficulty[] = [
  'principiante',
  'intermedio',
  'experto',
]

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  principiante: 'Principiante',
  intermedio: 'Intermedio',
  experto: 'Experto',
}
