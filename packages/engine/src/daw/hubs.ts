// Several hubs at once (a DAW that runs plugins in more than one process): one owner per channel,
// the first hub that sent it; names merged.
import type { DawFrame } from './frame'
import type { HubMeta } from './protocol'

export class HubSet {
  private owner = new Map<number, number>()
  private claims = new Map<number, Set<number>>()
  private namesBy = new Map<number, Map<number, string>>()

  /** The frame with only the channels this hub owns. */
  filter(port: number, f: DawFrame): DawFrame {
    const keep: number[] = []
    f.channels.forEach((c, k) => {
      let set = this.claims.get(c)
      if (!set) this.claims.set(c, (set = new Set()))
      set.add(port)
      if (!this.owner.has(c)) this.owner.set(c, port)
      if (this.owner.get(c) === port) keep.push(k)
    })
    if (keep.length === f.channels.length) return f
    const data = new Int16Array(keep.length * f.frames)
    keep.forEach((k, j) => data.set(f.data.subarray(k * f.frames, (k + 1) * f.frames), j * f.frames))
    return { ...f, channels: Uint8Array.from(keep.map((k) => f.channels[k])), data }
  }

  inUse(): number[] {
    return [...this.claims].filter(([, s]) => s.size > 1).map(([c]) => c).sort((a, b) => a - b)
  }

  remove(port: number): void {
    for (const [c, p] of this.owner) if (p === port) this.owner.delete(c)
    for (const [c, s] of this.claims) {
      s.delete(port)
      if (!s.size) this.claims.delete(c)
    }
    this.namesBy.delete(port)
  }

  meta(port: number, m: HubMeta): void {
    this.namesBy.set(port, new Map(m.channels.map((c) => [c.ch, c.name])))
  }

  names(): Record<number, string> {
    const out: Record<number, string> = {}
    for (const m of this.namesBy.values()) for (const [c, n] of m) if (n && out[c] === undefined) out[c] = n
    return out
  }
}
