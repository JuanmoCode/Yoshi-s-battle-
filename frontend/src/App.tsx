import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { GameHud } from './components/GameHud'
import { OverlayModal } from './components/OverlayModal'
import { StartMenu } from './components/StartMenu'
import {
  createGame,
  getGameResult,
  getLegalMoves,
  submitHumanMove,
  takeMachineTurn,
  warmUpBackend,
} from './services/api'
import type { PhaserBoardHandle } from './game/PhaserBoard'
import type {
  Coordinate,
  Difficulty,
  GameResponse,
  ResultResponse,
} from './types/game'
import './App.css'

const PhaserBoard = lazy(() =>
  import('./game/PhaserBoard').then((module) => ({
    default: module.PhaserBoard,
  })),
)

type Screen = 'menu' | 'game'
type MenuModal = 'instructions' | 'credits' | null

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}

function App() {
  const [screen, setScreen] = useState<Screen>('menu')
  const [difficulty, setDifficulty] = useState<Difficulty>('principiante')
  const [game, setGame] = useState<GameResponse | null>(null)
  const [result, setResult] = useState<ResultResponse | null>(null)
  const [busyLabel, setBusyLabel] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [menuModal, setMenuModal] = useState<MenuModal>(null)
  const [transitioning, setTransitioning] = useState(false)
  const [boardReady, setBoardReady] = useState(false)
  const [machinePaused, setMachinePaused] = useState(false)
  const [machineRetry, setMachineRetry] = useState(0)
  const boardRef = useRef<PhaserBoardHandle>(null)
  const interactionLocked = useRef(false)
  const currentGameId = useRef<string | null>(null)
  const resultRequestedFor = useRef<string | null>(null)

  useEffect(() => {
    void warmUpBackend().catch((warmupError: unknown) => {
      console.warn('No se pudo precalentar la conexión con el backend.', warmupError)
    })
  }, [])

  const startGame = useCallback(async () => {
    if (interactionLocked.current) return
    interactionLocked.current = true
    setBusyLabel('Creando partida…')
    setError(null)
    setResult(null)
    setMachinePaused(false)
    setTransitioning(true)
    setBoardReady(false)

    try {
      const created = await createGame(difficulty)
      currentGameId.current = created.partida_id
      resultRequestedFor.current = null
      setGame(created)
      setScreen('game')
      window.setTimeout(() => setTransitioning(false), 520)
    } catch (requestError) {
      setError(errorMessage(requestError))
      setScreen('menu')
      setTransitioning(false)
    } finally {
      interactionLocked.current = false
      setBusyLabel(null)
    }
  }, [difficulty])

  useEffect(() => {
    if (
      screen !== 'game' ||
      !game ||
      !boardReady ||
      game.estado.finalizada ||
      game.estado.turno !== 'verde' ||
      machinePaused
    ) {
      return
    }

    let cancelled = false
    const gameId = game.partida_id
    const timer = window.setTimeout(() => {
      if (interactionLocked.current) return
      interactionLocked.current = true
      setBusyLabel('La máquina está pensando…')
      setError(null)

      void (async () => {
        try {
          await boardRef.current?.ready()
          if (cancelled || currentGameId.current !== gameId) return

          const next = await takeMachineTurn(gameId)
          if (cancelled || currentGameId.current !== gameId) return

          await boardRef.current?.applyGame(next, true)
          if (cancelled || currentGameId.current !== gameId) return

          setGame(next)
          boardRef.current?.enableHumanInput(
            next.estado.turno === 'rojo' && !next.estado.finalizada,
          )
        } catch (requestError) {
          if (!cancelled) {
            setError(errorMessage(requestError))
            setMachinePaused(true)
          }
        } finally {
          interactionLocked.current = false
          if (!cancelled) setBusyLabel(null)
        }
      })()
    }, 420)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [
    screen,
    game,
    boardReady,
    machinePaused,
    machineRetry,
  ])

  useEffect(() => {
    if (!game?.estado.finalizada) return
    const gameId = game.partida_id
    if (resultRequestedFor.current === gameId) return
    resultRequestedFor.current = gameId

    let active = true
    void getGameResult(gameId)
      .then((finalResult) => {
        if (active) setResult(finalResult)
      })
      .catch((requestError: unknown) => {
        if (active) setError(errorMessage(requestError))
      })

    return () => {
      active = false
    }
  }, [game?.partida_id, game?.estado.finalizada])

  const handleYoshiSelection = useCallback(async () => {
    if (
      interactionLocked.current ||
      !game ||
      game.estado.finalizada ||
      game.estado.turno !== 'rojo'
    ) {
      return
    }

    interactionLocked.current = true
    setBusyLabel('Consultando movimientos válidos…')
    setError(null)
    boardRef.current?.enableHumanInput(false)

    try {
      const moves = await getLegalMoves(game.partida_id)
      if (currentGameId.current !== game.partida_id) return
      if (moves.turno !== 'rojo') {
        throw new Error('El backend indica que ya no es tu turno.')
      }
      boardRef.current?.showLegalMoves(moves.movimientos)
      boardRef.current?.enableHumanInput(true)
    } catch (requestError) {
      setError(errorMessage(requestError))
      boardRef.current?.enableHumanInput(true)
    } finally {
      interactionLocked.current = false
      setBusyLabel(null)
    }
  }, [game])

  const handleMove = useCallback(
    async (destination: Coordinate) => {
      if (
        interactionLocked.current ||
        !game ||
        game.estado.finalizada ||
        game.estado.turno !== 'rojo'
      ) {
        return
      }

      interactionLocked.current = true
      setBusyLabel('Saltando a la nube…')
      setError(null)
      boardRef.current?.enableHumanInput(false)
      boardRef.current?.clearLegalMoves()

      try {
        const next = await submitHumanMove(game.partida_id, destination)
        if (currentGameId.current !== game.partida_id) return
        await boardRef.current?.applyGame(next, true)
        if (currentGameId.current !== game.partida_id) return

        setGame(next)
        boardRef.current?.enableHumanInput(
          next.estado.turno === 'rojo' && !next.estado.finalizada,
        )
      } catch (requestError) {
        setError(errorMessage(requestError))
        boardRef.current?.enableHumanInput(true)
      } finally {
        interactionLocked.current = false
        setBusyLabel(null)
      }
    },
    [game],
  )

  const returnToMenu = useCallback(() => {
    if (interactionLocked.current) return
    currentGameId.current = null
    setGame(null)
    setResult(null)
    setError(null)
    setMachinePaused(false)
    setBoardReady(false)
    setScreen('menu')
  }, [])

  const retryMachine = useCallback(() => {
    setError(null)
    setMachinePaused(false)
    setMachineRetry((value) => value + 1)
  }, [])

  const handleBoardReady = useCallback(() => {
    setBoardReady(true)
  }, [])

  const isCreating = screen === 'menu' && busyLabel === 'Creando partida…'

  return (
    <div
      className={`app-shell${screen === 'game' ? ' app-shell--game' : ' app-shell--menu'}${transitioning ? ' is-transitioning' : ''}`}
    >
      <div aria-hidden="true" className="scene-backdrop" />

      <div className="app-content">
        {screen === 'menu' && (
          <StartMenu
            busy={isCreating}
            difficulty={difficulty}
            error={error}
            onCredits={() => setMenuModal('credits')}
            onDifficultyChange={setDifficulty}
            onInstructions={() => setMenuModal('instructions')}
            onStart={startGame}
          />
        )}

        {screen === 'game' && game && (
          <div className="game-screen">
            <GameHud
              game={game}
              onBack={returnToMenu}
              status={busyLabel}
            />

            <main className="game-stage">
              <Suspense
                fallback={
                  <div className="board-loading" role="status">
                    Preparando el tablero…
                  </div>
                }
              >
                <PhaserBoard
                  initialGame={game}
                  key={game.partida_id}
                  onMove={handleMove}
                  onReady={handleBoardReady}
                  onSelectYoshi={handleYoshiSelection}
                  ref={boardRef}
                />
              </Suspense>
              <div aria-live="polite" className="stage-hint">
                {game.estado.finalizada
                  ? 'Partida terminada'
                  : game.estado.turno === 'rojo' && !busyLabel
                    ? 'Selecciona a tu Yoshi y elige una nube iluminada'
                    : busyLabel ?? 'La máquina comienza la partida'}
              </div>
              {error && (
                <div aria-live="assertive" className="game-error">
                  <span>{error}</span>
                  {machinePaused && game.estado.turno === 'verde' ? (
                    <button
                      className="pixel-button pixel-button--small"
                      onClick={retryMachine}
                      type="button"
                    >
                      REINTENTAR
                    </button>
                  ) : (
                    <button
                      aria-label="Cerrar aviso"
                      className="notice-close"
                      onClick={() => setError(null)}
                      type="button"
                    >
                      ×
                    </button>
                  )}
                </div>
              )}
            </main>
          </div>
        )}

        {game?.estado.finalizada && (
          <div className="modal-backdrop">
            <section
              aria-labelledby="result-title"
              aria-modal="true"
              className="retro-modal result-modal"
              role="dialog"
            >
              <div className="modal-topline">
                <span className="modal-label">RESULTADO FINAL</span>
                <span aria-hidden="true" className="result-star">✦</span>
              </div>
              <h2 id="result-title">
                {(result?.ganador ?? game.estado.ganador) === 'rojo'
                  ? '¡Ganaste!'
                  : (result?.ganador ?? game.estado.ganador) === 'verde'
                    ? 'La máquina ganó'
                    : 'Empate'}
              </h2>
              <p className="result-subtitle">
                {result
                  ? 'El cielo ya tiene un campeón.'
                  : error
                    ? `No se pudo consultar el resultado final: ${error}`
                    : 'Consultando el resultado del backend…'}
              </p>
              <div className="final-score">
                <div>
                  <span className="score-label">TÚ · ROJO</span>
                  <strong>{result?.puntos_rojo ?? game.estado.puntos_rojo}</strong>
                </div>
                <span aria-hidden="true" className="final-score-divider">VS</span>
                <div>
                  <span className="score-label">MÁQUINA · VERDE</span>
                  <strong>{result?.puntos_verde ?? game.estado.puntos_verde}</strong>
                </div>
              </div>
              <div className="result-actions">
                <button
                  className="pixel-button pixel-button--primary"
                  disabled={Boolean(busyLabel)}
                  onClick={startGame}
                  type="button"
                >
                  JUGAR OTRA VEZ
                </button>
                <button
                  className="text-button"
                  disabled={Boolean(busyLabel)}
                  onClick={returnToMenu}
                  type="button"
                >
                  VOLVER AL MENÚ
                </button>
              </div>
            </section>
          </div>
        )}
      </div>

      {menuModal === 'instructions' && (
        <OverlayModal
          label="GUÍA DE JUEGO"
          onClose={() => setMenuModal(null)}
          title="¿Cómo se juega?"
        >
          <ol className="instructions-list">
            <li>La máquina mueve primero. Tú juegas con el Yoshi rojo.</li>
            <li>Haz clic en tu Yoshi obtener destinos válidos.</li>
            <li>Yoshi se puede mover en L como en el ajedrez</li>
            <li>Elige una nube iluminada para saltar y recoger su moneda.</li>
            <li>Las monedas rojas valen 3 puntos las amarillas 1 punto; gana quien termine con más puntos.</li>
          </ol>
          <p className="modal-note">
            Las reglas, los movimientos y los puntos los decide el servidor.
          </p>
        </OverlayModal>
      )}

      {menuModal === 'credits' && (
        <OverlayModal
          label="CRÉDITOS"
          onClose={() => setMenuModal(null)}
          title="Hecho para jugar"
        >
          <p>
            Yoshi&apos;s Battle usa los recursos gráficos incluidos en el
            proyecto. El escenario y las animaciones se dibujan con Phaser 3;
            los menús y el marcador están hechos con React.
          </p>
          <p className="modal-note">Frontend preparado para Vercel · API en FastAPI</p>
        </OverlayModal>
      )}
    </div>
  )
}

export default App
