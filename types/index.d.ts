export type Tile = { n: number; file: string; png: string }

declare module 'claude-code' {
  interface PluginState {
    thumbnails: {
      previews: Shaped<Tile[]>
      sent: StateFamily<Shaped<Tile[]>>
      sentIds: Shaped<string[]>
    }
  }
}
