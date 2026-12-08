import type { Coordinate } from '../types/game.ts'

export const BOARD_SIZE = 8
export const CLOUD_SIZE_RATIO = 0.84
export const CHARACTER_SIZE_RATIO = 0.78

const MAX_CELL_SPACING = 88
const SAFE_MARGIN = 12
const CLOUD_SURFACE_Y_RATIO = 0.015
export const BOARD_HORIZONTAL_EXTENT = Math.max(
  CLOUD_SIZE_RATIO * 0.94 / 2,
  CHARACTER_SIZE_RATIO / 2,
)
export const BOARD_TOP_EXTENT =
  CHARACTER_SIZE_RATIO + CLOUD_SIZE_RATIO * CLOUD_SURFACE_Y_RATIO
export const BOARD_BOTTOM_EXTENT =
  CLOUD_SIZE_RATIO * 0.27 + CLOUD_SIZE_RATIO * CLOUD_SURFACE_Y_RATIO

export interface Point {
  x: number
  y: number
}

export interface BoardLayout {
  spacing: number
  originX: number
  originY: number
}

export function calculateBoardLayout(
  width: number,
  height: number,
): BoardLayout {
  const availableWidth = Math.max(0, width - SAFE_MARGIN * 2)
  const availableHeight = Math.max(0, height - SAFE_MARGIN * 2)
  const horizontalCells = BOARD_SIZE - 1 + BOARD_HORIZONTAL_EXTENT * 2
  const verticalCells = BOARD_SIZE - 1 + BOARD_TOP_EXTENT + BOARD_BOTTOM_EXTENT
  const spacing = Math.max(
    0,
    Math.min(
      MAX_CELL_SPACING,
      availableWidth / horizontalCells,
      availableHeight / verticalCells,
    ),
  )

  const occupiedWidth = horizontalCells * spacing
  const occupiedHeight = verticalCells * spacing
  const left = SAFE_MARGIN + (availableWidth - occupiedWidth) / 2
  const top = SAFE_MARGIN + (availableHeight - occupiedHeight) / 2

  return {
    spacing,
    originX: left + BOARD_HORIZONTAL_EXTENT * spacing,
    originY: top + BOARD_TOP_EXTENT * spacing,
  }
}

export function cellCenter(
  layout: BoardLayout,
  [row, column]: Coordinate,
): Point {
  return {
    x: layout.originX + column * layout.spacing,
    y: layout.originY + row * layout.spacing,
  }
}

export function cloudSupportPoint(
  layout: BoardLayout,
  coordinate: Coordinate,
): Point {
  const center = cellCenter(layout, coordinate)
  return {
    x: center.x,
    y: center.y + CLOUD_SIZE_RATIO * CLOUD_SURFACE_Y_RATIO * layout.spacing,
  }
}

export function characterPosition(
  layout: BoardLayout,
  coordinate: Coordinate,
): Point {
  return cloudSupportPoint(layout, coordinate)
}

export function shadowPosition(
  layout: BoardLayout,
  coordinate: Coordinate,
): Point {
  return cloudSupportPoint(layout, coordinate)
}

export function jumpPosition(
  start: Point,
  end: Point,
  progress: number,
  arcRatio: number,
): Point {
  const amount = Math.max(0, Math.min(1, progress))
  const distance = Math.hypot(end.x - start.x, end.y - start.y)
  return {
    x: start.x + (end.x - start.x) * amount,
    y:
      start.y +
      (end.y - start.y) * amount -
      Math.sin(amount * Math.PI) * distance * arcRatio,
  }
}
