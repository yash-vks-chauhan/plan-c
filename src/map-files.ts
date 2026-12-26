// The city tour and the live line use the same immutable geometry.
// Keep only the binary files across views (about 2.2 MB). A new view can
// join an in-flight request without retaining any WebGL or scene objects.
export function mapFiles(request: typeof fetch = (input, init) => fetch(input, init)) {
  const pending = new Map<string, Promise<ArrayBuffer>>()
  function read(url: string, magic: number) {
    const prior = pending.get(url)
    if (prior) return prior
    const work = request(url, { signal: AbortSignal.timeout(24000) })
      .then(async (r) => {
        if (!r.ok) throw Error('Map unavailable')
        const bytes = await r.arrayBuffer()
        if (bytes.byteLength < 4 || new DataView(bytes).getUint32(0) !== magic)
          throw Error('Map format unavailable')
        return bytes
      })
      .catch((e) => {
        pending.delete(url)
        throw e
      })
    pending.set(url, work)
    return work
  }
  const districts = () => read('/districts-v4.bin', 0x50434433)
  const skyline = () => read('/city-v1.bin', 0x50433031)
  return {
    districts,
    skyline,
    prepare() {
      if (typeof navigator === 'undefined') return
      const network = (
        navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
      ).connection
      if (network?.saveData || network?.effectiveType?.includes('2g')) return
      void Promise.allSettled([districts(), skyline()])
    },
  }
}
export const maps = mapFiles()
