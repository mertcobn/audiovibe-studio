import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Splitter32RearView, Splitter32View, type Splitter32State } from './device'

afterEach(cleanup)
const jack = (id: string) => document.querySelector(`[data-jack="${id}"]`) as Element

it('front: inputs and A outputs report clicks; a plugged jack shows a plug', () => {
  const onJack = vi.fn()
  render(<Splitter32View label="FOH splitter" jacks={{ IN1: { plugged: true } }} onJack={onJack} />)
  fireEvent.click(jack('IN5'))
  fireEvent.click(jack('A32'))
  expect(onJack.mock.calls).toEqual([['IN5'], ['A32']])
  expect(jack('B1')).toBeNull()
  expect(document.querySelectorAll('[data-plug]')).toHaveLength(1)
})

it('rear: B outputs report clicks; GND LIFT flips and reports the new settings', () => {
  const onJack = vi.fn()
  const changes: Splitter32State[] = []
  render(<Splitter32RearView label="FOH splitter" jacks={{}} onJack={onJack} onStateChange={(s) => changes.push(s)} />)
  fireEvent.click(jack('B3'))
  expect(onJack).toHaveBeenCalledWith('B3')
  const lift = document.querySelector('[data-control="lift3"]')!
  fireEvent.click(lift)
  expect(lift.getAttribute('data-on')).toBe('true')
  expect(changes[0].lift.slice(0, 4)).toEqual([false, false, true, false])
})

it('is unbranded: only its own name and what the jacks are is printed, on the connectors too', () => {
  render(<><Splitter32View label="FOH splitter" jacks={{}} /><Splitter32RearView label="FOH splitter" /></>)
  const words = new Set([...document.querySelectorAll('svg text')].map((t) => t.textContent!).filter((t) => !/^\d+$/.test(t)))
  expect([...words].sort()).toEqual(['32 CH · 1 IN : 2 OUT · A DIRECT · B ISOLATED (REAR)', 'A · DIRECT OUT', 'ANALOG SPLITTER 32', 'B · ISOLATED OUT', 'GND', 'INPUT', 'LIFT', 'PUSH'].sort())
})
