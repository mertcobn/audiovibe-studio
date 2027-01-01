import { expect, it } from 'vitest'
import { addRecording, setStick, usbInit, usbStore } from './audio/usb'
import { createX32State } from './model/state'
import { editX32, loadX32, replaceX32, x32Live } from './live'
import { canUndo, recallScene, saveScene } from './model/scenes'

const names = () => usbStore.getState().files.length
const rec = () => addRecording(new Float32Array(100), new Float32Array(100), 48000)

it('each project has its own USB stick', async () => {
  setStick('p1/x32-1/0')
  await usbInit()
  await rec()
  expect(names()).toBe(1)
  setStick('p2/x32-1/0')
  await usbInit()
  expect(names()).toBe(0)
  // ends after its project was left
  await addRecording(new Float32Array(100), new Float32Array(100), 48000, new Date(), 'p1/x32-1/0')
  expect(names()).toBe(0)
  setStick('p1/x32-1/0')
  await usbInit()
  expect(names()).toBe(2)
})

it('UNDO does not bring the mix of the last project into another', () => {
  loadX32('x32-1', createX32State())
  editX32((d) => void (d.strips[0].name = 'Secret'))
  replaceX32((s) => recallScene(saveScene(s, 0, 'A'), 0))
  expect(canUndo()).toBe(true)
  loadX32(null, null)
  loadX32('x32-1', createX32State())
  expect(canUndo()).toBe(false)
  expect(x32Live.getState().state?.strips[0].name).not.toBe('Secret')
})
