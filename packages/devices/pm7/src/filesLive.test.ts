// SAVE/LOAD's drive: what is saved is kept on the stick of the console in its project, in its directories.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { editPm7, loadPm7, pm7Live } from './live'
import { chosenFile } from './model/files'
import { pressButton } from './model/panel'
import { createPm7State } from './model/state'
import { setStick } from './recorder'

const state = () => pm7Live.getState().state!
const press = (...ids: string[]) => { for (const id of ids) editPm7((d) => pressButton(d, id)) }
let chooser = 0
beforeEach(() => {
  chooser = 0
  vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => { chooser++ })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  URL.createObjectURL = () => 'blob:x'
  URL.revokeObjectURL = () => {}
  setStick('p1/pm7-1')
  loadPm7('pm7-1', createPm7State())
  editPm7((d) => { Object.assign(d.ui, { popup: 'setup/save', popupBay: 1 }) })
})
afterEach(() => { loadPm7(null, null); vi.restoreAllMocks() })
const save = (name: string) => press('sl-save|', 'sl-go|', 'type|CLEAR', ...[...name].map((c) => `type|${c}`), 'sl-write|')
const load = async () => { press('sl-load|'); await vi.waitFor(() => expect(state().ui.sub).toBe('sl-pick')); press('ll-load|', 'over-ok|') }

it('LOAD opens the chosen file; a pasted one in a directory holds the same; a renamed one too', async () => {
  editPm7((d) => { d.channels[0].name = 'First' })
  save('A')
  press('sl-copy|', 'sl-mkdir|', 'type|D', 'sl-name-ok|', 'sl-open|0', 'sl-paste|', 'type|2', 'sl-name-ok|', 'sl-rename|', 'type|3', 'sl-name-ok|')
  expect(chosenFile(state())).toMatchObject({ name: 'A23.PM7ALL', dir: 'D' })
  editPm7((d) => { d.channels[0].name = 'Later' })
  await load()
  expect(state().channels[0].name).toBe('First')
  expect(state().usbFiles.map((f) => f.name)).toEqual(['A23.PM7ALL', 'D', 'A.PM7ALL'])
  expect([chooser, state().ui.fs.dir]).toEqual([0, 'D'])
})
it('CSV: IMPORT takes the chosen file of the directory', async () => {
  editPm7((d) => { d.ui.popup = 'setup/csv'; d.channels[0].name = 'One' })
  press('csv-export|', 'over-ok|')
  expect(state().usbFiles).toHaveLength(10)
  editPm7((d) => { d.channels[0].name = 'Two'; d.ui.fs.row = d.usbFiles.findIndex((f) => f.name === 'InName.csv') })
  press('csv-import|')
  expect(state().ui.over).toContain('Import InName.csv?')
  press('over-ok|')
  await vi.waitFor(() => expect(state().channels[0].name).toBe('One'))
  expect(chooser).toBe(0)
})
it('a file of another project, or an empty drive, asks the computer', async () => {
  press('sl-load|')
  expect(chooser).toBe(1)
  save('A')
  setStick('p2/pm7-1')
  press('sl-load|')
  await vi.waitFor(() => expect(chooser).toBe(2))
  press('sl-volume|')
  expect(chooser).toBe(3)
})
