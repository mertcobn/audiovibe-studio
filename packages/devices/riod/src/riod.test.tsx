import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ComponentType } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DeviceViewProps } from '@audiovibe/device-kit'
import { ri8dModel, ri8dViews, rio1608dModel, rio1608dViews, ro8dModel, ro8dViews, type RioDState } from './device'
import { RIOD_JACKS } from './layout'

afterEach(cleanup)

const jack = (id: string) => document.querySelector(`[data-jack="${id}"]`) as Element
const control = (id: string) => document.querySelector(`[data-control="${id}"]`) as Element
const led = (id: string) => document.querySelector(`[data-led="${id}"]`)?.getAttribute('data-on')

const UNITS = [
  { name: 'Rio1608-D', model: rio1608dModel, views: rio1608dViews, ins: 16, outs: 8, jacks: RIOD_JACKS.rio1608d },
  { name: 'Ri8-D', model: ri8dModel, views: ri8dViews, ins: 8, outs: 0, jacks: RIOD_JACKS.ri8d },
  { name: 'Ro8-D', model: ro8dModel, views: ro8dViews, ins: 0, outs: 8, jacks: RIOD_JACKS.ro8d },
]

describe.each(UNITS)('$name', ({ name, model, views, ins, outs, jacks }) => {
  const View = views.View as ComponentType<DeviceViewProps<RioDState>>
  const Rear = views.RearView as ComponentType<DeviceViewProps<RioDState>>
  const ids = [...Array.from({ length: ins }, (_, i) => `IN${i + 1}`), ...Array.from({ length: outs }, (_, i) => `OUT${i + 1}`)]

  it('has its connectors, inside its canvas, and names them as printed', () => {
    expect(jacks.map((j) => j.ids[0])).toEqual(ids)
    for (const j of jacks) {
      expect(j.x - j.r).toBeGreaterThan(0)
      expect(j.y + j.r).toBeLessThan(model.canvas.front.height)
    }
    expect(model.jackName(ids[7])).toBe(ins ? 'INPUT 8' : 'OUTPUT 8')
  })

  it('reports clicks on every connector and draws a plug in it', () => {
    const onJack = vi.fn()
    render(<View label="Sahne" jacks={{ [ids[0]]: { plugged: true } }} onJack={onJack} />)
    expect(screen.getByRole('img', { name: `Sahne · ${name}` })).toBeTruthy()
    for (const id of ids) fireEvent.click(jack(id))
    expect(onJack.mock.calls.flat()).toEqual(ids)
  })

  it('lights SIG at –34 dBFS and PEAK at –3 dBFS; off, nothing is lit', () => {
    const levels = Object.fromEntries(ids.map((id, i) => [id, i === 0 ? -2 : i === 1 ? -30 : -40]))
    const { rerender } = render(<View label="S" jacks={{}} levels={levels} />)
    expect([led(`${ids[0]}-SIG`), led(`${ids[1]}-SIG`), led(`${ids[2]}-SIG`)]).toEqual(['true', 'true', 'false'])
    if (ins) expect([led('IN1-PEAK'), led('IN2-PEAK')]).toEqual(['true', 'false'])
    rerender(<View label="S" jacks={{}} levels={levels} state={{ ...(model.settings!.create() as RioDState), power: false }} />)
    expect([led(`${ids[0]}-SIG`), led('POWER')]).toEqual(['false', 'false'])
  })

  it('UNIT ID, DIP switches and power change the saved state', () => {
    let state = model.settings!.create() as RioDState
    const draw = () => <View label="S" jacks={{}} state={state} onStateChange={(s) => { state = s }} />
    const { rerender } = render(draw())
    fireEvent.click(control('unitId'))
    expect(state.unitId).toBe(2)
    rerender(draw())
    fireEvent.click(control('dip1'))
    expect([state.dip[0], state.unitId]).toEqual([true, 18])
    rerender(draw())
    fireEvent.click(control('power'))
    expect(state.power).toBe(false)
    expect(model.unitId!.get(state)).toBe(18)
  })

  it('reads a saved state, repairing broken fields, with one head amp per input', () => {
    const s = model.settings!.parse({ unitId: 5, ha: [{ gain: 20, phantom: true, hpf: 'x' }] }) as RioDState
    expect(s.unitId).toBe(5)
    expect(s.ha).toHaveLength(ins)
    if (ins) expect(s.ha[0]).toEqual({ gain: 20, phantom: true, hpf: false })
    expect(!!model.headAmps).toBe(ins > 0)
    expect((model.settings!.parse('broken') as RioDState).unitId).toBe(1)
  })

  it('has a rear', () => {
    render(<Rear label="S" jacks={{}} />)
    expect(screen.getByRole('img', { name: `S · ${name} rear` })).toBeTruthy()
  })
})

it('+48V lights only with +48V MASTER on; the Ro8-D has no such switch', () => {
  let state = rio1608dModel.settings!.create() as RioDState
  state = { ...state, ha: state.ha.map((h, i) => ({ ...h, phantom: i === 0 })) }
  const View = ri8dViews.View as ComponentType<DeviceViewProps<RioDState>>
  const ri = { ...state, ha: state.ha.slice(0, 8) }
  const { rerender } = render(<View label="S" jacks={{}} state={ri} />)
  expect([led('IN1-48V'), led('IN2-48V')]).toEqual(['true', 'false'])
  rerender(<View label="S" jacks={{}} state={{ ...ri, master48v: false }} />)
  expect(led('IN1-48V')).toBe('false')
  cleanup()
  const Ro = ro8dViews.View as ComponentType<DeviceViewProps<RioDState>>
  render(<Ro label="S" jacks={{}} />)
  expect(control('master48v')).toBeNull()
})
