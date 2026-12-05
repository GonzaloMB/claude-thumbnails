import type { PromptMedia, PromptSubmitAttachment } from 'claude-code'

import type { Shot } from '../types'
import { pngSize } from './png'

export const MAX_PER_PROMPT = 4
export const KEEP_PIXELS = MAX_PER_PROMPT
export const MAX_SHOTS = 100
export const IMAGE_LIMIT_BYTES = 2 * 1024 * 1024

export type Look = { shot: Omit<Shot, 'id'>; png?: string }

export function lookAt(attached: PromptSubmitAttachment, media?: PromptMedia): Look {
  const shot = { name: attached.filename ?? 'pasted image', type: attached.mediaType ?? 'image' }
  if (media?.base64 === undefined) return { shot }
  const picture = pngSize(media.base64)
  const described = { ...shot, type: media.mediaType, bytes: media.size, ...(picture ? { picture } : {}) }
  const isWhole = media.next === undefined && media.size <= IMAGE_LIMIT_BYTES
  return picture && isWhole ? { shot: described, png: media.base64 } : { shot: described }
}

export type Retained = { shots: Shot[]; added: Shot[]; pixels: { id: string; png: string }[] }

export function retain(before: Shot[], looks: Look[], stamp: number): Retained {
  const added = looks.map(({ shot }, i): Shot => ({ ...shot, id: `s${stamp}-${i}` }))
  const all = [...before, ...added]
  const kept = looks.flatMap(({ png }, i) => (png ? [{ id: added[i]!.id, png }] : []))
  const fallen = all.slice(-(KEEP_PIXELS + added.length), -KEEP_PIXELS).map(({ id }) => ({ id, png: '' }))
  return { shots: all.slice(-MAX_SHOTS), added, pixels: [...kept, ...fallen] }
}
