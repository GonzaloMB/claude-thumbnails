const SIGNATURE = '\x89PNG\r\n\x1a\n'
export const HEADER_BYTES = 24
const HEADER_CHARS = (HEADER_BYTES / 3) * 4

export function pngSize(base64: string): { width: number; height: number } | undefined {
  const header = atob(base64.slice(0, HEADER_CHARS))
  if (!header.startsWith(SIGNATURE) || header.slice(12, 16) !== 'IHDR') return undefined
  const u32 = (at: number) =>
    header.charCodeAt(at) * 2 ** 24 + (header.charCodeAt(at + 1) << 16) + (header.charCodeAt(at + 2) << 8) + header.charCodeAt(at + 3)
  const width = u32(16)
  const height = u32(20)
  return width > 0 && height > 0 ? { width, height } : undefined
}
