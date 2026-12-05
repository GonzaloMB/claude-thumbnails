import type { Shot } from '../types'

const CELL_PIXELS = 8
const CELL_ASPECT = 2
export const MAX_COLS = 32
export const MAX_ROWS = 10
const KIB = 1024
const MIB = 1024 * KIB

export function fit(width: number, height: number): { cols: number; rows: number } {
  let cols = Math.max(1, Math.min(MAX_COLS, Math.round(width / CELL_PIXELS)))
  let rows = Math.max(1, Math.round((cols * height) / width / CELL_ASPECT))
  if (rows > MAX_ROWS) {
    rows = MAX_ROWS
    cols = Math.max(1, Math.min(MAX_COLS, Math.round((rows * CELL_ASPECT * width) / height)))
  }
  return { cols, rows }
}

export function sizeText(bytes: number): string {
  if (bytes < KIB) return `${bytes} B`
  if (bytes < MIB) return `${Math.round(bytes / KIB)} KB`
  return `${(bytes / MIB).toFixed(1)} MB`
}

export function caption({ name, type, picture, bytes }: Shot): string {
  const parts = [name, type, picture ? `${picture.width}×${picture.height}` : '', bytes === undefined ? '' : sizeText(bytes)]
  return parts.filter(Boolean).join(' · ')
}
