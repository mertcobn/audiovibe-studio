// Turns presses and releases of [PHONES/METER], [FUNCTION], [MENU/HOME], [Back] and the encoder
// switch into panel actions, with the timings of the Reference Manual. Pure: every call gets the time.

import type { Action, Key } from './panel'

/** "Press and hold": the manual gives no time. TODO(verify) */
export const LONG_MS = 1000
/** [MENU/HOME] + [Back] "for more than three seconds" (RM p.24). */
export const LOCK_MS = 3000

export class Keys {
  private down: Partial<Record<Key, number>> = {}
  /** Keys whose release must not act (their long press already did). */
  private used = new Set<Key>()
  private cb = false
  private lockAt: number | null = null

  isDown(k: Key): boolean {
    return this.down[k] !== undefined
  }

  press(k: Key, t: number): Action[] {
    if (this.down[k] !== undefined) return []
    this.down[k] = t
    if ((k === 'mh' && this.isDown('bk')) || (k === 'bk' && this.isDown('mh'))) {
      // the two together: only the lock combination counts
      this.used.add('mh').add('bk')
      this.lockAt = t + LOCK_MS
      if (this.cb) {
        this.cb = false
        return [{ type: 'cbClose' }]
      }
    }
    return []
  }

  release(k: Key, t: number): Action[] {
    const start = this.down[k]
    if (start === undefined) return []
    delete this.down[k]
    if (k === 'mh' || k === 'bk') this.lockAt = null
    if (k === 'mh' && this.cb) {
      this.cb = false
      this.used.delete('mh')
      return [{ type: 'cbClose' }]
    }
    if (k === 'enc' && this.cb) return [{ type: 'cbNext' }]
    if (this.used.has(k)) {
      this.used.delete(k)
      return []
    }
    void t
    return [{ type: 'key', key: k }]
  }

  turn(delta: number): Action[] {
    if (this.cb) return [{ type: 'cbTurn', delta }]
    return [{ type: 'turn', delta }]
  }

  tick(t: number): Action[] {
    const out: Action[] = []
    if (this.lockAt !== null && t >= this.lockAt) {
      this.lockAt = null
      out.push({ type: 'lock' })
    }
    for (const k of ['pm', 'fn', 'mh', 'enc'] as const) {
      const start = this.down[k]
      if (start === undefined || this.used.has(k) || t - start < LONG_MS) continue
      if (k === 'enc' && this.cb) continue
      this.used.add(k)
      if (k === 'mh') {
        this.cb = true
        out.push({ type: 'cbOpen' })
      } else out.push({ type: 'key', key: k, long: true })
    }
    return out
  }
}
