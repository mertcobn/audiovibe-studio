import { expect, it } from 'vitest'
import { exportFile, exportState, importState, onStateChange, parseFile, resetState } from './device'
import { remember, useDrive } from './ui/drive'
import { useStore } from './ui/store'

const names = () => useDrive.getState().files.map((f) => f.name)

it('the SAVE/LOAD list stays with the project: a new CL5 starts with an empty one', () => {
  resetState()
  let changes = 0
  const off = onStateChange(() => changes++)
  remember('CL5_A.json', new Date('2027-01-01T14:56:09Z'))
  off()
  expect(changes).toBe(1)
  useStore.getState().openPopup({ kind: 'SAVE_LOAD', message: 'Saved CL5_A.json', row: 0 })
  const project = JSON.parse(JSON.stringify(exportState()))
  // a new CL5
  resetState()
  expect(names()).toEqual([])
  expect(useStore.getState().surface.popup).toBeNull()
  expect(exportState()).not.toHaveProperty('usbFiles')
  // the project again
  importState(project)
  expect(names()).toEqual(['CL5_A.json'])
  // a project without a list
  importState(JSON.parse(exportFile()))
  expect(names()).toEqual([])
  // a mixer file does not carry it
  const r = parseFile(JSON.stringify(project))
  expect(r.ok && r.state).not.toHaveProperty('usbFiles')
})
it('a broken list is left out', () => {
  importState({ ...JSON.parse(exportFile()), usbFiles: [null, { name: 'x', stamp: 'never' }, { name: 'ok.CLF', stamp: '2026-12-29T18:03:38Z' }] })
  expect(names()).toEqual(['ok.CLF'])
})
