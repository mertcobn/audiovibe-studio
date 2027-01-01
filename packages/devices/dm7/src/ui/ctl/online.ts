import { useSyncExternalStore } from 'react'
import { dm7Live } from '../../live'

/** A DM7 Control is on the network of the DM7 that is open, and switched on. */
export const useCtlOnline = (): boolean => useSyncExternalStore(dm7Live.subscribe, () => dm7Live.getState().ctl)
