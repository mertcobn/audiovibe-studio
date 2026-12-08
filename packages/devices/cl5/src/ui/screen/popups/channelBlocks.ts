// Channel blocks of the fader maps in the USER LEVEL page (RM p194) and FADER START page (RM p241).

import { DCA_COUNT, MATRIX_IDS, MIX_IDS, MONO_INPUT_IDS, ST_IN_COUNT } from '../../../model/ids'
import { SAFE_UNITS } from '../../../model/recallSafe'

export const ST_IN_UNITS = Array.from({ length: ST_IN_COUNT }, (_, i) => `STIN${i + 1}`)
export const DCA_UNITS = Array.from({ length: DCA_COUNT }, (_, i) => `DCA${i + 1}`)
export const LEVEL_UNITS = [...SAFE_UNITS, ...DCA_UNITS]
export const LEVEL_BLOCKS = [
  { label: 'CH 1-16', units: MONO_INPUT_IDS.slice(0, 16) },
  { label: 'CH17-32', units: MONO_INPUT_IDS.slice(16, 32) },
  { label: 'CH33-48', units: MONO_INPUT_IDS.slice(32, 48) },
  { label: 'CH49-64', units: MONO_INPUT_IDS.slice(48, 64) },
  { label: 'CH65-72', units: MONO_INPUT_IDS.slice(64) },
  { label: 'ST IN', units: ST_IN_UNITS },
  { label: 'DCA', units: DCA_UNITS },
  { label: 'MIX 1-8', units: MIX_IDS.slice(0, 8) },
  { label: 'MIX 9-16', units: MIX_IDS.slice(8, 16) },
  { label: 'MIX17-24', units: MIX_IDS.slice(16) },
  { label: 'MATRIX', units: MATRIX_IDS },
  { label: 'STEREO\n/MONO', units: ['ST', 'MONO'] },
]
