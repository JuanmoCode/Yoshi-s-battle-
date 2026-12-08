import Phaser from 'phaser'
import { BoardScene } from './BoardScene'

export function createGameConfig(
  parent: HTMLElement,
  scene: BoardScene,
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    width: 960,
    height: 640,
    backgroundColor: '#00000000',
    transparent: true,
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 960,
      height: 640,
    },
    scene,
  }
}
