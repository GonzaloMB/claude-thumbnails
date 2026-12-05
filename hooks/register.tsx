import { atom, read, update } from 'claude-code'
import type { Elements, EngineInterface, Register, Timer } from 'claude-code'

import type { Tile } from '../types'
import { CARD, largestLook, openLabel, tileSize } from './layout'
import type { Look } from './layout'
import { HEADER_BYTES, pngSize } from './png'
import { cropCommand, imageFile, imageNumbers, resizeCommand, tileFile } from './tiles'

const previews = atom({ plugin: 'thumbnails', key: 'previews' } as const, [], { shape: 'thumbnails-tiles-1' })
const sentIds = atom({ plugin: 'thumbnails', key: 'sentIds' } as const, [], { shape: 'thumbnails-sent-ids-1' })
const sentRef = { plugin: 'thumbnails', key: 'sent' } as const
const sentShape = { shape: 'thumbnails-sent-1' }

const NO_TILES: Tile[] = []
const KEPT_ROWS = 12
const RETRY_MS = 200
const MAX_RETRIES = 10
const COMMAND_TIMEOUT_MS = 5_000

type Engine = Pick<EngineInterface, 'clock' | 'fs' | 'process' | 'prompt' | 'session' | 'state' | 'ui'>

let held: Tile[] | undefined
let retry: Timer | undefined
let queue: Promise<unknown> = Promise.resolve()
const failures = new Map<number, number>()

function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const done = queue.then(job)
  queue = done.catch(() => undefined)
  return done
}

async function succeeds($: Engine, argv: string[]): Promise<boolean> {
  const ran = await $.process.run(argv, { timeoutMs: COMMAND_TIMEOUT_MS }).catch(() => undefined)
  return ran?.exitCode === 0
}

async function cutTile($: Engine, n: number): Promise<Tile | undefined> {
  const { scratchpadDir } = await $.session.info()
  if (!scratchpadDir) return undefined
  const file = imageFile(scratchpadDir, n)
  const head = await $.fs.read(file, { as: 'bytes', length: HEADER_BYTES }).catch(() => undefined)
  const size = head && pngSize(head.base64)
  if (!size) return undefined
  const small = tileFile(scratchpadDir, n)
  if (!(await succeeds($, cropCommand(file, small, size)))) return undefined
  if (!(await succeeds($, resizeCommand(small)))) return undefined
  const made = await $.fs.read(small, { as: 'bytes' }).catch(() => undefined)
  return made && pngSize(made.base64) ? { n, file, png: made.base64 } : undefined
}

async function tilesFor($: Engine, numbers: number[], known: Tile[]): Promise<Tile[]> {
  const found: Tile[] = []
  for (const n of numbers) {
    const tile = known.find(t => t.n === n) ?? (await cutTile($, n))
    if (tile) found.push(tile)
  }
  return found
}

async function hold($: Engine, now: Tile[]) {
  await update($, previews, () => now)
  held = now
}

async function match($: Engine, given: string | undefined) {
  held ??= await read($, previews)
  retry?.cancel()
  retry = undefined
  const numbers = imageNumbers(given ?? (await $.prompt.read()).text)
  for (const n of failures.keys()) if (!numbers.includes(n)) failures.delete(n)
  const wanted = numbers.filter(n => (failures.get(n) ?? 0) <= MAX_RETRIES)
  if (!wanted.length && !held.length) return
  const now = await tilesFor($, wanted, held)
  if (now.map(t => t.n).join() !== held.map(t => t.n).join()) await hold($, now)
  const unread = wanted.filter(n => !now.some(t => t.n === n))
  if (given === undefined) for (const n of unread) failures.set(n, (failures.get(n) ?? 0) + 1)
  if (unread.length) retry = $.clock.after(RETRY_MS, () => void refresh($))
}

const refresh = ($: Engine, text?: string) => inTurn(() => match($, text))

const clear = ($: Engine) =>
  inTurn(async () => {
    retry?.cancel()
    failures.clear()
    const before = held ?? (await read($, previews))
    if (before.length) await hold($, [])
    return before
  })

async function keep($: Engine, id: string, tiles: Tile[]) {
  await update($, atom({ ...sentRef, id }, NO_TILES, sentShape), () => tiles)
  const all = [...(await read($, sentIds)), id]
  for (const old of all.slice(0, -KEPT_ROWS)) await update($, atom({ ...sentRef, id: old }, NO_TILES, sentShape), () => NO_TILES)
  await update($, sentIds, () => all.slice(-KEPT_ROWS))
}

async function reveal($: Engine, file: string) {
  if (!(await succeeds($, ['/usr/bin/open', file]))) $.ui.toast('The picture could not be opened.')
}

function gallery($: Engine, { Box, Button, Image }: Elements['terminal'], tiles: Tile[], look: Look | undefined) {
  const picture = (t: Tile, { columns, rows }: Look) => <Image source={{ png: t.png }} columns={columns} rows={rows} alt=" " />
  const button = (t: Tile) => <Button key={`open-${t.n}`} label={openLabel(t.n)} onPress={() => reveal($, t.file)} />
  if (!look || look.kind === 'inline') {
    return (
      <Box gap={1} flexWrap="wrap">
        {tiles.map(t => (
          <Box key={`tile-${t.n}`} gap={1}>
            {look && picture(t, look)}
            {button(t)}
          </Box>
        ))}
      </Box>
    )
  }
  const { width } = tileSize(look, tiles.map(t => t.n))
  return (
    <Box gap={1} flexWrap="wrap">
      {tiles.map(t => (
        <Box key={`tile-${t.n}`} flexDirection="column" width={width}>
          <Box width={width} justifyContent="center">
            {look.kind === 'card' ? (
              <Box borderStyle="round" borderDimColor>
                {picture(t, look)}
              </Box>
            ) : (
              picture(t, look)
            )}
          </Box>
          <Box width={width} justifyContent="center">
            {button(t)}
          </Box>
        </Box>
      ))}
    </Box>
  )
}

export const register: Register = on => {
  on('prompt.edit', async ($, e, next) => {
    const box = await next(e)
    await refresh($, box.text)
    return box
  }).catch(($, e, next) => next(e))

  on('prompt.change', async ($, e, next) => {
    await refresh($, e.text)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const below = await next(e)
    const tiles = await read($, previews)
    if (!tiles.length || e.props.hasSurvey || e.surface !== 'terminal') return below
    const table = $.ui.resolve(e)
    const { Box } = table
    const rowsForUs = e.props.maxRows - (e.props.isWorking ? 1 : 0)
    return (
      <Box flexDirection="column">
        {gallery($, table, tiles, largestLook(tiles.map(t => t.n), e.props.bodyColumns, rowsForUs))}
        {below}
      </Box>
    )
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.origin.kind !== 'composer') return next(e)
    const before = await clear($)
    const attached = (e.attachments ?? []).filter(a => a.type === 'image').length
    if (!attached || e.turnId !== undefined) return next(e)
    if (!(await $.session.surfaces()).includes('terminal')) return next(e)
    const tiles = await inTurn(() => tilesFor($, imageNumbers(e.text).slice(-attached), before))
    const sent = await next(e)
    if (sent.drop !== undefined || !tiles.length) return sent
    const id = `sent-${await $.clock.now()}`
    await keep($, id, tiles)
    await $.ui.place({ id })
    return sent
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Placed' }, async ($, e, next) => {
    if (e.props.plugin !== 'thumbnails' || e.surface !== 'terminal') return next(e)
    const tiles = await read($, atom({ ...sentRef, id: e.props.id }, NO_TILES, sentShape))
    if (!tiles.length) return next(e)
    const table = $.ui.resolve(e)
    const { Box } = table
    return (
      <Box marginLeft={2} marginTop={1}>
        {gallery($, table, tiles, CARD)}
      </Box>
    )
  })
}
