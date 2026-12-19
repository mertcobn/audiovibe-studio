import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18n from '../i18n'
import { dawStore } from '../daw/useDaw'
import { DawGuide, guideBrowser } from './DawGuide'
import { DawStatus } from './workspace/DawStatus'
import { idOf, renderApp } from '../test/renderApp'

afterEach(async () => {
  act(() => dawStore.reset())
  localStorage.clear()
  await i18n.changeLanguage('tr')
})

const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15'
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const EDGE = CHROME + ' Edg/131.0.0.0'
const FIREFOX = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0'

it('guideBrowser: Safari needs the bridge, Chrome and Edge ask permission, Firefox needs nothing', () => {
  expect(guideBrowser(SAFARI)).toBe('safari')
  expect(guideBrowser(CHROME)).toBe('chrome')
  expect(guideBrowser(EDGE)).toBe('chrome')
  expect(guideBrowser(FIREFOX)).toBe('firefox')
})

it('choosing DAW as the source shows the setup guide with both downloads', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, 'Cumartesi provası')
  await app.router.navigate(`/p/${id}/equipment`)
  const sources = await screen.findByRole('group', { name: 'Ses kaynağı' })
  expect(screen.queryByRole('region', { name: 'DAW kurulumu' })).toBeNull()
  await app.user.click(within(sources).getByRole('button', { name: 'DAW' }))
  const guide = screen.getByRole('region', { name: 'DAW kurulumu' })
  const base = 'https://github.com/mertcobn/audiovibe-studio/releases/latest/download/'
  expect(within(guide).getByRole('link', { name: /macOS/ })).toHaveAttribute('href', base + 'audiovibe-Send-mac.pkg')
  expect(within(guide).getByRole('link', { name: /Windows/ })).toHaveAttribute('href', base + 'audiovibe-Send-win.exe')
  expect(within(guide).getAllByRole('listitem').length).toBeGreaterThanOrEqual(4)
})

it('the guide shows only this browser\'s step', () => {
  const { unmount } = render(<DawGuide ua={SAFARI} />)
  expect(screen.getByText(/Köprüyü aç/)).toBeInTheDocument()
  expect(screen.queryByText(/İzin ver/)).toBeNull()
  unmount()
  render(<DawGuide ua={CHROME} />)
  expect(screen.getByText(/İzin ver/)).toBeInTheDocument()
  expect(screen.queryByText(/Köprüyü aç/)).toBeNull()
})

it('the guide switches to English on its own, the site stays Turkish', async () => {
  render(<DawGuide ua={CHROME} />)
  await userEvent.click(screen.getByRole('button', { name: 'English' }))
  expect(screen.getByRole('region', { name: 'DAW setup' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Download for macOS' })).toBeInTheDocument()
  expect(i18n.language).toBe('tr')
  await userEvent.click(screen.getByRole('button', { name: 'Türkçe' }))
  expect(screen.getByRole('region', { name: 'DAW kurulumu' })).toBeInTheDocument()
})

it('until connected, the player bar offers Kurulum, which opens the guide', async () => {
  render(<DawStatus />)
  act(() => dawStore.receive({ t: 'status', status: 'searching', hubs: 0, channels: [] }))
  await userEvent.click(screen.getByRole('button', { name: 'Kurulum' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByRole('region', { name: 'DAW kurulumu' })).toBeInTheDocument()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Kapat' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  act(() => dawStore.receive({ t: 'status', status: 'connected', hubs: 1, channels: [0] }))
  expect(screen.queryByRole('button', { name: 'Kurulum' })).toBeNull()
})
