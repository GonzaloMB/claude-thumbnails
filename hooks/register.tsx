import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import { MAX_PER_PROMPT, lookAt, retain } from './shot'
import type { Look } from './shot'
import { caption, fit } from './view'

const shots = atom({ plugin: 'thumbnails', key: 'shots' } as const, [], { shape: 'thumbnails-shots-1' })
const pixels = { plugin: 'thumbnails', key: 'pixels' } as const
const pixelShape = { shape: 'thumbnails-pixels-1' }

export const register: Register = on => {
  on('prompt.submit', async ($, e, next) => {
    const images = (e.attachments ?? []).filter(a => a.type === 'image').slice(0, MAX_PER_PROMPT)
    if (!images.length || e.turnId !== undefined) return next(e)
    if (!(await $.session.surfaces()).includes('terminal')) return next(e)

    const looks: Look[] = []
    for (const attached of images) {
      looks.push(lookAt(attached, attached.id ? await $.prompt.media({ id: attached.id }) : undefined))
    }

    const sent = await next(e)
    if (sent.drop !== undefined) return sent

    const plan = retain(await read($, shots), looks, await $.clock.now())
    for (const { id, png } of plan.pixels) await update($, atom({ ...pixels, id }, '', pixelShape), () => png)
    await update($, shots, () => plan.shots)
    for (const shot of plan.added) await $.ui.place({ id: shot.id })
    return sent
  })

  on('ui.render', { component: 'Placed' }, async ($, e, next) => {
    if (e.props.plugin !== 'thumbnails' || e.surface !== 'terminal') return next(e)
    const shot = (await read($, shots)).find(s => s.id === e.props.id)
    if (!shot) return next(e)
    const png = await read($, atom({ ...pixels, id: shot.id }, '', pixelShape))
    const { Box, Image, Text } = $.ui.resolve(e)
    const text = caption(shot)
    if (!png || !shot.picture) return <Text dimColor>🖼 {text}</Text>
    const { cols, rows } = fit(shot.picture.width, shot.picture.height)
    return (
      <Box flexDirection="column">
        <Image source={{ png }} columns={cols} rows={rows} alt="🖼" />
        <Text dimColor>{text}</Text>
      </Box>
    )
  })
}
