export type Shot = {
  id: string
  name: string
  type: string
  bytes?: number
  picture?: { width: number; height: number }
}

declare module 'claude-code' {
  interface PluginState {
    thumbnails: {
      shots: Shaped<Shot[]>
      pixels: StateFamily<Shaped<string>>
    }
  }
}
