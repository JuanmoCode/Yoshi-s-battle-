import Phaser from 'phaser'
import { GAME_ASSETS, YOSHI_SPRITES } from './assets'
import { coordinateKey, sameCoordinate } from './coordinates'
import {
  BOARD_SIZE,
  CHARACTER_SIZE_RATIO,
  CLOUD_SIZE_RATIO,
  calculateBoardLayout,
  cellCenter,
  characterPosition,
  jumpPosition,
  shadowPosition,
} from './layout'
import type { BoardLayout, Point } from './layout'
import type {
  Coordinate,
  GameResponse,
  GameState,
  LastMove,
  Player,
} from '../types/game'

const TURN_FRAME_RATE = 22
const JUMP_FRAME_RATE = 18
const JUMP_ARC_RATIO = 0.28

interface ActiveMove {
  move: LastMove
  progress: number
  shadow: Phaser.GameObjects.Ellipse
  sprite: Phaser.GameObjects.Sprite
}

export class BoardScene extends Phaser.Scene {
  private initialGame: GameResponse | null = null
  private response: GameResponse | null = null
  private layout: BoardLayout | null = null
  private platforms!: Phaser.GameObjects.Graphics
  private selectionMarker!: Phaser.GameObjects.Graphics
  private targets!: Phaser.GameObjects.Container
  private coins!: Phaser.GameObjects.Container
  private coinSprites = new Map<string, Phaser.GameObjects.Image>()
  private targetMarkers = new Map<string, Phaser.GameObjects.Graphics>()
  private targetSignature = ''
  private actors: Record<Player, Phaser.GameObjects.Sprite | null> = {
    verde: null,
    rojo: null,
  }
  private hitZones: Phaser.GameObjects.Zone[] = []
  private legalMoves = new Set<string>()
  private inputEnabled = false
  private selected = false
  private activeMove: ActiveMove | null = null
  private orientation: Record<Player, boolean> = {
    verde: true,
    rojo: false,
  }

  onReady: (() => void) | null = null
  onPlayerSelected: (() => void) | null = null
  onMoveSelected: ((destination: Coordinate) => void) | null = null

  constructor() {
    super({ key: 'BoardScene' })
  }

  preload(): void {
    this.load.image('coin-yellow', GAME_ASSETS.yellowCoin)
    this.load.image('coin-red', GAME_ASSETS.redCoin)
    for (const player of ['verde', 'rojo'] as const) {
      const sprite = YOSHI_SPRITES[player]
      this.load.spritesheet(`sheet-idle-${player}`, sprite.idle, {
        frameWidth: sprite.frameWidth,
        frameHeight: sprite.frameHeight,
      })
      this.load.spritesheet(`sheet-jump-${player}`, sprite.jump, {
        frameWidth: sprite.frameWidth,
        frameHeight: sprite.frameHeight,
      })
    }
  }

  create(): void {
    this.createAnimations()
    this.platforms = this.add.graphics().setDepth(1)
    this.selectionMarker = this.add.graphics().setDepth(2)
    this.targets = this.add.container(0, 0).setDepth(4)
    this.coins = this.add.container(0, 0).setDepth(6)
    this.scale.on(Phaser.Scale.Events.RESIZE, this.redraw, this)

    if (this.initialGame) this.initialize(this.initialGame)
    this.onReady?.()
  }

  setInitialGame(response: GameResponse): void {
    this.initialGame = response
  }

  initialize(response: GameResponse): void {
    this.response = response
    this.createActors(response.estado)
    this.redraw()
  }

  async applyServerGame(
    response: GameResponse,
    animate: boolean,
  ): Promise<void> {
    this.setHumanInputEnabled(false)
    this.clearLegalMoves()

    const move = response.ultima_jugada
    if (animate && move) {
      await this.animateMove(move)
      if (move.moneda_recogida !== null) {
        this.playCollectionEffect(move.destino)
      }
    }

    this.response = response
    this.redraw()
    if (response.estado.finalizada) this.playVictory()
  }

  setHumanInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled
  }

  showLegalMoves(moves: Coordinate[]): void {
    this.legalMoves = new Set(moves.map(coordinateKey))
    this.redrawTargets()
  }

  clearLegalMoves(): void {
    this.legalMoves.clear()
    this.redrawTargets()
    this.selected = false
    if (this.selectionMarker) this.selectionMarker.clear()
  }

  private createAnimations(): void {
    for (const player of ['verde', 'rojo'] as const) {
      const sprite = YOSHI_SPRITES[player]
      const lastFrame = sprite.columns * sprite.rows - 1
      this.anims.create({
        key: `giro-${player}`,
        frames: this.anims.generateFrameNumbers(`sheet-idle-${player}`, {
          start: 0,
          end: lastFrame,
        }),
        frameRate: TURN_FRAME_RATE,
        repeat: 0,
      })
      this.anims.create({
        key: `salto-${player}`,
        frames: this.anims.generateFrameNumbers(`sheet-jump-${player}`, {
          start: 0,
          end: lastFrame,
        }),
        frameRate: JUMP_FRAME_RATE,
        repeat: 0,
      })
      this.anims.create({
        key: `victoria-${player}`,
        frames: this.anims.generateFrameNumbers(`sheet-jump-${player}`, {
          start: sprite.columns * 2,
          end: lastFrame,
        }),
        frameRate: 7,
        repeat: 2,
      })
    }
  }

  private createActors(state: GameState): void {
    this.actors.verde = this.add
      .sprite(0, 0, 'sheet-idle-verde', 0)
      .setDepth(12)

    this.actors.rojo = this.add
      .sprite(0, 0, 'sheet-idle-rojo', 0)
      .setDepth(13)
      .setInteractive({ useHandCursor: true })

    for (const player of ['verde', 'rojo'] as const) {
      const sprite = this.actors[player]
      if (!sprite) continue
      this.setActorAnchor(sprite, player, 'idle', 0)
      sprite.on(
        Phaser.Animations.Events.ANIMATION_UPDATE,
        (
          _animation: Phaser.Animations.Animation,
          frame: Phaser.Animations.AnimationFrame,
        ) => {
          const action = sprite.texture.key === `sheet-jump-${player}`
            ? 'jump'
            : 'idle'
          this.setActorAnchor(sprite, player, action, Number(frame.textureFrame))
        },
      )
    }

    this.actors.rojo.on('pointerdown', () => {
      if (this.inputEnabled && this.response?.estado.turno === 'rojo') {
        this.selectHumanYoshi()
      }
    })

    this.positionActors(state)
  }

  private redraw = (): void => {
    if (!this.platforms || !this.response) return

    const previousLayout = this.layout
    this.layout = calculateBoardLayout(
      this.scale.gameSize.width,
      this.scale.gameSize.height,
    )
    const spacing = this.layout.spacing
    const layoutChanged =
      !previousLayout ||
      previousLayout.spacing !== this.layout.spacing ||
      previousLayout.originX !== this.layout.originX ||
      previousLayout.originY !== this.layout.originY

    if (layoutChanged) this.destroyHitZones()
    this.platforms.clear()

    const coinPositions = new Map(
      this.response.estado.monedas.map((coin) => [
        coordinateKey(coin.posicion),
        coin.valor,
      ]),
    )

    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let column = 0; column < BOARD_SIZE; column += 1) {
        const position: Coordinate = [row, column]
        const point = cellCenter(this.layout, position)
        const coinValue = coinPositions.get(coordinateKey(position))
        this.drawCloudPlatform(
          point.x,
          point.y,
          spacing * CLOUD_SIZE_RATIO,
          coinValue === 3,
        )
        if (layoutChanged) {
          this.createHitZone(position, point.x, point.y, spacing)
        }
      }
    }

    this.syncCoins(this.response.estado.monedas)

    if (this.activeMove) {
      this.positionActiveMove(this.activeMove)
    } else {
      this.positionActors(this.response.estado)
    }
    this.drawSelectionMarker()
    this.redrawTargets()
  }

  private drawCloudPlatform(
    x: number,
    y: number,
    size: number,
    special: boolean,
  ): void {
    const g = this.platforms
    const base = special ? 0xf6fff0 : 0xffffff
    const puff = size * 0.21

    g.fillStyle(0x23567b, 0.21)
    g.fillEllipse(x, y + size * 0.14, size * 0.92, size * 0.34)

    g.fillStyle(special ? 0x7bdac4 : 0x91cfe2, 1)
    g.fillEllipse(x, y + size * 0.08, size * 0.94, size * 0.38)

    g.fillStyle(base, 1)
    g.fillCircle(x - size * 0.22, y - size * 0.04, puff)
    g.fillCircle(x, y - size * 0.13, puff * 1.15)
    g.fillCircle(x + size * 0.22, y - size * 0.03, puff)
    g.fillEllipse(x, y + size * 0.015, size * 0.71, size * 0.3)

    g.lineStyle(1.5, special ? 0x67bfae : 0x8dbdce, 0.72)
    g.strokeEllipse(x, y + size * 0.015, size * 0.71, size * 0.3)
    g.lineStyle(1.2, 0xffffff, 0.82)
    g.beginPath()
    g.moveTo(x - size * 0.17, y - size * 0.16)
    g.lineTo(x - size * 0.05, y - size * 0.2)
    g.strokePath()
  }

  private drawCoin(position: Coordinate, value: number): void {
    if (!this.layout) return
    const point = cellCenter(this.layout, position)
    const size = this.layout.spacing
    const key = coordinateKey(position)
    const textureKey = value === 3 ? 'coin-red' : 'coin-yellow'
    const source = this.textures.get(textureKey).getSourceImage()
    const coinScale = (size * 0.42) / Math.max(source.width, source.height)
    let coin = this.coinSprites.get(key)
    if (!coin) {
      coin = this.add.image(0, 0, textureKey).setDepth(8)
      this.coins.add(coin)
      this.coinSprites.set(key, coin)
    } else if (coin.texture.key !== textureKey) {
      coin.setTexture(textureKey)
    }
    coin.setPosition(point.x, point.y - size * 0.28)
    coin.setScale(coinScale)
  }

  private syncCoins(
    coins: GameState['monedas'],
  ): void {
    const currentPositions = new Set(
      coins.map((coin) => coordinateKey(coin.posicion)),
    )
    for (const [key, sprite] of this.coinSprites) {
      if (currentPositions.has(key)) continue
      sprite.destroy()
      this.coinSprites.delete(key)
    }
    for (const coin of coins) this.drawCoin(coin.posicion, coin.valor)
  }

  private createHitZone(
    position: Coordinate,
    x: number,
    y: number,
    spacing: number,
  ): void {
    const zone = this.add
      .zone(x, y, spacing * 0.83, spacing * 0.83)
      .setOrigin(0.5)
      .setDepth(3)
      .setInteractive({ useHandCursor: true })

    zone.on('pointerdown', () => this.handleBoardCell(position))
    this.hitZones.push(zone)
  }

  private handleBoardCell(position: Coordinate): void {
    if (!this.inputEnabled || this.response?.estado.turno !== 'rojo') return

    if (this.legalMoves.has(coordinateKey(position))) {
      this.setHumanInputEnabled(false)
      this.clearLegalMoves()
      this.onMoveSelected?.(position)
      return
    }

    if (sameCoordinate(position, this.response.estado.pos_rojo)) {
      this.selectHumanYoshi()
    }
  }

  private selectHumanYoshi(): void {
    if (!this.inputEnabled || this.response?.estado.turno !== 'rojo') return
    this.selected = true
    this.drawSelectionMarker()
    this.onPlayerSelected?.()
  }

  private drawSelectionMarker(): void {
    if (!this.selectionMarker || !this.layout || !this.response) return
    this.selectionMarker.clear()
    if (!this.selected) return
    const point = cellCenter(this.layout, this.response.estado.pos_rojo)
    this.selectionMarker.lineStyle(2, 0xfff08a, 0.9)
    this.selectionMarker.strokeCircle(
      point.x,
      point.y,
      this.layout.spacing * 0.5,
    )
  }

  private redrawTargets(): void {
    if (!this.targets || !this.layout || !this.response) return
    const keys = [...this.legalMoves].sort()
    const signature = keys.join('|')
    if (signature !== this.targetSignature) {
      for (const [key, marker] of this.targetMarkers) {
        if (this.legalMoves.has(key)) continue
        this.tweens.killTweensOf(marker)
        marker.destroy()
        this.targetMarkers.delete(key)
      }
      for (const key of keys) {
        if (this.targetMarkers.has(key)) continue
        const marker = this.add.graphics()
        this.targets.add(marker)
        this.targetMarkers.set(key, marker)
        this.tweens.add({
          targets: marker,
          scaleX: 1.035,
          scaleY: 1.035,
          alpha: 0.82,
          duration: 1100,
          ease: 'Sine.easeInOut',
          yoyo: true,
          repeat: -1,
        })
      }
      this.targetSignature = signature
    }

    for (const key of keys) {
      const [row, column] = key.split(':').map(Number)
      const position: Coordinate = [row, column]
      const center = cellCenter(this.layout, position)
      const size = this.layout.spacing * CLOUD_SIZE_RATIO
      const marker = this.targetMarkers.get(key)
      if (!marker) continue
      marker.setPosition(center.x, center.y)
      marker.clear()
      marker.fillStyle(0x24e66b, 0.2)
      marker.fillEllipse(0, size * 0.08, size * 0.94, size * 0.38)
      marker.lineStyle(Math.max(3, this.layout.spacing * 0.1), 0x4cff79, 0.16)
      marker.strokeEllipse(0, size * 0.08, size * 0.94, size * 0.38)
      marker.lineStyle(Math.max(4, this.layout.spacing * 0.052), 0x28ff6a, 0.78)
      marker.strokeEllipse(0, size * 0.08, size * 0.94, size * 0.38)
      marker.lineStyle(
        Math.max(1.5, this.layout.spacing * 0.018),
        0xd5ff7a,
        0.98,
      )
      marker.strokeEllipse(0, size * 0.08, size * 0.94, size * 0.38)
    }
  }

  private positionActors(state: GameState): void {
    if (!this.layout) return
    for (const player of ['verde', 'rojo'] as const) {
      const sprite = this.actors[player]
      if (!sprite) continue
      const coordinate =
        player === 'verde' ? state.pos_verde : state.pos_rojo
      const point = characterPosition(this.layout, coordinate)
      const size = this.layout.spacing * CHARACTER_SIZE_RATIO
      sprite.setPosition(point.x, point.y)
      sprite.setDisplaySize(size, size)
      this.setActorAnchor(sprite, player, 'idle', 0)
      sprite.setFlipX(!this.orientation[player])
      sprite.setDepth(12 + coordinate[0])
    }
  }

  private async animateMove(move: LastMove): Promise<void> {
    if (!this.layout) return
    const sprite = this.actors[move.jugador]
    if (!sprite) return

    const spacing = this.layout.spacing
    const columnDelta = move.destino[1] - move.origen[1]
    const support = characterPosition(this.layout, move.origen)
    const shadow = this.add
      .ellipse(
        support.x,
        support.y,
        spacing * 0.48,
        spacing * 0.16,
        0x244a62,
        0.32,
      )
      .setDepth(10)
    this.activeMove = { move, progress: 0, shadow, sprite }
    this.positionActiveMove(this.activeMove)
    sprite.setDepth(30)

    if (columnDelta !== 0) {
      const facesRight = columnDelta > 0
      if (this.orientation[move.jugador] !== facesRight) {
        await this.playAnimationOnce(sprite, `giro-${move.jugador}`)
        this.orientation[move.jugador] = facesRight
        sprite.setTexture(`sheet-idle-${move.jugador}`, 0)
        this.setActorAnchor(sprite, move.jugador, 'idle', 0)
      }
    }

    sprite.setFlipX(!this.orientation[move.jugador])
    const jumpAnimation = this.anims.get(`salto-${move.jugador}`)
    const frameDuration = 1000 / jumpAnimation.frameRate
    await this.tweenPromise({
      targets: sprite,
      scaleX: sprite.scaleX * 1.07,
      scaleY: sprite.scaleY * 0.93,
      duration: frameDuration,
      ease: 'Sine.easeInOut',
      yoyo: true,
    })

    await Promise.all([
      this.playAnimationOnce(sprite, `salto-${move.jugador}`),
      this.tweenPromise({
        targets: { progress: 0 },
        progress: 1,
        duration: jumpAnimation.duration,
        ease: 'Sine.easeInOut',
        onUpdate: (tween) => {
          const target = tween.targets[0] as { progress: number }
          if (!this.activeMove) return
          this.activeMove.progress = target.progress
          this.positionActiveMove(this.activeMove)
        },
      }),
    ])

    const destination = characterPosition(this.layout, move.destino)
    sprite.setPosition(destination.x, destination.y)
    sprite.setDisplaySize(
      this.layout.spacing * CHARACTER_SIZE_RATIO,
      this.layout.spacing * CHARACTER_SIZE_RATIO,
    )
    sprite.setTexture(`sheet-idle-${move.jugador}`, 0)
    this.setActorAnchor(sprite, move.jugador, 'idle', 0)
    sprite.setFlipX(!this.orientation[move.jugador])
    shadow.destroy()
    this.activeMove = null
    this.playLandingEffect(destination)
  }

  private positionActiveMove(active: ActiveMove): void {
    if (!this.layout) return
    const start = characterPosition(this.layout, active.move.origen)
    const end = characterPosition(this.layout, active.move.destino)
    const position = jumpPosition(start, end, active.progress, JUMP_ARC_RATIO)
    const shadowStart = shadowPosition(this.layout, active.move.origen)
    const shadowEnd = shadowPosition(this.layout, active.move.destino)
    const projectedShadow = jumpPosition(shadowStart, shadowEnd, active.progress, 0)
    const apex = Math.sin(active.progress * Math.PI)

    active.sprite.setPosition(position.x, position.y)
    active.sprite.setDisplaySize(
      this.layout.spacing * CHARACTER_SIZE_RATIO,
      this.layout.spacing * CHARACTER_SIZE_RATIO,
    )
    active.shadow.setPosition(projectedShadow.x, projectedShadow.y)
    active.shadow.setScale(1 - apex * 0.3)
    active.shadow.setAlpha(0.32 - apex * 0.19)
  }

  private playAnimationOnce(
    sprite: Phaser.GameObjects.Sprite,
    key: string,
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => resolve())
      sprite.play(key)
    })
  }

  private setActorAnchor(
    sprite: Phaser.GameObjects.Sprite,
    player: Player,
    action: 'idle' | 'jump',
    frameIndex: number,
  ): void {
    const config = YOSHI_SPRITES[player]
    const anchorFrames =
      action === 'jump' ? config.jumpFrameAnchors : config.idleFrameAnchors
    const anchor = anchorFrames[frameIndex] ?? anchorFrames[0]
    sprite.setOrigin(
      anchor.x / config.frameWidth,
      anchor.y / config.frameHeight,
    )
  }

  private tweenPromise(
    config: Phaser.Types.Tweens.TweenBuilderConfig,
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      this.tweens.add({ ...config, onComplete: () => resolve() })
    })
  }

  private playLandingEffect(point: Point): void {
    const ring = this.add
      .ellipse(
        point.x,
        point.y,
        this.layout!.spacing * 0.1,
        this.layout!.spacing * 0.05,
      )
      .setStrokeStyle(2, 0xffffff, 0.8)
      .setDepth(26)
    this.tweens.add({
      targets: ring,
      scaleX: 4,
      scaleY: 3,
      alpha: 0,
      duration: 220,
      onComplete: () => ring.destroy(),
    })
  }

  private playCollectionEffect(position: Coordinate): void {
    if (!this.layout) return
    const point = cellCenter(this.layout, position)
    const colors = [0xfff08a, 0xffffff, 0xffc72d, 0x84f2cc]
    for (let index = 0; index < 8; index += 1) {
      const angle = (Math.PI * 2 * index) / 8
      const distance = this.layout!.spacing * (0.25 + (index % 2) * 0.12)
      const sparkle = this.add
        .rectangle(point.x, point.y, 5, 5, colors[index % colors.length])
        .setRotation(angle)
        .setDepth(28)
      this.tweens.add({
        targets: sparkle,
        x: point.x + Math.cos(angle) * distance,
        y: point.y + Math.sin(angle) * distance,
        scale: 0.15,
        alpha: 0,
        duration: 340,
        ease: 'Quad.easeOut',
        onComplete: () => sparkle.destroy(),
      })
    }
  }

  private playVictory(): void {
    const winner = this.response?.estado.ganador
    if (!winner) return
    this.actors[winner]?.play(`victoria-${winner}`, true)
  }

  private destroyHitZones(): void {
    for (const zone of this.hitZones) zone.destroy()
    this.hitZones = []
  }
}
