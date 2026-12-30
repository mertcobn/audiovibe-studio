import { screen, waitFor, within } from '@testing-library/react'
import { idOf, renderApp } from '../../test/renderApp'

const REHEARSAL = 'Cumartesi provası'

beforeAll(async () => { await import('./deviceViews') }, 60_000)

it('device tabs: arrows walk the tabs, Alt + arrow moves a device, F2 renames, one tab stop', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, REHEARSAL)
  await app.router.navigate(`/w/${id}?tab=stage`)
  const tabs = await screen.findByRole('tablist')
  const names = () => within(tabs).getAllByRole('tab').map((t) => t.textContent)
  // only the selected tab is in the Tab order
  expect(within(tabs).getAllByRole('tab').filter((t) => t.tabIndex === 0).map((t) => t.textContent)).toEqual(['Sahne'])
  within(tabs).getByRole('tab', { name: 'Sahne' }).focus()
  await app.user.keyboard('{ArrowRight}')
  await waitFor(() => expect(within(tabs).getByRole('tab', { name: 'CL5 1' })).toHaveFocus())
  expect(within(tabs).getByRole('tab', { name: 'CL5 1' })).toHaveAttribute('aria-selected', 'true')
  await app.user.keyboard('{Alt>}{ArrowRight}{/Alt}')
  expect(names()).toEqual(['Sahne', 'Rio3224-D 1', 'CL5 1', '+ Cihaz'])
  await waitFor(() => expect(within(tabs).getByRole('tab', { name: 'CL5 1' })).toHaveFocus())
  await app.user.keyboard('{F2}')
  const field = within(tabs).getByRole('textbox', { name: 'Sekme adı' })
  await app.user.clear(field)
  await app.user.type(field, 'FOH{Enter}')
  expect(names()).toContain('FOH')
  // the renamed tab takes the focus back a frame later
  await waitFor(() => expect(within(tabs).getByRole('tab', { name: 'FOH' })).toHaveFocus())
  await app.user.keyboard('{End}')
  await waitFor(() => expect(within(tabs).getByRole('tab', { name: '+ Cihaz' })).toHaveFocus())
}, 30_000)
