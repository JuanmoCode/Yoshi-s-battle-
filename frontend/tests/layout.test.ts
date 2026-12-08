import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { YOSHI_SPRITES } from '../src/game/assets.ts'
import {
  BOARD_BOTTOM_EXTENT,
  BOARD_HORIZONTAL_EXTENT,
  BOARD_SIZE,
  BOARD_TOP_EXTENT,
  calculateBoardLayout,
  cellCenter,
  characterPosition,
  cloudSupportPoint,
  jumpPosition,
  shadowPosition,
} from '../src/game/layout.ts'

test('board bounds stay inside desktop and mobile stage viewports', () => {
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [640, 360],
    [390, 844],
    [320, 320],
  ]) {
    const layout = calculateBoardLayout(width, height)
    const left = layout.originX - BOARD_HORIZONTAL_EXTENT * layout.spacing
    const right =
      layout.originX +
      (BOARD_SIZE - 1 + BOARD_HORIZONTAL_EXTENT) * layout.spacing
    const top = layout.originY - BOARD_TOP_EXTENT * layout.spacing
    const bottom =
      layout.originY +
      (BOARD_SIZE - 1 + BOARD_BOTTOM_EXTENT) * layout.spacing

    assert.ok(left >= 12 - 1e-6, `${width}x${height} left edge`)
    assert.ok(right <= width - 12 + 1e-6, `${width}x${height} right edge`)
    assert.ok(top >= 12 - 1e-6, `${width}x${height} top edge`)
    assert.ok(bottom <= height - 12 + 1e-6, `${width}x${height} bottom edge`)
    assert.ok(Math.abs((left + right) / 2 - width / 2) < 1e-6)
    assert.ok(Math.abs((top + bottom) / 2 - height / 2) < 1e-6)
  }
})

test('characters and shadows share the cloud support point', () => {
  const layout = calculateBoardLayout(390, 844)
  const support = cloudSupportPoint(layout, [3, 5])
  assert.deepEqual(characterPosition(layout, [3, 5]), support)
  assert.deepEqual(shadowPosition(layout, [3, 5]), support)
  assert.ok(
    Math.abs(
      support.y -
        cellCenter(layout, [3, 5]).y -
        layout.spacing * 0.84 * 0.015,
    ) < 1e-10,
  )
})

test('jump trajectory starts and lands exactly on support points', () => {
  const layout = calculateBoardLayout(1024, 768)
  const start = characterPosition(layout, [0, 0])
  const end = characterPosition(layout, [5, 6])
  assert.deepEqual(jumpPosition(start, end, 0, 0.28), start)
  assert.deepEqual(jumpPosition(start, end, 1, 0.28), end)
  assert.ok(jumpPosition(start, end, 0.5, 0.28).y < (start.y + end.y) / 2)
})

test('Yoshi frame metadata matches the dimensions of each source PNG', () => {
  for (const player of ['verde', 'rojo'] as const) {
    const sprite = YOSHI_SPRITES[player]
    for (const [sheet, anchors] of [
      [sprite.idle, sprite.idleFrameAnchors],
      [sprite.jump, sprite.jumpFrameAnchors],
    ] as const) {
      const png = readFileSync(new URL(`../public${sheet}`, import.meta.url))
      assert.equal(png.toString('ascii', 1, 4), 'PNG')
      assert.equal(png.readUInt32BE(16), sprite.columns * sprite.frameWidth)
      assert.equal(png.readUInt32BE(20), sprite.rows * sprite.frameHeight)
      assert.equal(anchors.length, sprite.columns * sprite.rows)
      for (const anchor of anchors) {
        assert.ok(anchor.x >= 0 && anchor.x <= sprite.frameWidth)
        assert.ok(anchor.y >= 0 && anchor.y <= sprite.frameHeight)
      }
    }
  }
})
