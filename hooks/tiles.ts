import { CARD } from './layout'

const MARKER = /\[Image #(\d+)\]/g
const CELL_ASPECT = 2.15
const TILE_PIXEL_WIDTH = 360
const SIPS = '/usr/bin/sips'

export const MAX_TILES = 6
const TILE_RATIO = CARD.columns / (CARD.rows * CELL_ASPECT)
export const TILE_PIXELS = { width: TILE_PIXEL_WIDTH, height: Math.round(TILE_PIXEL_WIDTH / TILE_RATIO) }

export type Size = { width: number; height: number }

export const imageNumbers = (text: string): number[] =>
  [...new Set([...text.matchAll(MARKER)].map(m => Number(m[1])))].slice(-MAX_TILES)

export const imageFile = (scratchpadDir: string, n: number): string => `${scratchpadDir.replace(/\/[^/]+\/?$/, '')}/images/${n}.png`

export const tileFile = (scratchpadDir: string, n: number): string => `${scratchpadDir.replace(/\/$/, '')}/thumbnail-${n}.png`

export function cropSize({ width, height }: Size): Size {
  return width / height > TILE_RATIO
    ? { width: Math.max(1, Math.round(height * TILE_RATIO)), height }
    : { width, height: Math.max(1, Math.round(width / TILE_RATIO)) }
}

export function cropCommand(from: string, to: string, size: Size): string[] {
  const crop = cropSize(size)
  return [SIPS, '-c', String(crop.height), String(crop.width), from, '--out', to]
}

export const resizeCommand = (file: string): string[] => [SIPS, '-z', String(TILE_PIXELS.height), String(TILE_PIXELS.width), file]
