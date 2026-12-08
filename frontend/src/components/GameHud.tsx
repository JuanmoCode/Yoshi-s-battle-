import type { GameResponse } from '../types/game'
import { DIFFICULTY_LABELS } from '../types/game'
import { YoshiPortrait } from './YoshiPortrait'

interface GameHudProps {
  game: GameResponse
  status: string | null
  onBack: () => void
}

export function GameHud({ game, status, onBack }: GameHudProps) {
  const { estado } = game
  const turnText = status
    ? status
    : estado.turno === 'verde'
      ? 'Juega la máquina'
      : 'Tu turno'

  return (
    <header className="game-hud">
      <button
        aria-label="Volver al menú"
        className="pixel-button pixel-button--small back-button"
        disabled={Boolean(status)}
        onClick={onBack}
        type="button"
      >
        <span aria-hidden="true">←</span> MENÚ
      </button>

      <section aria-label="Puntuación" className="scoreboard">
        <div className="score-card score-card--red">
          <YoshiPortrait color="rojo" size="score" />
          <span className="score-copy">
            <span className="score-label">TÚ · ROJO</span>
            <strong className="score-value">{estado.puntos_rojo}</strong>
          </span>
        </div>

        <div className="hud-center">
          <div className="turn-indicator" aria-live="polite">
            <span
              aria-hidden="true"
              className={`turn-dot${estado.turno === 'verde' ? ' turn-dot--green' : ' turn-dot--red'}`}
            />
            {turnText}
          </div>
          <div className="hud-meta">
            <span>
              <span aria-hidden="true">●</span> {estado.monedas.length} monedas
            </span>
            <span>{DIFFICULTY_LABELS[game.dificultad]}</span>
          </div>
        </div>

        <div className="score-card score-card--green">
          <span className="score-copy">
            <span className="score-label">MÁQUINA · VERDE</span>
            <strong className="score-value">{estado.puntos_verde}</strong>
          </span>
          <YoshiPortrait color="verde" size="score" />
        </div>
      </section>
    </header>
  )
}
