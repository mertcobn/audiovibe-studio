// What the Analog splitter 32 remembers, saved with the project: the GND LIFT switch of each isolated
// output B (rear). A passive splitter has no power and no other setting; a lift breaks the ground of B
// against hum, it does not change the signal here.

export const CHANNELS = 32

export interface Splitter32State {
  version: 1
  /** GND LIFT of B 1-32, true = lifted. */
  lift: boolean[]
}

export const createSplitter32State = (): Splitter32State => ({ version: 1, lift: Array(CHANNELS).fill(false) })

export function parseSplitter32State(data: unknown): Splitter32State {
  const f = createSplitter32State()
  const d = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : {}
  const lift = Array.isArray(d.lift) ? d.lift : []
  return { version: 1, lift: f.lift.map((def, i) => (typeof lift[i] === 'boolean' ? (lift[i] as boolean) : def)) }
}
