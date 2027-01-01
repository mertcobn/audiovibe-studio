// What the panel needs to play the DM7 (AudioHost / Dm7Host): its live state and its mixer.
// Kept apart from device.ts (the views) so the look and the sound can change separately.

export { loadDm7, setDm7Network, setDm7Control, editDm7, replaceDm7, onDm7Edit, dm7Live, setDm7Devices, learnDm7, identifyRio, onDm7Identify } from './live'
export { startDm7Audio, stopDm7Audio, dm7Meters } from './audio/engine'
export { setStick } from './recorder'
export { createDm7State, parseDm7State, GAIN_MIN, GAIN_MAX, type Dm7State } from './model/state'
export { convertStartup, startupState, type Dm7Startup } from './model/startup'
export { activeInputs, channelPorts } from './model/patch'
export { setDm7Daw, type Dm7Daw } from './daw'
export { learnRio, rioOwn } from './model/danteNet'
export { rearHpf } from './audio/params'
