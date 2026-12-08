// CH COPY MODE, CH MOVE MODE and CH DEFAULT MODE windows (RM p81-84). While one is open the
// [SEL] keys pick the channels (store.ts sel, model/chsort.ts).

import type { ReactNode } from 'react'
import { canExecute, copyChannels, copyGroup, defaultChannels, moveChannel, moveGroup, ST_IN_UNITS } from '../../../model/chsort'
import { MATRIX_IDS, MIX_IDS, MONO_INPUT_IDS } from '../../../model/ids'
import type { Popup } from '../../../model/surface'
import { useStore } from '../../store'

type CS = Extract<Popup, { kind: 'CH_SORT' }>

interface Block {
  label: string
  units: string[]
  area: string
}

// Fader blocks as drawn on the RM p81-84 screenshots
const INPUT_BLOCKS: Block[] = [
  { label: 'CH 1-16', units: MONO_INPUT_IDS.slice(0, 16), area: 'a' },
  { label: 'CH17-32', units: MONO_INPUT_IDS.slice(16, 32), area: 'b' },
  { label: 'CH33-48', units: MONO_INPUT_IDS.slice(32, 48), area: 'c' },
  { label: 'CH49-64', units: MONO_INPUT_IDS.slice(48, 64), area: 'd' },
  { label: 'CH65-72', units: MONO_INPUT_IDS.slice(64), area: 'e' },
  { label: 'ST IN', units: ST_IN_UNITS, area: 'f' },
]
const OUTPUT_BLOCKS: Block[] = [
  { label: 'MIX 1-8', units: MIX_IDS.slice(0, 8), area: 'g' },
  { label: 'MIX 9-16', units: MIX_IDS.slice(8, 16), area: 'h' },
  { label: 'MIX17-24', units: MIX_IDS.slice(16), area: 'i' },
  { label: 'MATRIX', units: MATRIX_IDS, area: 'j' },
  { label: 'STEREO\n/MONO', units: ['ST', 'MONO'], area: 'k' },
]

const TITLES = { copy: 'CH COPY MODE', move: 'CH MOVE MODE', default: 'CH DEFAULT MODE' }

function set(fn: (p: CS) => void) {
  useStore.getState().editPopup((p) => p.kind === 'CH_SORT' && fn(p))
}

/** Faders of a unit: STEREO shows its L and R. */
const faders = (unit: string) => (unit === 'ST' ? ['STL', 'STR'] : [unit])

/**
 * A field of fader blocks. `show` decides which blocks are drawn; the others stay as empty
 * dark boxes, as on the RM p82-83 screenshots.
 */
function FaderMap({ layout, show, lit }: { layout: 'input' | 'output' | 'all'; show: (b: Block) => boolean; lit: (unit: string) => boolean }) {
  const blocks = layout === 'input' ? INPUT_BLOCKS : layout === 'output' ? OUTPUT_BLOCKS : [...INPUT_BLOCKS, ...OUTPUT_BLOCKS]
  return (
    <div className={`cs-map cs-map-${layout}`}>
      {blocks.map((b) => (
        <div key={b.label} className={`cs-block cs-${b.area}`}>
          {show(b) && (
            <>
              <div className="cs-block-label">{b.label}</div>
              <div className="cs-faders">
                {b.units.flatMap((u) => faders(u).map((f) => <span key={f} className={`cs-fader ${lit(u) ? 'lit' : ''}`} />))}
              </div>
            </>
          )}
        </div>
      ))}
      {layout !== 'output' && <div className="cs-block cs-x" />}
    </div>
  )
}

function Field({ label, active, onPress, children }: { label: string; active: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <div className="cs-field-wrap">
      <div className="cs-field-label">{label}</div>
      <button type="button" className={`cs-field ${active ? 'active' : ''}`} onClick={onPress}>
        {children}
      </button>
    </div>
  )
}

/** Blocks of a COPY or MOVE map that hold channels the source can go to (RM p81-83 screenshots). */
function showFor(p: CS, source: string) {
  return (b: Block) => {
    const u = b.units[0]
    return p.mode === 'move' ? moveGroup(u) === moveGroup(source) : copyGroup(u) === copyGroup(source)
  }
}

function CopyMove({ p }: { p: CS }) {
  const copy = p.mode === 'copy'
  const src = p.source
  const layout = src !== null && copyGroup(src) === 'input' ? 'input' : 'output'
  const busCopy = copy && src !== null && (copyGroup(src) === 'mix' || copyGroup(src) === 'matrix')
  const run = () => {
    if (!canExecute(p)) return
    if (copy) return useStore.getState().editConsole((c) => copyChannels(c, p))
    useStore.getState().editConsole((c) => moveChannel(c, p.source!, p.dests[0]))
    set((x) => void ((x.source = null), (x.dests = [])))
  }
  const destLabel = copy ? 'DESTINATION CHs (Multiple Selection)' : 'DESTINATION CH'
  return (
    <div className="cs-body">
      <div className="cs-left">
        <Field label="SOURCE CH" active={src === null} onPress={() => set((x) => void ((x.source = null), (x.dests = [])))}>
          {src === null ? <span className="cs-msg">Select SOURCE CH with &apos;SEL&apos;.</span> : <FaderMap layout={layout} show={showFor(p, src)} lit={(u) => u === src} />}
        </Field>
        {busCopy && (
          <div className="cs-target">
            <div className="cs-target-label">COPY TARGET</div>
            <div className="cs-target-btns">
              <button type="button" className={`cs-tbtn ${p.module ? 'on' : ''}`} onClick={() => set((x) => void (x.module = !x.module))}>
                MODULE
                <br />
                PARAMETERS
              </button>
              <button type="button" className={`cs-tbtn ${p.withSend ? 'on' : ''}`} onClick={() => set((x) => void (x.withSend = !x.withSend))}>
                WITH
                <br />
                {copyGroup(src!) === 'mix' ? 'MIX SEND' : 'MATRIX SEND'}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="cs-arrows">
        <span>▶</span>
        <span>◀</span>
      </div>
      <div className="cs-right">
        <Field label={destLabel} active={src !== null} onPress={() => set((x) => void (x.dests = []))}>
          {src === null ? null : p.dests.length === 0 ? (
            <span className="cs-msg">Select DESTINATION {copy ? 'CHs' : 'CH'} with &apos;SEL&apos;.</span>
          ) : (
            <FaderMap layout={layout} show={showFor(p, src)} lit={(u) => p.dests.includes(u)} />
          )}
        </Field>
        <button type="button" className="cs-exec" disabled={!canExecute(p)} onClick={run}>
          {copy ? 'COPY' : 'MOVE'}
        </button>
      </div>
    </div>
  )
}

function Default({ p }: { p: CS }) {
  const run = () => {
    if (!canExecute(p)) return
    useStore.getState().editConsole((c) => defaultChannels(c, p.dests))
    set((x) => void (x.dests = [])) // RM p84 NOTE: TARGET CHs is empty after initialization
  }
  return (
    <div className="cs-body cs-default">
      <Field label="TARGET CHs [Multiple Selection]" active onPress={() => set((x) => void (x.dests = []))}>
        <FaderMap layout="all" show={() => true} lit={(u) => p.dests.includes(u)} />
      </Field>
      <button type="button" className="cs-exec" disabled={!canExecute(p)} onClick={run}>
        DEFAULT
      </button>
    </div>
  )
}

export function ChSortWindow() {
  const p = useStore((s) => s.surface.popup) as CS
  const close = () => useStore.getState().closePopup()
  const help =
    p.mode === 'default'
      ? ["Select TARGET CHs with 'SEL',", 'and press DEFAULT button.']
      : [`Select SOURCE CH and DESTINATION ${p.mode === 'copy' ? 'CHs' : 'CH'} with 'SEL' ,`, `and press ${p.mode === 'copy' ? 'COPY' : 'MOVE'} button.`]
  return (
    <div className="ga cs">
      <div className="ga-title">
        <span>{TITLES[p.mode]}</span>
        <button type="button" className="ga-x" onClick={close}>
          ✕
        </button>
      </div>
      <div className={`cs-help ${p.mode === 'default' ? 'center' : ''}`}>
        <span className="chs-q">?</span>
        <span>
          {help[0]}
          <br />
          {help[1]}
        </span>
      </div>
      {p.mode === 'default' ? <Default p={p} /> : <CopyMove p={p} />}
      <button type="button" className="chs-close ga-close" onClick={close}>
        CLOSE
      </button>
    </div>
  )
}
