export const GAME_ASSETS = {
  background: '/assets/background/Gemini_Generated_Image_owpkabowpkabowpk.jpeg',
  yellowCoin: '/assets/coins/jpeg(1)(1).png',
  redCoin:
    '/assets/coins/Gemini_Generated_Image_t72qdvt72qdvt72q.png',
  greenIdle:
    '/assets/characters/pixellab-turning-around-from-facing-rig-60e0aa80-2e0e-5e7a-af65-1de5582f231c.png',
  greenJump:
    '/assets/characters/pixellab-jumping-straight-up-and-landin-d4511bb4-ec91-5a7c-8810-7f52c1e2915c.png',
  redIdle:
    '/assets/characters/pixellab-Yoshi-rojo--animaci-n-de-giro--a784a7a9-c2c5-404d-9702-cff2295872eb.png',
  redJump:
    '/assets/characters/pixellab-Yoshi-rojo--giro-de-lado-a-lad-7711353e-4353-49e8-b38d-e2f130a32faf.png',
} as const

const idleFrameAnchors = [
  { x: 34, y: 62 },
  { x: 33, y: 62 },
  { x: 32.5, y: 62 },
  { x: 33, y: 62 },
  { x: 32, y: 62 },
  { x: 31.5, y: 62 },
  { x: 30.5, y: 62 },
  { x: 30.5, y: 62 },
  { x: 30, y: 62 },
] as const

const jumpFrameAnchors = [
  { x: 34, y: 62 },
  { x: 32, y: 62 },
  { x: 32, y: 62 },
  { x: 31.5, y: 62 },
  { x: 32, y: 48 },
  { x: 31.5, y: 47 },
  { x: 31.5, y: 47 },
  { x: 31.5, y: 51 },
  { x: 32, y: 62 },
] as const

export const YOSHI_SPRITES = {
  verde: {
    idle: GAME_ASSETS.greenIdle,
    jump: GAME_ASSETS.greenJump,
    columns: 3,
    rows: 3,
    frameWidth: 64,
    frameHeight: 64,
    idleFrameAnchors,
    jumpFrameAnchors,
    portraitCenter: { x: 34, y: 32.5 },
  },
  rojo: {
    idle: GAME_ASSETS.redIdle,
    jump: GAME_ASSETS.redJump,
    columns: 3,
    rows: 3,
    frameWidth: 64,
    frameHeight: 64,
    idleFrameAnchors,
    jumpFrameAnchors,
    portraitCenter: { x: 34, y: 32.5 },
  },
} as const
