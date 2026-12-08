// Turns presses and releases of ◄ (DEC), ► (INC) and the encoder switch into panel actions, with the
// timings of the Owner's Manual (OM p.12, p.13, p.24). Pure: every call gets the time in ms.

import type { Action } from './panel'

export const HOLD_MS = 1500 // "1.5 seconds or longer" (OM p.12)
export const LONG_MS = 1000 // long press of one button (OM p.13 gives no time; TODO(verify))
export const LOCK_MS = 3000 // "approximately three seconds" (OM p.24)

type Key = 'dec' | 'inc' | 'enc'

export class Buttons {
  private down: Partial<Record<Key, number>> = {}
  /** Keys whose release must not act any more (they were part of a combination). */
  private used = new Set<Key>()
  /** DEC and INC went down together (the second while the first was held less than 1.5 s). */
  private pair = false
  private turnedWhileBoth = false
  private locked = false

  isDown(k: Key): boolean {
    return this.down[k] !== undefined
  }

  press(k: Key, t: number): Action[] {
    if (this.down[k] !== undefined) return []
    this.down[k] = t
    const other: Key | null = k === 'dec' ? 'inc' : k === 'inc' ? 'dec' : null
    if (other && this.down[other] !== undefined) {
      const held = t - this.down[other]!
      if (held >= HOLD_MS) {
        // Hold DEC ≥1.5 s then press INC → next menu; hold INC ≥1.5 s then press DEC → previous (OM p.12).
        this.used.add('dec').add('inc')
        return [{ type: other === 'dec' ? 'menuNext' : 'menuPrev' }]
      }
      this.pair = true
      this.turnedWhileBoth = false
    }
    return []
  }

  release(k: Key, t: number): Action[] {
    const start = this.down[k]
    if (start === undefined) return []
    delete this.down[k]
    const out: Action[] = []
    if (this.used.has(k)) {
      this.used.delete(k)
    } else if (this.pair && (k === 'dec' || k === 'inc')) {
      const other = k === 'dec' ? 'inc' : 'dec'
      this.used.add(other)
      // Both pressed together: briefly → next menu; held ≥1.5 s → previous menu, unless the encoder was
      // turned meanwhile (that adjusts BRIGHTNESS, OM p.24).
      if (!this.turnedWhileBoth) out.push({ type: t - start >= HOLD_MS ? 'menuPrev' : 'menuNext' })
      this.pair = false
    } else if (k === 'enc') {
      out.push({ type: 'push' })
    } else {
      const long = t - start >= LONG_MS
      out.push({ type: k === 'dec' ? (long ? 'decLong' : 'dec') : long ? 'incLong' : 'inc' })
    }
    if (!this.isDown('dec') && !this.isDown('inc') && !this.isDown('enc')) this.locked = false
    return out
  }

  /** Encoder turned (clicks; + = clockwise). */
  turn(delta: number, t: number): Action[] {
    const d = this.down.dec, i = this.down.inc
    if (this.pair && d !== undefined && i !== undefined && t - Math.max(d, i) >= HOLD_MS) {
      this.turnedWhileBoth = true
      return [{ type: 'brightness', delta }]
    }
    return [{ type: 'turn', delta }]
  }

  /** Call regularly while keys are held: the three-key panel lock fires after ~3 s. */
  tick(t: number): Action[] {
    const { dec, inc, enc } = this.down
    if (this.locked || dec === undefined || inc === undefined || enc === undefined) return []
    if (t - Math.max(dec, inc, enc) >= LOCK_MS) {
      this.locked = true
      this.pair = false
      this.used.add('dec').add('inc').add('enc')
      return [{ type: 'lock' }]
    }
    return []
  }
}
