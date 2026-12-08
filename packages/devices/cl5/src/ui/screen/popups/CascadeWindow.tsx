// CASCADE window (RM p221-222 screenshots): CASCADE IN PATCH / OUT PATCH pages, CASCADE LINK MODE,
// CASCADE COMM PORT and the PORT SELECT window of a bus.

import { useStore } from '../../store'
import { PortButton } from './Window'
import { PortSelectFrame } from './DanteWindows'
import { SEND_GROUP_COLORS } from '../../labels'
import type { Popup } from '../../../model/surface'
import { CASCADE_BUSES, cascadeBusName, setCascadeIn, setCascadeOut, type CascadeSetup } from '../../../model/cascade'
import { portButtonText, portName, slot, SLOT_CHANNELS, SLOT_COUNT } from '../../../model/patch'

type CP = Extract<Popup, { kind: 'CASCADE' }>

const set = (fn: (p: CP) => void) => useStore.getState().editPopup((p) => p.kind === 'CASCADE' && void fn(p))
// MIXER SETUP permission (RM p195 7); console memory, not scene data
const editCascade = (fn: (c: CascadeSetup) => void) => useStore.getState().permit((l) => l.system['MIXER SETUP']) && useStore.getState().editMonitor((c) => void fn(c.system.cascade))

function BusPatch({ bus, port }: { bus: string; port: string | null }) {
  return (
    <div className="cas-bus">
      <button type="button" className="cas-patch" onClick={() => set((p) => void ((p.bus = bus), (p.category = -1)))}>
        {port ? portName(port) : '----'}
        <span className="sb-popup" />
      </button>
      <span className="cas-name">{cascadeBusName(bus)}</span>
    </div>
  )
}

function Group({ buses, patch, color }: { buses: string[]; patch: Record<string, string | null>; color: string }) {
  return (
    <div className={`cas-group ${color}`}>
      {buses.map((b) => (
        <BusPatch key={b} bus={b} port={patch[b]} />
      ))}
    </div>
  )
}

function CascadePortSelect({ p, c }: { p: CP; c: CascadeSetup }) {
  const bus = p.bus!
  const patch = p.tab === 'in' ? c.inPatch : c.outPatch
  const cur = patch[bus]
  const cat = p.category >= 0 ? p.category : cur ? Number(cur[4]) - 1 : 0
  const i = CASCADE_BUSES.indexOf(bus)
  return (
    <PortSelectFrame
      current={portName(cur)}
      currentOn={!!cur}
      name={cascadeBusName(bus)}
      onStep={(d) => set((x) => void (x.bus = CASCADE_BUSES[(i + d + CASCADE_BUSES.length) % CASCADE_BUSES.length]))}
      categories={Array.from({ length: SLOT_COUNT }, (_, s) => `SLOT ${s + 1}`)}
      category={cat}
      onCategory={(k) => set((x) => void (x.category = k))}
      onClose={() => set((x) => void (x.bus = null))}
    >
      {Array.from({ length: SLOT_CHANNELS }, (_, n) => {
        const port = slot(cat + 1, n + 1)
        const [a, b] = portButtonText(port)
        // OUT: the bus already sent from this port (TODO(verify): how the console marks it)
        const user = p.tab === 'out' ? CASCADE_BUSES.find((x) => x !== bus && c.outPatch[x] === port) : undefined
        return <PortButton key={port} top={a} bottom={b} info={user ? cascadeBusName(user) : undefined} on={cur === port} onPress={() => editCascade((x) => (p.tab === 'in' ? setCascadeIn(x, bus, port) : setCascadeOut(x, bus, port)))} />
      })}
    </PortSelectFrame>
  )
}

export function CascadeWindow({ p }: { p: CP }) {
  const c = useStore((s) => s.console.system.cascade)
  const { closePopup } = useStore.getState()
  const patch = p.tab === 'in' ? c.inPatch : c.outPatch
  // colours of four-bus groups, as the SEND buttons (RM p221 screenshot)
  const color = (k: number) => `cas-${SEND_GROUP_COLORS[k % 4]}`
  const pairs = (ids: string[]) => Array.from({ length: ids.length / 2 }, (_, k) => ids.slice(k * 2, k * 2 + 2))
  const left = CASCADE_BUSES.slice(0, 16)
  const mid = CASCADE_BUSES.slice(16, 32)
  const choice = <T extends string>(value: T, opts: T[], onPick: (v: T) => void) => (
    <div className="cas-choice">
      {opts.map((o) => (
        <button key={o} type="button" className={`cas-cbtn ${value === o ? 'on' : ''}`} onClick={() => onPick(o)}>
          {o}
        </button>
      ))}
    </div>
  )
  return (
    <div className="window window-blue cas-win">
      <div className="win-title">
        <span>CASCADE</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="cas-head">{p.tab === 'in' ? 'CASCADE IN PATCH' : 'CASCADE OUT PATCH'}</div>
      <div className="cas-body">
        <div className="cas-col">
          {pairs(left).map((pr, k) => (
            <Group key={pr[0]} buses={pr} patch={patch} color={color(Math.floor(k / 2))} />
          ))}
        </div>
        <div className="cas-col">
          {pairs(mid).map((pr, k) => (
            <Group key={pr[0]} buses={pr} patch={patch} color={color(Math.floor(k / 2))} />
          ))}
        </div>
        <div className="cas-col right">
          <div className="cas-box">
            <div className="cas-boxtitle">CASCADE LINK MODE</div>
            {choice(c.linkMode, ['OFF', 'CUE', 'ALL'], (v) => editCascade((x) => void (x.linkMode = v)))}
          </div>
          <div className="cas-box">
            <div className="cas-boxtitle">CASCADE COMM PORT</div>
            {/* TODO(verify): the dialog when MIDI is already used for MIDI messages (RM p221 NOTE) */}
            {choice(c.commPort, ['NONE', 'MIDI', 'SLOT1'], (v) => editCascade((x) => void (x.commPort = v)))}
          </div>
          <div className="cas-spacer" />
          <Group buses={['STL', 'STR']} patch={patch} color="cas-gray" />
          <Group buses={['MONO']} patch={patch} color="cas-gray" />
          <Group buses={['CUEL', 'CUER']} patch={patch} color="cas-gray" />
        </div>
      </div>
      <div className="win-tabs" data-pages="window">
        <button type="button" className={`win-tab ${p.tab === 'in' ? 'on' : ''}`} onClick={() => set((x) => void (x.tab = 'in'))}>
          CASCADE IN PATCH
        </button>
        <button type="button" className={`win-tab ${p.tab === 'out' ? 'on' : ''}`} onClick={() => set((x) => void (x.tab = 'out'))}>
          CASCADE OUT PATCH
        </button>
      </div>
      {p.bus && <CascadePortSelect p={p} c={c} />}
    </div>
  )
}
