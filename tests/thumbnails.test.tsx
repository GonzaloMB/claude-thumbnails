import { expect, test } from 'claude-code/testing'
import type { On, PromptMedia } from 'claude-code'

import { pngSize } from '../hooks/png'
import { IMAGE_LIMIT_BYTES, KEEP_PIXELS, MAX_PER_PROMPT, MAX_SHOTS, lookAt, retain } from '../hooks/shot'
import { caption, fit, sizeText } from '../hooks/view'
import type { Shot } from '../types'

const b64 = (bytes: number[]) => btoa(String.fromCharCode(...bytes))
const u32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]
const pngHeader = (width: number, height: number) => [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, ...u32(width), ...u32(height)]
const TINY = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
const JPEG_HEAD = [255, 216, 255, 224, ...Array(30).fill(0)]

const TYPED = { wait: false, origin: { kind: 'composer' } } as const

const PLACED = (id: string, plugin = 'thumbnails') => ({ plugin: 'thumbnails', component: 'Placed', requestId: id, props: { id, plugin } }) as const

const pngMedia = (width: number, height: number, size = 4000): Extract<PromptMedia, { base64: string }> => ({
  type: 'image',
  mediaType: 'image/png',
  base64: b64(pngHeader(width, height)),
  size,
})

const shot = (n: number): Shot => ({ id: `s${n}`, name: `${n}.png`, type: 'image/png' })
const shots = (from: number, count: number) => Array.from({ length: count }, (_, i) => shot(from + i))
const plain = (count: number) => Array.from({ length: count }, () => ({ shot: { name: 'p', type: 'image' } }))

test('a PNG header gives the size, anything else gives none', () => {
  expect(pngSize(b64(pngHeader(640, 480)))).toEqual({ width: 640, height: 480 })
  expect(pngSize(b64(pngHeader(70_000, 3)))).toEqual({ width: 70_000, height: 3 })
  expect(pngSize(TINY)).toEqual({ width: 1, height: 1 })
  expect(pngSize(b64(pngHeader(0, 480)))).toBeUndefined()
  expect(pngSize(b64(pngHeader(640, 480).slice(0, 18)))).toBeUndefined()
  expect(pngSize(b64(JPEG_HEAD))).toBeUndefined()
  expect(pngSize('')).toBeUndefined()
})

test('a thumbnail fits the box in the picture\'s own shape', () => {
  expect(fit(640, 480)).toEqual({ cols: 27, rows: 10 })
  expect(fit(480, 640)).toEqual({ cols: 15, rows: 10 })
  expect(fit(80, 80)).toEqual({ cols: 10, rows: 5 })
  expect(fit(1920, 80)).toEqual({ cols: 32, rows: 1 })
  expect(fit(1, 1)).toEqual({ cols: 1, rows: 1 })
  expect(fit(3, 2000).cols).toBeGreaterThanOrEqual(1)
})

test('the caption says what is known and leaves out the rest', () => {
  expect(caption({ id: 'a', name: 'shot.png', type: 'image/png', bytes: 83_000, picture: { width: 640, height: 480 } })).toBe('shot.png · image/png · 640×480 · 81 KB')
  expect(caption({ id: 'a', name: 'pasted image', type: 'image' })).toBe('pasted image · image')
  expect(sizeText(900)).toBe('900 B')
  expect(sizeText(3 * 1024 * 1024)).toBe('3.0 MB')
})

test('a small PNG is kept whole, with its size read from the header', () => {
  const media = pngMedia(640, 480, 83_000)
  expect(lookAt({ type: 'image', mediaType: 'image/png', filename: 'shot.png', id: 'a1' }, media)).toEqual({
    shot: { name: 'shot.png', type: 'image/png', bytes: 83_000, picture: { width: 640, height: 480 } },
    png: media.base64,
  })
})

test('a PNG too big, or read in slices, keeps its size and loses its pixels', () => {
  const big = lookAt({ type: 'image', id: 'a' }, pngMedia(4000, 3000, IMAGE_LIMIT_BYTES + 1))
  expect(big.shot).toMatchObject({ picture: { width: 4000, height: 3000 }, bytes: IMAGE_LIMIT_BYTES + 1 })
  expect(big.png).toBeUndefined()
  const sliced = lookAt({ type: 'image', id: 'b' }, { ...pngMedia(800, 600), next: 4096 })
  expect(sliced.shot).toMatchObject({ picture: { width: 800, height: 600 } })
  expect(sliced.png).toBeUndefined()
  expect(lookAt({ type: 'image', id: 'c' }, pngMedia(800, 600, IMAGE_LIMIT_BYTES)).png).toBeDefined()
})

test('a JPEG, or an image the engine could not read, gets a caption and no pixels', () => {
  const jpeg: PromptMedia = { type: 'image', mediaType: 'image/jpeg', base64: b64(JPEG_HEAD), size: 52_000 }
  expect(lookAt({ type: 'image', filename: 'photo.jpg', id: 'j' }, jpeg)).toEqual({ shot: { name: 'photo.jpg', type: 'image/jpeg', bytes: 52_000 } })
  expect(lookAt({ type: 'image', mediaType: 'image/png', id: 'u' }, { unreadable: 'too large' })).toEqual({ shot: { name: 'pasted image', type: 'image/png' } })
  expect(lookAt({ type: 'image', id: 'd' }, { deny: 'settled' })).toEqual({ shot: { name: 'pasted image', type: 'image' } })
  expect(lookAt({ type: 'image' })).toEqual({ shot: { name: 'pasted image', type: 'image' } })
})

test('a prompt\'s images get ids of their own and keep their pixels, and nothing falls out yet', () => {
  const looks = [{ shot: { name: 'a', type: 'image/png' }, png: 'AAAA' }, { shot: { name: 'b', type: 'image/jpeg' } }]
  const plan = retain([], looks, 1000)
  expect(plan.added.map(s => s.id)).toEqual(['s1000-0', 's1000-1'])
  expect(plan.shots).toEqual(plan.added)
  expect(plan.pixels).toEqual([{ id: 's1000-0', png: 'AAAA' }])
})

test('the newest few keep their pixels: the ones that slide out are cleared, and only those', () => {
  const plan = retain(shots(0, 10), plain(MAX_PER_PROMPT), 7)
  expect(plan.pixels.map(p => p.id)).toEqual(['s6', 's7', 's8', 's9'])
  expect(plan.pixels.every(p => p.png === '')).toBe(true)
  expect(retain(shots(0, 4), plain(2), 7).pixels.map(p => p.id)).toEqual(['s0', 's1'])
  expect(retain(shots(0, 1), plain(3), 7).pixels).toEqual([])
  expect(KEEP_PIXELS).toBe(MAX_PER_PROMPT)
})

test('a new picture is stored and an old one let go in the same prompt', () => {
  const plan = retain(shots(0, 5), [{ shot: { name: 'n', type: 'image/png' }, png: 'BBBB' }], 9)
  expect(plan.pixels).toEqual([{ id: 's9-0', png: 'BBBB' }, { id: 's1', png: '' }])
})

test('only the newest captions are kept', () => {
  const plan = retain(shots(0, MAX_SHOTS + 5), plain(1), 3)
  expect(plan.shots).toHaveLength(MAX_SHOTS)
  expect(plan.shots[0]?.id).toBe('s6')
  expect(plan.shots.at(-1)?.id).toBe('s3-0')
})

function engine(on: On, surfaces: ('terminal' | 'desktop' | 'vscode' | 'mobile')[] = ['terminal']) {
  const placed: string[] = []
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  on('session.surfaces', () => ({ value: surfaces }))
  on('clock.now', () => ({ value: 1_700_000_000_000 }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('ui.place', (_, e) => {
    placed.push(e.id)
    return { value: { isPlaced: true as const, requestId: `r-${e.id}` } }
  })
  return placed
}

test('an image gets a row with its name, right after the prompt', async ($, on) => {
  const placed = engine(on)
  await $.prompt.submit({ ...TYPED, text: 'look', attachments: [{ type: 'image', mediaType: 'image/png', filename: 'shot.png' }] })
  expect(placed).toHaveLength(1)

  const ui = await $.ui.mount({ ...PLACED(placed[0]!), surface: 'terminal' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('🖼 shot.png · image/png')
  expect(await ui.find({ type: 'Image' })).toBeUndefined()
  await ui.unmount()
})

test('only images get rows, and each of the first few gets its own', async ($, on) => {
  const placed = engine(on)
  await $.prompt.submit({ ...TYPED, text: 'hello' })
  await $.prompt.submit({ ...TYPED, text: 'a file', attachments: [{ type: 'document', filename: 'a.pdf' }] })
  expect(placed).toEqual([])

  const many = [{ type: 'document' as const }, ...Array.from({ length: MAX_PER_PROMPT + 2 }, () => ({ type: 'image' as const }))]
  await $.prompt.submit({ ...TYPED, text: 'many', attachments: many })
  expect(placed).toHaveLength(MAX_PER_PROMPT)
  expect(new Set(placed).size).toBe(MAX_PER_PROMPT)
})

test('a prompt typed while Claude works gets no row', async ($, on) => {
  const placed = engine(on)
  await $.prompt.submit({ ...TYPED, text: 'queued', turnId: 't1', attachments: [{ type: 'image' }] })
  expect(placed).toEqual([])
})

test('a session that draws only in the apps gets no row', async ($, on) => {
  const placed = engine(on, ['desktop'])
  await $.prompt.submit({ ...TYPED, text: 'look', attachments: [{ type: 'image' }] })
  expect(placed).toEqual([])
})

test('a dropped prompt places nothing', async ($, on) => {
  const placed: string[] = []
  on('session.surfaces', () => ({ value: ['terminal' as const] }))
  on('clock.now', () => ({ value: 1_700_000_000_000 }))
  on('prompt.submit', () => ({ drop: 'no' }))
  on('ui.place', (_, e) => {
    placed.push(e.id)
    return { value: { isPlaced: true as const, requestId: 'r' } }
  })
  await $.prompt.submit({ ...TYPED, text: 'x', attachments: [{ type: 'image' }] })
  expect(placed).toEqual([])
})

const seed = (on: On, pixels: string) => {
  const kept: Shot = { id: 's1-0', name: 'shot.png', type: 'image/png', bytes: 83_000, picture: { width: 640, height: 480 } }
  on('state.get', (_, e, next) => {
    if (e.key === 'shots') return { value: { value: { shape: 'thumbnails-shots-1', value: [kept] }, version: 1 } }
    if (e.key === 'pixels' && e.id === 's1-0') return { value: { value: { shape: 'thumbnails-pixels-1', value: pixels }, version: 1 } }
    return next(e)
  })
}

test('a row that is not this mod\'s is left to the engine even when its id matches a shot', async ($, on) => {
  engine(on)
  seed(on, TINY)
  const ours = await $.ui.mount({ ...PLACED('s1-0'), surface: 'terminal' })
  expect(await ours.find({ type: 'Image' })).toBeDefined()
  await ours.unmount()
  const other = await $.ui.mount({ ...PLACED('s1-0', 'other'), surface: 'terminal' })
  expect((await other.find({ type: 'Text' }))?.text).toBe('engine')
  await other.unmount()
})

test('a row whose image is gone is left to the engine', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount({ ...PLACED('unknown'), surface: 'terminal' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()
})

test('off the terminal the apps keep their own rows', async ($, on) => {
  engine(on)
  seed(on, TINY)
  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PLACED('s1-0'), surface })
    expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
    await ui.unmount()
  }
})

test('a PNG the mod kept is drawn as a thumbnail with its caption beneath', async ($, on) => {
  engine(on)
  seed(on, TINY)
  const ui = await $.ui.mount({ ...PLACED('s1-0'), surface: 'terminal' })
  const { cols, rows } = fit(640, 480)
  expect((await ui.find({ type: 'Image' }))?.props).toMatchObject({ columns: cols, rows, source: { png: TINY } })
  expect((await ui.find({ type: 'Text', text: /shot\.png/ }))?.text).toBe('shot.png · image/png · 640×480 · 81 KB')
  await ui.unmount()
})

test('a row whose pixels were let go falls back to its caption', async ($, on) => {
  engine(on)
  seed(on, '')
  const ui = await $.ui.mount({ ...PLACED('s1-0'), surface: 'terminal' })
  expect(await ui.find({ type: 'Image' })).toBeUndefined()
  expect((await ui.find({ type: 'Text' }))?.text).toBe('🖼 shot.png · image/png · 640×480 · 81 KB')
  await ui.unmount()
})
