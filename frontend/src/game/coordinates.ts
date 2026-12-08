import type { Coordinate } from '../types/game'

export function coordinateKey([row, column]: Coordinate): string {
  return `${row}:${column}`
}

export function sameCoordinate(
  first: Coordinate,
  second: Coordinate,
): boolean {
  return first[0] === second[0] && first[1] === second[1]
}
