import { DIFFICULTIES, DIFFICULTY_LABELS } from '../types/game'
import type { Difficulty } from '../types/game'
import { YoshiPortrait } from './YoshiPortrait'

interface StartMenuProps {
  difficulty: Difficulty
  busy: boolean
  error: string | null
  onDifficultyChange: (difficulty: Difficulty) => void
  onStart: () => void
  onInstructions: () => void
  onCredits: () => void
}

export function StartMenu({
  difficulty,
  busy,
  error,
  onDifficultyChange,
  onStart,
  onInstructions,
  onCredits,
}: StartMenuProps) {
  return (
    <main className="menu-screen">
      <section className="menu-frame" aria-labelledby="game-title">
        <div className="menu-eyebrow">
          <span className="pixel-star" aria-hidden="true">✦</span>
          AVENTURA EN LAS NUBES
          <span className="pixel-star" aria-hidden="true">✦</span>
        </div>

        <div className="menu-mascots" aria-hidden="true">
          <YoshiPortrait color="rojo" size="menu" />
          <span className="versus-badge">VS</span>
          <YoshiPortrait color="verde" size="menu" />
        </div>

        <h1 className="game-title" id="game-title">
          Yoshi&apos;s <span>Battle</span>
        </h1>
        <p className="menu-subtitle">
          Salta entre nubes, recoge monedas y gana la carrera por el cielo.
        </p>

        <fieldset className="difficulty-picker">
          <legend>DIFICULTAD</legend>
          <div className="difficulty-options">
            {DIFFICULTIES.map((option) => (
              <button
                aria-pressed={difficulty === option}
                className={`difficulty-option${difficulty === option ? ' is-selected' : ''}`}
                key={option}
                onClick={() => onDifficultyChange(option)}
                type="button"
              >
                {DIFFICULTY_LABELS[option]}
              </button>
            ))}
          </div>
        </fieldset>

        {error && (
          <p aria-live="polite" className="notice notice--error">
            {error}
          </p>
        )}

        <button
          className="pixel-button pixel-button--primary start-button"
          disabled={busy}
          onClick={onStart}
          type="button"
        >
          {busy ? 'CARGANDO PARTIDA…' : 'EMPEZAR PARTIDA'}
        </button>

        <div className="menu-links">
          <button className="text-button" onClick={onInstructions} type="button">
            Cómo jugar
          </button>
          <span aria-hidden="true">·</span>
          <button className="text-button" onClick={onCredits} type="button">
            Créditos
          </button>
        </div>
      </section>

      <p className="menu-footnote">
        2 Yoshis <span aria-hidden="true">✦</span> Un tablero de nubes <span aria-hidden="true">✦</span> Aventura pixelada
      </p>
    </main>
  )
}
