import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { CARD, INLINE, SMALL, galleryHeight, largestLook } from '../hooks/layout'
import { pngSize } from '../hooks/png'
import { MAX_TILES, TILE_PIXELS, cropCommand, cropSize, imageFile, imageNumbers, resizeCommand, tileFile } from '../hooks/tiles'

const TINY = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
const TYPED = { wait: false, origin: { kind: 'composer' } } as const
const band = (maxRows = 20, { bodyColumns = 95, isWorking = false } = {}) =>
  ({ plugin: 'thumbnails', component: 'AbovePrompt', requestId: 'above', props: { hasSurvey: false, isWorking, maxRows, bodyColumns } as never }) as const
const placedRow = (id: string, plugin = 'thumbnails') => ({ plugin: 'thumbnails', component: 'Placed', requestId: id, props: { id, plugin } }) as const

type Seen = { ran: string[][]; placed: string[] }

type World = { surfaces?: ('terminal' | 'desktop')[]; drop?: boolean; exitCode?: number; isStored?: () => boolean; hasOwnClock?: boolean }

function engine(on: On, { surfaces = ['terminal'], drop = false, exitCode = 0, isStored = () => true, hasOwnClock = false }: World = {}): Seen {
  const seen: Seen = { ran: [], placed: [] }
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  on('session.surfaces', () => ({ value: surfaces }))
  on('session.info', () => ({ value: { scratchpadDir: '/tmp/s/scratchpad' } as never }))
  if (!hasOwnClock) on('clock.now', () => ({ value: 1_700_000_000_000 }))
  on('prompt.edit', () => ({ text: '[Image #1] [Image #2]', cursor: 0 }) as never)
  on('prompt.submit', (_, e) => (drop ? { drop: 'no' } : { text: e.text }))
  on('fs.read', () => ({ value: { base64: isStored() ? TINY : btoa('not written yet') } as never }))
  on('prompt.read', () => ({ value: { text: '[Image #1] [Image #2]', cursor: 0 } }))
  on('process.run', (_, e) => {
    seen.ran.push([...(e as unknown as { argv: string[] }).argv])
    return { value: { exitCode, stdout: '', stderr: '' } as never }
  })
  on('ui.place', (_, e) => {
    seen.placed.push(e.id)
    return { value: { isPlaced: true as const, requestId: `r-${e.id}` } }
  })
  return seen
}

const type = ($: { prompt: unknown }) =>
  ($.prompt as { edit: (e: object) => Promise<unknown> }).edit({ origin: 'user', text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })

const image = { type: 'image' as const, mediaType: 'image/png' }

test('the image markers are read once each, the latest ones kept', () => {
  expect(imageNumbers('see [Image #3] and [Image #4], again [Image #3]')).toEqual([3, 4])
  expect(imageNumbers('[Pasted text #1 +4 lines] no picture')).toEqual([])
  const many = Array.from({ length: MAX_TILES + 2 }, (_, i) => `[Image #${i + 1}]`).join(' ')
  expect(imageNumbers(many)).toHaveLength(MAX_TILES)
  expect(imageNumbers(many)[0]).toBe(3)
})

test('the picture and its small copy are found from the scratchpad', () => {
  expect(imageFile('/tmp/c/session/scratchpad/', 12)).toBe('/tmp/c/session/images/12.png')
  expect(tileFile('/tmp/c/session/scratchpad/', 3)).toBe('/tmp/c/session/scratchpad/thumbnail-3.png')
})

test('every picture is cut to the same shape, whatever its own', () => {
  const ratio = TILE_PIXELS.width / TILE_PIXELS.height
  for (const size of [{ width: 1544, height: 1558 }, { width: 1718, height: 688 }, { width: 400, height: 3000 }, { width: 20, height: 20 }]) {
    const crop = cropSize(size)
    expect(crop.width).toBeLessThanOrEqual(size.width)
    expect(crop.height).toBeLessThanOrEqual(size.height)
    expect(Math.abs(crop.width / crop.height - ratio)).toBeLessThan(0.12)
  }
  expect(cropCommand('a.png', 'b.png', { width: 1718, height: 688 })).toEqual(['/usr/bin/sips', '-c', '688', '1280', 'a.png', '--out', 'b.png'])
  expect(resizeCommand('b.png')).toEqual(['/usr/bin/sips', '-z', String(TILE_PIXELS.height), '360', 'b.png'])
})

test('a PNG header gives the size, anything else gives none', () => {
  expect(pngSize(TINY)).toEqual({ width: 1, height: 1 })
  expect(pngSize(btoa('not a picture at all, sorry'))).toBeUndefined()
})

test('the tallest look that fits the band is picked, then none', () => {
  expect(galleryHeight(CARD, [1, 2], 95)).toBe(6)
  expect(galleryHeight(CARD, [1, 2, 3, 4, 5, 6], 95)).toBe(6)
  expect(galleryHeight(CARD, [1, 2, 3, 4, 5, 6], 60)).toBe(13)
  expect(largestLook([1, 2], 95, 6)).toBe(CARD)
  expect(largestLook([1, 2], 95, 5)).toBe(SMALL)
  expect(largestLook([1, 2], 95, 3)).toBe(SMALL)
  expect(largestLook([1, 2], 95, 2)).toBe(INLINE)
  expect(largestLook([1, 2], 95, 1)).toBe(INLINE)
  expect(largestLook([1, 2], 20, 1)).toBeUndefined()
  expect(largestLook([1, 2], 95, 0)).toBeUndefined()
})

test('pasted images show as equal cards, each with its own button that opens the original', async ($, on) => {
  const seen = engine(on)
  await type($)
  const ui = await $.ui.mount({ ...band(), surface: 'terminal' })
  expect((await ui.find({ type: 'Image' }))?.props).toMatchObject({ columns: CARD.columns, rows: CARD.rows, source: { png: TINY }, alt: ' ' })
  await ui.press({ key: 'open-2' })
  expect(seen.ran.at(-1)).toEqual(['/usr/bin/open', '/tmp/s/images/2.png'])
  await ui.unmount()
})

test('the pictures shrink as a long draft takes the rows, and the buttons never leave', async ($, on) => {
  engine(on)
  await type($)
  const seenAt = async (target: ReturnType<typeof band>) => {
    const ui = await $.ui.mount({ ...target, surface: 'terminal' })
    const picture = (await ui.find({ type: 'Image' }))?.props
    const button = await ui.find({ key: 'open-2' })
    await ui.unmount()
    expect(button).toBeDefined()
    return picture && `${picture.columns}x${picture.rows}`
  }
  expect(await seenAt(band(5))).toBe(`${SMALL.columns}x${SMALL.rows}`)
  expect(await seenAt(band(1))).toBe(`${INLINE.columns}x${INLINE.rows}`)
  expect(await seenAt(band(1, { bodyColumns: 20 }))).toBeUndefined()
  expect(await seenAt(band(6, { isWorking: true }))).toBe(`${SMALL.columns}x${SMALL.rows}`)
})

test('a picture that cannot be shrunk is left out', async ($, on) => {
  engine(on, { exitCode: 1 })
  await type($)
  const ui = await $.ui.mount({ ...band(), surface: 'terminal' })
  expect(await ui.find({ type: 'Image' })).toBeUndefined()
  await ui.unmount()
})

test('a sent prompt gets one row holding all its pictures, and the composer is emptied', async ($, on) => {
  const seen = engine(on)
  await type($)
  await $.prompt.submit({ ...TYPED, text: '[Image #1] [Image #2]', attachments: [image, image] })
  expect(seen.placed).toHaveLength(1)

  const row = await $.ui.mount({ ...placedRow(seen.placed[0]!), surface: 'terminal' })
  await row.press({ key: 'open-1' })
  expect(seen.ran.at(-1)).toEqual(['/usr/bin/open', '/tmp/s/images/1.png'])
  expect(await row.find({ type: 'Text', text: /image\/png/ })).toBeUndefined()
  await row.unmount()

  const above = await $.ui.mount({ ...band(), surface: 'terminal' })
  expect(await above.find({ type: 'Image' })).toBeUndefined()
  await above.unmount()
})

test('a prompt the person did not send leaves their cards where they are', async ($, on) => {
  const seen = engine(on)
  await type($)
  await $.prompt.submit({ wait: false, origin: { kind: 'task-notification' }, text: 'a task finished' } as never)
  const above = await $.ui.mount({ ...band(), surface: 'terminal' })
  expect(await above.find({ type: 'Image' })).toBeDefined()
  await above.unmount()
  expect(seen.placed).toEqual([])
})

test('a marker typed as text beside a real attachment gets no card of its own', async ($, on) => {
  const seen = engine(on)
  await $.prompt.submit({ ...TYPED, text: 'as in [Image #1], see [Image #2]', attachments: [image] })
  const row = await $.ui.mount({ ...placedRow(seen.placed[0]!), surface: 'terminal' })
  expect(seen.ran.filter(argv => argv.includes('-c'))).toHaveLength(1)
  expect(seen.ran[0]).toContain('/tmp/s/images/2.png')
  await row.unmount()
})

test('a picture that is not stored yet is tried again until it is there', async ($, on) => {
  const clock = mock.clock(on)
  const picture = { isStored: false }
  engine(on, { isStored: () => picture.isStored, hasOwnClock: true })
  await type($)
  picture.isStored = true
  await clock.advance(200)
  const ui = await $.ui.mount({ ...band(), surface: 'terminal' })
  expect(await ui.find({ type: 'Image' })).toBeDefined()
  await ui.unmount()
})

test('a marker with no picture behind it stops being looked up', async ($, on) => {
  const clock = mock.clock(on)
  const reads = { count: 0 }
  engine(on, { isStored: () => (reads.count++, false), hasOwnClock: true })
  await type($)
  await clock.advance(10_000)
  const settled = reads.count
  await type($)
  await clock.advance(10_000)
  expect(settled).toBeGreaterThan(2)
  expect(reads.count).toBe(settled)
})

test('only the latest sent prompts keep their pictures', async ($, on) => {
  const clock = mock.clock(on)
  const seen = engine(on, { hasOwnClock: true })
  for (let i = 0; i < 13; i += 1) {
    await $.prompt.submit({ ...TYPED, text: '[Image #1]', attachments: [image] })
    await clock.advance(1)
  }
  for (const [id, isKept] of [[seen.placed[0]!, false], [seen.placed.at(-1)!, true]] as const) {
    const row = await $.ui.mount({ ...placedRow(id), surface: 'terminal' })
    expect((await row.find({ type: 'Image' })) !== undefined).toBe(isKept)
    await row.unmount()
  }
})

test('prompts with no image and queued ones get no row', async ($, on) => {
  const seen = engine(on)
  await $.prompt.submit({ ...TYPED, text: 'hello [Image #1]' })
  await $.prompt.submit({ ...TYPED, text: '[Image #1]', turnId: 't1', attachments: [image] })
  expect(seen.placed).toEqual([])
})

test('a dropped prompt places nothing', async ($, on) => {
  const seen = engine(on, { drop: true })
  await $.prompt.submit({ ...TYPED, text: '[Image #1]', attachments: [image] })
  expect(seen.placed).toEqual([])
})

test('a session that draws only in the apps gets no row', async ($, on) => {
  const seen = engine(on, { surfaces: ['desktop'] })
  await $.prompt.submit({ ...TYPED, text: '[Image #1]', attachments: [image] })
  expect(seen.placed).toEqual([])
})

test('a row that is not this mod\'s, or one it no longer holds, is left to the engine', async ($, on) => {
  engine(on)
  for (const target of [placedRow('x', 'other'), placedRow('gone')]) {
    const ui = await $.ui.mount({ ...target, surface: 'terminal' })
    expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
    await ui.unmount()
  }
})
