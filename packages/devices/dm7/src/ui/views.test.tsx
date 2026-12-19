// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DM7_JACKS } from '../layout'
import { createDm7State, type Dm7State } from '../model/state'
import { Dm7Front } from './Front'
import { Dm7Rear } from './Rear'

afterEach(cleanup)

describe('DM7 rear', () => {
  it('draws every cable jack once and reports clicks by id', () => {
    const onJack = vi.fn()
    const { container } = render(<Dm7Rear label="DM7" jacks={{}} onJack={onJack} />)
    const ids = [...container.querySelectorAll('[data-jack]')].map((e) => e.getAttribute('data-jack'))
    expect(ids.sort()).toEqual(DM7_JACKS.map((j) => j.id).sort())
    fireEvent.click(container.querySelector('[data-jack="IN5"]')!)
    expect(onJack).toHaveBeenCalledWith('IN5')
  })

  it('draws a plug in a plugged jack', () => {
    const { container } = render(<Dm7Rear label="DM7" jacks={{ OUT3: { plugged: true } }} />)
    expect(container.querySelector('[data-jack="OUT3"] .rio-plug, [data-jack="OUT3"] [class*="plug"]')).not.toBeNull()
  })
})

describe('DM7 top', () => {
  it('a SEL key selects its channel', () => {
    let state: Dm7State = createDm7State()
    const onStateChange = vi.fn((s: Dm7State) => (state = s))
    const { container } = render(<Dm7Front label="DM7" state={state} onStateChange={onStateChange} />)
    fireEvent.click(container.querySelector('[data-key="sel-c-3"]')!)
    expect(state.ui.selected).toBe(14) // centre bay shows CH 13-24
    fireEvent.click(container.querySelector('[data-key="sel-l-1"]')!)
    expect(state.ui.selected).toBe(0)
  })

  it('lights the selected channel SEL key', () => {
    const state = createDm7State()
    const { container } = render(<Dm7Front label="DM7" state={state} />)
    expect(container.querySelector('[data-key="sel-l-1"]')!.getAttribute('class')).toContain('is-on')
    expect(container.querySelector('[data-key="sel-l-2"]')!.getAttribute('class')).not.toContain('is-on')
  })
})
