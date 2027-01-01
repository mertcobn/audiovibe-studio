import { CL5_CANVAS, CL5_REAR_CANVAS } from '@audiovibe/cl5'
import { expect, it } from 'vitest'
import { deviceType } from './catalog'

// The catalogue repeats the CL5's sizes (it must not load the console); a stale copy cuts the view off in its tab.
it('the catalogue fits the CL5 by the sizes the console draws at', () => {
  expect(deviceType('cl5').view).toEqual({ ...CL5_CANVAS })
  expect(deviceType('cl5').rear).toEqual({ ...CL5_REAR_CANVAS })
})
