import type { DeviceModel } from './contract'
import { deviceModelContract } from './testing'

interface FakeState {
  version: 1
  power: boolean
  ha: { gain: number; phantom: boolean; hpf: boolean }[]
  setup: { unitId: number }
}

const create = (): FakeState => ({ version: 1, power: true, ha: [{ gain: 0, phantom: false, hpf: false }], setup: { unitId: 1 } })

const fake: DeviceModel<FakeState> = {
  type: 'fake',
  canvas: { front: { width: 10, height: 5 } },
  jackName: (id) => `JACK ${id}`,
  settings: {
    create,
    parse: (raw) => {
      const r = raw as Partial<FakeState> | null
      if (!r || typeof r !== 'object' || r.version !== 1 || typeof r.power !== 'boolean' || !Array.isArray(r.ha)) return create()
      return { version: 1, power: r.power, ha: r.ha, setup: { unitId: typeof r.setup?.unitId === 'number' ? r.setup.unitId : 1 } }
    },
  },
  unitId: {
    get: (raw) => (raw as { setup?: { unitId?: unknown } } | undefined)?.setup?.unitId,
    set: (raw, unit) => ({ ...(raw as object), setup: { ...(raw as { setup?: object }).setup, unitId: unit } }),
  },
  headAmps: true,
}

deviceModelContract(fake, ['IN1', 'OUT1'])
