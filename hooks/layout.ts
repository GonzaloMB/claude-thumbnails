const GAP = 1
const BUTTON_CHROME = 4

export type Look = { kind: 'card' | 'small' | 'inline'; columns: number; rows: number }

export const CARD: Look = { kind: 'card', columns: 12, rows: 3 }
export const SMALL: Look = { kind: 'small', columns: 8, rows: 2 }
export const INLINE: Look = { kind: 'inline', columns: 4, rows: 1 }

const LARGEST_FIRST = [CARD, SMALL, INLINE]

export const openLabel = (n: number): string => `Open ${n}`

export function tileSize(look: Look, numbers: number[]): { width: number; height: number } {
  const button = openLabel(Math.max(...numbers)).length + BUTTON_CHROME
  if (look.kind === 'inline') return { width: look.columns + GAP + button, height: look.rows }
  const frame = look.kind === 'card' ? 2 : 0
  return { width: Math.max(look.columns + frame, button), height: look.rows + frame + 1 }
}

export function galleryHeight(look: Look, numbers: number[], columns: number): number {
  const { width, height } = tileSize(look, numbers)
  const perLine = Math.max(1, Math.floor((columns + GAP) / (width + GAP)))
  const lines = Math.ceil(numbers.length / perLine)
  return lines * height + (lines - 1) * GAP
}

export const largestLook = (numbers: number[], columns: number, rows: number): Look | undefined =>
  LARGEST_FIRST.find(look => galleryHeight(look, numbers, columns) <= rows)
