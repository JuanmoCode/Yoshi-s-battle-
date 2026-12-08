import { YOSHI_SPRITES } from '../game/assets'
import type { Player } from '../types/game'

interface YoshiPortraitProps {
  color: Player
  size: 'menu' | 'score'
}

export function YoshiPortrait({ color, size }: YoshiPortraitProps) {
  const sprite = YOSHI_SPRITES[color]

  return (
    <span
      aria-hidden="true"
      className={`yoshi-portrait yoshi-portrait--${size}`}
      style={{
        backgroundImage: `url("${sprite.idle}")`,
        backgroundSize: `${sprite.columns * 100}% ${sprite.rows * 100}%`,
        backgroundPosition: `${
          ((sprite.portraitCenter.x - sprite.frameWidth / 2) /
            ((sprite.columns - 1) * sprite.frameWidth)) *
          100
        }% ${
          ((sprite.portraitCenter.y - sprite.frameHeight / 2) /
            ((sprite.rows - 1) * sprite.frameHeight)) *
          100
        }%`,
      }}
    />
  )
}
