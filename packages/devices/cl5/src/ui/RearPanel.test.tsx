// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { RearPanel } from './RearPanel'

afterEach(cleanup)
const JACKS = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => [`OMNIIN${n}`, `OMNIOUT${n}`])

it('takes a cable on OMNI IN/OUT 1-8 and DIGITAL OUT, and reports the click', () => {
  const onJack = vi.fn()
  const { container: c } = render(<RearPanel onJack={onJack} selected="OMNIOUT3" />)
  const ids = [...c.querySelectorAll('[data-jack]')].map((e) => e.getAttribute('data-jack'))
  expect(ids.sort()).toEqual([...JACKS, 'DIGOUT'].sort())
  for (const id of ids) fireEvent.click(c.querySelector(`[data-jack="${id}"]`)!)
  expect(onJack.mock.calls.map(([id]) => id)).toEqual(ids)
  expect(c.querySelectorAll('[data-selected="true"]')).toHaveLength(1)
  expect(c.querySelectorAll('[data-plug]')).toHaveLength(0)
})

it('numbers the jacks as seen from behind: 1 on the right', () => {
  const { container: c } = render(<RearPanel />)
  const x = (id: string) => Number(c.querySelector(`[data-jack="${id}"]`)!.getAttribute('cx'))
  for (const row of ['OMNIIN', 'OMNIOUT']) for (let n = 1; n < 8; n++) expect(x(`${row}${n}`)).toBeGreaterThan(x(`${row}${n + 1}`))
})

it('draws a plug in every cabled jack', () => {
  const { container: c } = render(<RearPanel jacks={{ OMNIOUT1: { plugged: true }, OMNIIN8: { plugged: true }, OMNIIN7: { plugged: false } }} />)
  expect(c.querySelectorAll('[data-plug]')).toHaveLength(2)
})

it('every piece and gradient it refers to exists once', () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { container: c } = render(<RearPanel jacks={{ OMNIOUT1: { plugged: true } }} />)
  const ids = [...c.querySelectorAll('[id]')].map((e) => e.id)
  expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
  const used = [...c.innerHTML.matchAll(/(?:url\(#|href="#)([^)"]+)/g)].map((m) => m[1])
  expect([...new Set(used)].filter((id) => !ids.includes(id))).toEqual([])
  expect(errors).not.toHaveBeenCalled()
  errors.mockRestore()
})
