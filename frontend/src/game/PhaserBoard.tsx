import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react'
import Phaser from 'phaser'
import type { Coordinate, GameResponse } from '../types/game'
import { BoardScene } from './BoardScene'
import { createGameConfig } from './config'
import './PhaserBoard.css'

export interface PhaserBoardHandle {
  ready(): Promise<void>
  applyGame(response: GameResponse, animate: boolean): Promise<void>
  enableHumanInput(enabled: boolean): void
  showLegalMoves(moves: Coordinate[]): void
  clearLegalMoves(): void
}

interface PhaserBoardProps {
  initialGame: GameResponse
  onSelectYoshi: () => void
  onMove: (destination: Coordinate) => void
  onReady: () => void
}

export const PhaserBoard = forwardRef<PhaserBoardHandle, PhaserBoardProps>(
  function PhaserBoard(
    { initialGame, onSelectYoshi, onMove, onReady },
    forwardedRef,
  ) {
    const containerRef = useRef<HTMLDivElement>(null)
    const sceneRef = useRef<BoardScene | null>(null)
    const callbacksRef = useRef({ onSelectYoshi, onMove, onReady })
    const initialGameRef = useRef(initialGame)
    const resolveReadyRef = useRef<(() => void) | null>(null)
    const readyRef = useRef<Promise<void> | null>(null)

    useEffect(() => {
      callbacksRef.current = { onSelectYoshi, onMove, onReady }
    }, [onMove, onReady, onSelectYoshi])

    useImperativeHandle(
      forwardedRef,
      () => ({
        ready: () => readyRef.current!,
        async applyGame(response, animate) {
          await readyRef.current
          await sceneRef.current?.applyServerGame(response, animate)
        },
        enableHumanInput(enabled) {
          sceneRef.current?.setHumanInputEnabled(enabled)
        },
        showLegalMoves(moves) {
          sceneRef.current?.showLegalMoves(moves)
        },
        clearLegalMoves() {
          sceneRef.current?.clearLegalMoves()
        },
      }),
      [],
    )

    useEffect(() => {
      const parent = containerRef.current
      if (!parent) return

      let resolveReady!: () => void
      readyRef.current = new Promise<void>((resolve) => {
        resolveReady = resolve
      })
      resolveReadyRef.current = resolveReady

      const scene = new BoardScene()
      scene.setInitialGame(initialGameRef.current)
      scene.onPlayerSelected = () => callbacksRef.current.onSelectYoshi()
      scene.onMoveSelected = (destination) =>
        callbacksRef.current.onMove(destination)
      scene.onReady = () => {
        sceneRef.current = scene
        scene.setHumanInputEnabled(
          initialGameRef.current.estado.turno === 'rojo' &&
            !initialGameRef.current.estado.finalizada,
        )
        callbacksRef.current.onReady()
        resolveReadyRef.current?.()
      }

      const game = new Phaser.Game(createGameConfig(parent, scene))
      return () => {
        scene.onReady = null
        scene.onPlayerSelected = null
        scene.onMoveSelected = null
        sceneRef.current = null
        readyRef.current = null
        resolveReadyRef.current = null
        game.destroy(true)
      }
    }, [])

    return (
      <div
        aria-label="Tablero de nubes interactivo"
        className="phaser-container"
        ref={containerRef}
        role="application"
      />
    )
  },
)
