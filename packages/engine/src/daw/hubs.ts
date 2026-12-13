// Several hubs at once (a DAW that runs plugins in more than one process, or two DAWs): one owner per
// channel, the first hub that sends it (a claim lapses when it stops); names merged; one timeline.
import type { DawFrame } from './frame'
import type { HubMeta } from './protocol'

/** A claim on a channel lapses after this long without frames for it from that hub (ms). */
const CLAIM_MS = 500
/** Positions further apart than this are different timelines (samples, 1 s). */
const JUMP = 44100
/** A hub that sent nothing for this long does not anchor the others (ms). */
const ACTIVE_MS = 1000

export class HubSet {
  private owner = new Map<number, number>()
  /** channel → hub port → last time (ms) it sent that channel. */
  private claims = new Map<number, Map<number, number>>()
  private namesBy = new Map<number, Map<number, string>>()
  /** Per hub: offset onto the shared timeline, the end of its last frame (its own positions), when. */
  private clocks = new Map<number, { offset: number; rawEnd: number; seen: number }>()

  /** The frame with only the channels this hub owns. */
  filter(port: number, f: DawFrame, now = Date.now()): DawFrame {
    const keep: number[] = []
    f.channels.forEach((c, k) => {
      let m = this.claims.get(c)
      if (!m) this.claims.set(c, (m = new Map()))
      m.set(port, now)
      for (const [p, t] of m) if (now - t > CLAIM_MS) m.delete(p)
      const own = this.owner.get(c)
      if (own === undefined || !m.has(own)) this.owner.set(c, port)
      if (this.owner.get(c) === port) keep.push(k)
    })
    if (keep.length === f.channels.length) return f
    const data = new Int16Array(keep.length * f.frames)
    keep.forEach((k, j) => data.set(f.data.subarray(k * f.frames, (k + 1) * f.frames), j * f.frames))
    return { ...f, channels: Uint8Array.from(keep.map((k) => f.channels[k])), data }
  }

  /** Channels two hubs send now (the later one is ignored). */
  inUse(now = Date.now()): number[] {
    const out: number[] = []
    for (const [c, m] of this.claims) {
      let fresh = 0
      for (const t of m.values()) if (now - t <= CLAIM_MS) fresh++
      if (fresh > 1) out.push(c)
    }
    return out.sort((a, b) => a - b)
  }

  /**
   * Where this hub's frame goes on the shared timeline. Hubs of one DAW share its positions and stay
   * sample-aligned; a hub far from the others (a second DAW, a DAW without a position) is glued to where
   * the timeline is now (writeEnd), so it never restarts the others. A lone hub keeps its own positions.
   */
  place(port: number, pos: number, frames: number, now: number, writeEnd: number): number {
    const st = this.clocks.get(port)
    if (st && Math.abs(pos - st.rawEnd) <= JUMP) {
      st.rawEnd = pos + frames
      st.seen = now
      return pos + st.offset
    }
    const others = [...this.clocks].filter(([p, o]) => p !== port && now - o.seen <= ACTIVE_MS).map(([, o]) => o)
    const near = others.find((o) => Math.abs(pos - o.rawEnd) <= JUMP)
    const offset = near ? near.offset : others.length && writeEnd >= 0 ? writeEnd - pos : 0
    this.clocks.set(port, { offset, rawEnd: pos + frames, seen: now })
    return pos + offset
  }

  remove(port: number): void {
    for (const [c, p] of this.owner) if (p === port) this.owner.delete(c)
    for (const [c, m] of this.claims) {
      m.delete(port)
      if (!m.size) this.claims.delete(c)
    }
    this.namesBy.delete(port)
    this.clocks.delete(port)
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
