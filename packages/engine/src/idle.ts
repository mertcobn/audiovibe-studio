// When nothing sounds, the audio thread rests (roadmap B6): the AudioContext is suspended once the
// source is paused, nothing else holds it (the CL5's oscillator, talkback, a reverb tail still
// ringing) and IDLE_MS passed. Without this the worklets kept running paused (~11% of a core).

/** How long after the last sound the audio rests: long enough that a quick pause/play does not stutter. */
export const IDLE_MS = 1500

export interface IdleGate {
  set(s: { active?: boolean; playing?: boolean }): void
  /** Something other than the source sounds (or may): keeps the audio running while paused. */
  hold(key: string, on: boolean): void
  /** Should the audio run now. */
  wanted(): boolean
}

export function idleGate(io: { run: () => void; rest: () => void }): IdleGate {
  let active = false
  let playing = false
  const holds = new Set<string>()
  let running: boolean | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  const wanted = () => active && (playing || holds.size > 0)
  const go = (on: boolean) => {
    if (timer) clearTimeout(timer)
    timer = null
    if (running === on) return
    running = on
    if (on) io.run()
    else io.rest()
  }
  const update = () => {
    if (wanted()) go(true)
    else if (!active) go(false)
    else if (running !== false && !timer) timer = setTimeout(() => go(false), IDLE_MS)
  }
  return {
    set(s) {
      if (s.active !== undefined) active = s.active
      if (s.playing !== undefined) playing = s.playing
      update()
    },
    hold(key, on) {
      if (on === holds.has(key)) return
      if (on) holds.add(key)
      else holds.delete(key)
      update()
    },
    wanted,
  }
}
