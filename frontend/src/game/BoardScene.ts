import Phaser from 'phaser'
import { GAME_ASSETS, SPRITE_FRAME_SIZE } from './assets'
import { coordinateKey, sameCoordinate } from './coordinates'
import type {
  Coordinate,
  GameResponse,
  GameState,
  LastMove,
  Player,
} from '../types/game'

const BOARD_SIZE = 8
const SPRITE_SIZE_RATIO = 0.78

interface BoardLayout {
  spacing: number
  originX: number
  originY: number
}

export class BoardScene extends Phaser.Scene {
  private initialGame: GameResponse | null = null
  private response: GameResponse | null = null
  private layout: BoardLayout | null = null
  private platforms!: Phaser.GameObjects.Graphics
  private targets!: Phaser.GameObjects.Container
  private coins!: Phaser.GameObjects.Container
  private actors: Record<Player, Phaser.GameObjects.Sprite | null> = {
    verde: null,
    rojo: null,
  }
  private hitZones: Phaser.GameObjects.Zone[] = []
  private legalMoves = new Set<string>()
  private inputEnabled = false
  private selected = false
  private moveAnimationActive = false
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
    this.load.spritesheet('green-idle', GAME_ASSETS.greenIdle, {
      frameWidth: SPRITE_FRAME_SIZE,
      frameHeight: SPRITE_FRAME_SIZE,
    })
    this.load.spritesheet('green-jump', GAME_ASSETS.greenJump, {
      frameWidth: SPRITE_FRAME_SIZE,
      frameHeight: SPRITE_FRAME_SIZE,
    })
    this.load.spritesheet('red-idle', GAME_ASSETS.redIdle, {
      frameWidth: SPRITE_FRAME_SIZE,
      frameHeight: SPRITE_FRAME_SIZE,
    })
    this.load.spritesheet('red-jump', GAME_ASSETS.redJump, {
      frameWidth: SPRITE_FRAME_SIZE,
      frameHeight: SPRITE_FRAME_SIZE,
    })
  }

  create(): void {
    this.createAnimations()
    this.platforms = this.add.graphics().setDepth(1)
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
    if (this.targets) this.targets.removeAll(true)
    this.selected = false
    if (this.platforms && this.response) this.redraw()
  }

  private createAnimations(): void {
    this.anims.create({
      key: 'idle-verde',
      frames: this.anims.generateFrameNumbers('green-idle', {
        start: 0,
        end: 0,
      }),
      frameRate: 1,
      repeat: -1,
    })
    this.anims.create({
      key: 'giro-verde',
      frames: this.anims.generateFrameNumbers('green-idle', {
        start: 0,
        end: 15,
      }),
      frameRate: 14,
      repeat: 0,
    })
    this.anims.create({
      key: 'salto-verde',
      frames: this.anims.generateFrameNumbers('green-jump', {
        start: 0,
        end: 15,
      }),
      frameRate: 18,
      repeat: 0,
    })
    this.anims.create({
      key: 'victoria-verde',
      frames: this.anims.generateFrameNumbers('green-jump', {
        start: 12,
        end: 15,
      }),
      frameRate: 7,
      repeat: 2,
    })
    this.anims.create({
      key: 'idle-rojo',
      frames: this.anims.generateFrameNumbers('red-idle', {
        start: 0,
        end: 0,
      }),
      frameRate: 1,
      repeat: -1,
    })
    this.anims.create({
      key: 'giro-rojo',
      frames: this.anims.generateFrameNumbers('red-idle', {
        start: 0,
        end: 15,
      }),
      frameRate: 14,
      repeat: 0,
    })
    this.anims.create({
      key: 'salto-rojo',
      frames: this.anims.generateFrameNumbers('red-jump', {
        start: 0,
        end: 15,
      }),
      frameRate: 18,
      repeat: 0,
    })
    this.anims.create({
      key: 'victoria-rojo',
      frames: this.anims.generateFrameNumbers('red-jump', {
        start: 12,
        end: 15,
      }),
      frameRate: 7,
      repeat: 2,
    })
  }

  private createActors(state: GameState): void {
    this.actors.verde = this.add
      .sprite(0, 0, 'green-idle', 0)
      .setOrigin(0.5, 0.5)
      .setDepth(12)
      .play('idle-verde')

    this.actors.rojo = this.add
      .sprite(0, 0, 'red-idle', 0)
      .setOrigin(0.5, 0.5)
      .setDepth(13)
      .play('idle-rojo')
      .setInteractive({ useHandCursor: true })

    this.actors.rojo.on('pointerdown', () => {
      if (this.inputEnabled && this.response?.estado.turno === 'rojo') {
        this.selectHumanYoshi()
      }
    })

    this.positionActors(state)
  }

  private redraw = (): void => {
    if (!this.platforms || !this.response) return

    const width = this.scale.gameSize.width
    const height = this.scale.gameSize.height
    const spacing = Math.min(
      (width - 56) / 7.7,
      (height - 44) / 7.7,
      88,
    )
    this.layout = {
      spacing,
      originX: width / 2 - (BOARD_SIZE - 1) * spacing / 2,
      originY: height / 2 - (BOARD_SIZE - 1) * spacing / 2,
    }

    this.destroyHitZones()
    this.platforms.clear()
    this.coins.removeAll(true)

    const coinPositions = new Map(
      this.response.estado.monedas.map((coin) => [
        coordinateKey(coin.posicion),
        coin.valor,
      ]),
    )

    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let column = 0; column < BOARD_SIZE; column += 1) {
        const position: Coordinate = [row, column]
        const point = this.pointFor(position)
        const coinValue = coinPositions.get(coordinateKey(position))
        this.drawCloudPlatform(
          point.x,
          point.y,
          spacing * 0.84,
          coinValue === 3,
        )
        if (
          this.selected &&
          sameCoordinate(position, this.response.estado.pos_rojo)
        ) {
          this.platforms.lineStyle(2, 0xfff08a, 0.9)
          this.platforms.strokeCircle(point.x, point.y - spacing * 0.1, spacing * 0.5)
        }
        this.createHitZone(position, point.x, point.y, spacing)
      }
    }

    for (const coin of this.response.estado.monedas) {
      this.drawCoin(coin.posicion, coin.valor)
    }

    if (!this.moveAnimationActive) {
      this.positionActors(this.response.estado)
    }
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
    const point = this.pointFor(position)
    const size = this.layout!.spacing
    const coin = this.add
      .image(
        point.x,
        point.y - size * 0.28,
        value === 3 ? 'coin-red' : 'coin-yellow',
      )
      .setDisplaySize(size * 0.42, size * 0.42)
      .setDepth(8)
    this.coins.add(coin)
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
    this.redraw()
    this.onPlayerSelected?.()
  }

  private redrawTargets(): void {
    if (!this.targets || !this.layout || !this.response) return
    this.targets.removeAll(true)

    for (const key of this.legalMoves) {
      const [row, column] = key.split(':').map(Number)
      const position: Coordinate = [row, column]
      const point = this.pointFor(position)
      const size = this.layout.spacing * 0.44
      const marker = this.add.graphics()
      marker.fillStyle(0x56e1b4, 0.22)
      marker.fillEllipse(point.x, point.y + size * 0.12, size * 1.2, size * 0.38)
      marker.fillStyle(0xe4fff6, 0.78)
      marker.fillCircle(point.x - size * 0.22, point.y, size * 0.22)
      marker.fillCircle(point.x, point.y - size * 0.12, size * 0.25)
      marker.fillCircle(point.x + size * 0.21, point.y, size * 0.2)
      marker.fillEllipse(point.x, point.y + size * 0.04, size * 0.7, size * 0.25)
      marker.lineStyle(1.5, 0x39ad91, 0.9)
      marker.strokeEllipse(point.x, point.y + size * 0.04, size * 0.7, size * 0.25)
      this.targets.add(marker)
    }

    if (this.legalMoves.size > 0) {
      this.tweens.killTweensOf(this.targets)
      this.targets.setAlpha(1)
      this.tweens.add({
        targets: this.targets,
        alpha: 0.58,
        duration: 620,
        yoyo: true,
        repeat: -1,
      })
    }
  }

  private positionActors(state: GameState): void {
    if (!this.layout) return
    for (const player of ['verde', 'rojo'] as const) {
      const sprite = this.actors[player]
      if (!sprite) continue
      const coordinate =
        player === 'verde' ? state.pos_verde : state.pos_rojo
      const point = this.pointFor(coordinate)
      const size = this.layout.spacing * SPRITE_SIZE_RATIO
      sprite.setPosition(point.x, point.y)
      sprite.setDisplaySize(size, size)
      sprite.setOrigin(0.5, 0.5)
      sprite.setFlipX(!this.orientation[player])
      sprite.setDepth(12 + coordinate[0])
    }
  }

  private async animateMove(move: LastMove): Promise<void> {
    if (!this.layout) return
    const sprite = this.actors[move.jugador]
    if (!sprite) return

    const start = this.pointFor(move.origen)
    const end = this.pointFor(move.destino)
    const spacing = this.layout.spacing
    const actorSize = spacing * SPRITE_SIZE_RATIO
    const columnDelta = move.destino[1] - move.origen[1]
    this.moveAnimationActive = true
    const shadow = this.add
      .ellipse(start.x, start.y + spacing * 0.09, spacing * 0.48, spacing * 0.16, 0x244a62, 0.28)
      .setDepth(10)

    sprite.setPosition(start.x, start.y)
    sprite.setDisplaySize(actorSize, actorSize)
    sprite.setOrigin(0.5, 0.5)
    sprite.setDepth(30)

    if (columnDelta !== 0) {
      const facesRight = columnDelta > 0
      if (this.orientation[move.jugador] !== facesRight) {
        sprite.play(`giro-${move.jugador}`)
        await this.waitForAnimation(sprite)
        this.orientation[move.jugador] = facesRight
      } else {
        this.orientation[move.jugador] = facesRight
      }
    }

    sprite.setFlipX(!this.orientation[move.jugador])
    sprite.play(`salto-${move.jugador}`, true)

    await new Promise<void>((resolve) => {
      const progress = { value: 0 }
      this.tweens.add({
        targets: progress,
        value: 1,
        duration: 890,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          const amount = progress.value
          const arc = Math.sin(amount * Math.PI) * spacing * 0.72
          const x = Phaser.Math.Linear(start.x, end.x, amount)
          const y = Phaser.Math.Linear(start.y, end.y, amount) - arc
          sprite.setPosition(x, y)
          shadow.setPosition(x, Phaser.Math.Linear(start.y, end.y, amount) + spacing * 0.09)
          shadow.setAlpha(0.28 - Math.sin(amount * Math.PI) * 0.17)
        },
        onComplete: () => resolve(),
      })
    })

    const destination = this.pointFor(move.destino)
    sprite.setPosition(destination.x, destination.y)
    sprite.setDisplaySize(actorSize, actorSize)
    sprite.setFlipX(!this.orientation[move.jugador])
    sprite.stop()
    sprite.play(`idle-${move.jugador}`)
    shadow.destroy()
    this.moveAnimationActive = false
    this.playLandingEffect(destination)
  }

  private waitForAnimation(sprite: Phaser.GameObjects.Sprite): Promise<void> {
    return new Promise<void>((resolve) => {
      sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, resolve)
    })
  }

  private playLandingEffect(point: Phaser.Math.Vector2): void {
    const ring = this.add
      .ellipse(point.x, point.y + this.layout!.spacing * 0.06, 8, 4)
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
    const point = this.pointFor(position)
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

  private pointFor([row, column]: Coordinate): Phaser.Math.Vector2 {
    const layout = this.layout ?? {
      spacing: 0,
      originX: 0,
      originY: 0,
    }
    return new Phaser.Math.Vector2(
      layout.originX + column * layout.spacing,
      layout.originY + row * layout.spacing,
    )
  }

  private destroyHitZones(): void {
    for (const zone of this.hitZones) zone.destroy()
    this.hitZones = []
  }
}
