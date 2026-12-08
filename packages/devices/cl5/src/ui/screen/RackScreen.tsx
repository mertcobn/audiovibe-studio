// VIRTUAL RACK screen (RM p125-127; layout of the RM p125 and p145 screenshots) and the CH SELECT
// window of its INPUT/OUTPUT PATCH buttons (RM p126). Processing is not modeled: GEQ, PEQ,
// effect and Premium parameters are shown, the rack passes its input unprocessed.

import type { CSSProperties, ReactNode } from 'react'
import { useStore } from '../store'
import type { ConsoleState } from '../../model/console'
import { channelLabel } from '../../model/ids'
import {
  coveredBy,
  effectType,
  parseRackPort,
  pressRackInput,
  pressRackOutput,
  rackIn,
  rackInputCategories,
  rackModule,
  rackOut,
  rackOutputCategories,
  rackOutputDests,
  rackSides,
  sideLabel,
  type RackKind,
  type RackSide,
} from '../../model/rack'
import type { SurfaceState } from '../../model/surface'
import { CategoryList, PortButton } from './popups/Window'
import { channelButtonText, openGeqUnit, openPeqUnit, openPremiumUnit, rackTitle, safeIndex, safeList } from './rackUi'
import { premiumTypeLine } from '../../model/premium'
import { RackMeters } from './RackMeters'
import { EffectIcon } from './EffectIcon'
import { PremiumIcon } from './PremiumIcon'
import type { PremiumType } from '../../model/rack'

const TABS: { id: SurfaceState['rackTab']; label: string }[] = [
  { id: 'geq1', label: 'GEQ 1-8' },
  { id: 'geq2', label: 'GEQ 9-16' },
  { id: 'fx', label: 'EFFECT' },
  { id: 'premium', label: 'PREMIUM' },
]

/** Text of a patch button: the channel (or insert point) and its name, or NO ASSIGN. */
function patchText(c: ConsoleState, src: string | null | undefined): [string, string] | null {
  if (!src) return null
  const m = /^INS([12]):(.+)$/.exec(src)
  const id = m ? m[2] : src
  const ch = c.channels[id]
  if (!ch) return null
  return [m ? `INS${m[1]} ${channelLabel(id)}` : channelLabel(id), ch.name]
}

function PatchButton(props: { text: [string, string] | null; onPress: () => void }) {
  return (
    <button type="button" className="vr-patch" onClick={props.onPress}>
      {props.text ? (
        <>
          <span className="vr-patch-top">{props.text[0]}</span>
          <span className="vr-patch-name">{props.text[1]}</span>
        </>
      ) : (
        <span className="vr-patch-none">NO ASSIGN</span>
      )}
      <span className="sb-popup" />
    </button>
  )
}

/** IN/OUT meters of a rack: one column per unit (A B) or one for both sides of a stereo rack. */
function Meters(props: { kind: RackKind; n: number; ab?: boolean; red?: boolean; single?: boolean }) {
  const io = (f: typeof rackIn) => {
    const [l, r] = [f(props.kind, props.n, 'L'), f(props.kind, props.n, 'R')]
    return props.single ? [[l]] : props.ab ? [[l], [r]] : [[l, r]]
  }
  return <RackMeters ins={io(rackIn)} outs={io(rackOut)} foot={props.ab ? 'A B' : undefined} red={props.red} />
}

/** A row of GEQ band sliders; the white marks show each band's gain (RM p127). */
function GeqBands(props: { bands: number[]; labels?: boolean; compact?: boolean }) {
  return (
    <div className={`vr-bands ${props.compact ? 'compact' : ''}`}>
      <div className="vr-band-row">
        {props.bands.map((g, i) => (
          <span key={i}>
            <i style={{ top: `${((15 - g) / 30) * 100}%` }} />
          </span>
        ))}
      </div>
      {props.labels && (
        <div className="vr-freqs">
          <span>100</span>
          <span>1k</span>
          <span>10k</span>
        </div>
      )}
    </div>
  )
}

function OnLamp({ on }: { on: boolean }) {
  return <span className={`vr-on ${on ? 'lit' : ''}`}>ON</span>
}

/** Container contents for a module (RM p127, p139, p145). */
export function RackContainer({ kind, n, state }: { kind: RackKind; n: number; state?: ConsoleState }) {
  const live = useStore((s) => s.console)
  const c = state ?? live
  const m = rackModule(c, kind, n)
  if (m === 'BLANK') return <div className={`vr-unit vr-blank ${kind === 'premium' ? 'vr-silver' : ''}`} />
  if (m === '31BandGEQ') {
    const r = kind === 'geq' ? c.racks.geq[n - 1] : c.racks.fx[n - 1]
    const on = r.on[0]
    return (
      <div className="vr-unit">
        <div className="vr-geq31">
          <GeqBands bands={r.bands[0]} labels />
          <OnLamp on={on} />
        </div>
        <Meters kind={kind} n={n} single />
        <span className="vr-pop" />
      </div>
    )
  }
  if (m === 'Flex15GEQ' || m === '8BandPEQ') {
    const r = kind === 'geq' ? c.racks.geq[n - 1] : c.racks.fx[n - 1]
    const peq = m === '8BandPEQ'
    return (
      <div className={`vr-unit ${peq ? 'vr-peq' : ''}`}>
        <div className="vr-ab">
          {(['A', 'B'] as const).map((u, i) => (
            <div key={u} className="vr-ab-row">
              <b>{u}</b>
              {peq ? <div className="vr-peq-graph" /> : <GeqBands bands={r.bands[i]} compact />}
              <OnLamp on={r.on[i]} />
            </div>
          ))}
        </div>
        <Meters kind={kind} n={n} ab red={peq} />
        <span className="vr-pop" />
      </div>
    )
  }
  if (m === 'EFFECT') {
    const r = c.racks.fx[n - 1]
    const t = effectType(r.effect)
    return (
      <div className="vr-unit">
        <div className="vr-fx">
          <EffectIcon type={t.type} className="vr-fx-icon" />
          <div className="vr-fx-text">
            <b>{r.fx.title}</b>
            <span>{t.type}</span>
            <span>[{t.ins}IN/2OUT]</span>
          </div>
        </div>
        <span className={`vr-bypass ${r.bypass ? 'lit' : ''}`}>BYPASS</span>
        <Meters kind={kind} n={n} />
        <span className="vr-pop" />
      </div>
    )
  }
  if (m === '16chAutomixer' || m === '8chAutomixer') {
    // The Dugan logo is a trademark: the panel only names the module (plan §12 item 3)
    return (
      <div className="vr-unit vr-automix">
        <div className="vr-automix-title">{m === '16chAutomixer' ? '16ch Automixer' : '8ch Automixer'}</div>
        <span className="vr-pop" />
      </div>
    )
  }
  const p = c.racks.premium[n - 1]
  return (
    <div className="vr-unit vr-silver">
      <div className="vr-fx vr-pr">
        <PremiumIcon type={m as PremiumType} className="vr-fx-icon vr-pr-icon" />
        <div className="vr-fx-text">
          <b>{p.title[0]}</b>
          <span>{premiumTypeLine(m, p.mount)}</span>
          <span>[2IN/2OUT]</span>
        </div>
      </div>
      <span className={`vr-bypass ${p.bypass[0] || (p.mount === 'DUAL' && p.bypass[1]) ? 'lit' : ''}`}>BYPASS</span>
      <Meters kind={kind} n={n} ab={p.mount === 'DUAL'} />
      <span className="vr-pop" />
    </div>
  )
}

/** Pressing a container: an empty rack opens RACK MOUNTER (RM p127); an edit window otherwise. */
function openContainer(c: ConsoleState, kind: RackKind, n: number): void {
  const owner = coveredBy(c, kind, n) ?? n
  const m = rackModule(c, kind, owner)
  const { openPopup } = useStore.getState()
  if (m === 'BLANK') {
    openMounter(c, kind, owner)
    return
  }
  if (m === '31BandGEQ' || m === 'Flex15GEQ') {
    openGeqUnit({ kind: kind as 'geq' | 'fx', n: owner, u: 0 })
    return
  }
  if (m === '8BandPEQ') {
    openPeqUnit({ kind: kind as 'geq' | 'fx', n: owner, u: 0 })
    return
  }
  if (m === 'EFFECT') {
    openPopup({ kind: 'EFFECT_EDIT', n: owner, typeWin: false, lib: null, confirm: false })
    return
  }
  if (m.endsWith('Automixer')) {
    openPopup({ kind: 'AUTOMIXER_EDIT', bank: 0, confirm: false })
    return
  }
  openPremiumUnit({ n: owner, u: 0 })
}

function openMounter(c: ConsoleState, kind: RackKind, n: number): void {
  const m = rackModule(c, kind, n)
  const mount = kind === 'premium' ? c.racks.premium[n - 1].mount : 'DUAL'
  useStore.getState().openPopup({ kind: 'RACK_MOUNTER', rack: kind, n, module: m, mount })
}

function RackRow({ kind, n, row }: { kind: RackKind; n: number; row: number }) {
  const c = useStore((s) => s.console)
  const { editSurface, editConsole } = useStore.getState()
  const safes = safeList(c, kind)
  const covered = coveredBy(c, kind, n)
  const span = covered === null ? spanOf(c, kind, n) : 0
  const sides = rackSides(c, kind, n)
  const at = (col: number, extra?: CSSProperties): CSSProperties => ({ gridRow: row, gridColumn: col, ...extra })
  const sideCell = (side: RackSide, output: boolean): ReactNode => {
    if (!sides.includes(side)) return null
    const port = output ? rackOut(kind, n, side) : rackIn(kind, n, side)
    const text = output ? patchText(c, rackOutputDests(c, port)[0]) : patchText(c, c.patch.output[port])
    const label = sideLabel(c, kind, n, side)
    return (
      <div className={`vr-side ${output ? 'out' : ''}`}>
        {!output && <span className="vr-lr">{sides.length > 1 ? label : ''}</span>}
        {output && <span className="vr-arrow">▶</span>}
        <PatchButton text={text} onPress={() => editSurface((s) => void (s.rackSelect = { port, category: -1 }))} />
        {!output && <span className="vr-arrow">▶</span>}
        {output && <span className="vr-lr">{sides.length > 1 ? label : ''}</span>}
      </div>
    )
  }
  return (
    <>
      <div className="vr-mount-cell" style={at(1)}>
        <button type="button" className="sb vr-mount" onClick={() => openMounter(c, kind, covered ?? n)}>
          {rackTitle(kind)}
          <br />
          {n}
          <br />
          MOUNT
          <span className="sb-popup" />
        </button>
        <div className="vr-safes">
          {[0, 1].map((ab) => {
            const i = safeIndex(n, ab)
            return (
              <button key={ab} type="button" className={`sb vr-safe ${safes[i] ? 'sb-lit' : ''}`} onClick={() => editConsole((x) => void (safeList(x, kind)[i] = !safeList(x, kind)[i]))}>
                SAFE
              </button>
            )
          })}
        </div>
      </div>
      <div className="vr-io" style={at(2)}>
        {sideCell('L', false)}
        {sideCell('R', false)}
      </div>
      {span > 0 && (
        <div className="vr-slot" style={{ gridRow: `${row} / span ${span}`, gridColumn: 3 }} onClick={() => openContainer(c, kind, n)}>
          <RackContainer kind={kind} n={n} />
        </div>
      )}
      <div className="vr-io" style={at(4)}>
        {sideCell('L', true)}
        {sideCell('R', true)}
      </div>
    </>
  )
}

/** Rows a container spans (an automixer or a U76 covers the racks below it). */
function spanOf(c: ConsoleState, kind: RackKind, n: number): number {
  let k = 1
  while (n + k <= (kind === 'geq' ? 16 : 8) && coveredBy(c, kind, n + k) === n) k++
  return k
}

export function RackScreen() {
  const tab = useStore((s) => s.surface.rackTab)
  // a window opened from the rack (GEQ EDIT…) shows its own CH SELECT
  const rackSelect = useStore((s) => s.surface.rackSelect && !s.surface.popup)
  const { editSurface } = useStore.getState()
  const kind: RackKind = tab === 'fx' ? 'fx' : tab === 'premium' ? 'premium' : 'geq'
  const first = tab === 'geq2' ? 9 : 1
  return (
    <div className="mt-screen vr-screen">
      <div className="mt-head" data-pages="screen">
        <span>VIRTUAL RACK</span>
        {TABS.map((t) => (
          <button key={t.id} type="button" className={`mt-tab ${tab === t.id ? 'on' : ''}`} onClick={() => editSurface((s) => void ((s.rackTab = t.id), (s.rackSelect = null)))}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="vr-grid">
        {Array.from({ length: 8 }, (_, i) => (
          <RackRow key={`${kind}${first + i}`} kind={kind} n={first + i} row={i + 1} />
        ))}
      </div>
      {rackSelect && <RackChSelect />}
    </div>
  )
}

/** CH SELECT for a rack INPUT/OUTPUT PATCH button (RM p126 screenshots). */
export function RackChSelect() {
  const sel = useStore((s) => s.surface.rackSelect)!
  const c = useStore((s) => s.console)
  const { editSurface, editConsole } = useStore.getState()
  const r = parseRackPort(sel.port)!
  const output = !r.input
  const cats = output ? rackOutputCategories(r.kind, r.n) : rackInputCategories(r.kind, r.n)
  const current = output ? rackOutputDests(c, sel.port) : [c.patch.output[sel.port]].filter((x): x is string => !!x)
  const auto = Math.max(0, cats.findIndex((k) => current.some((x) => k.ports.includes(x))))
  const catIdx = sel.category < 0 ? auto : sel.category
  const cat = cats[catIdx]
  // − / + steps through the rack sides (RM p126 screenshot: GEQ 1A, 31BandGEQ)
  const ports = rackPortsInOrder(c, r.kind, r.input)
  const step = (d: number) => {
    const i = ports.indexOf(sel.port)
    editSurface((s) => void (s.rackSelect = { port: ports[(i + d + ports.length) % ports.length], category: -1 }))
  }
  const m = rackModule(c, r.kind, coveredBy(c, r.kind, r.n) ?? r.n)
  const unit = `${rackTitle(r.kind)} ${r.n}${m === '31BandGEQ' ? 'A' : sideLabel(c, r.kind, r.n, r.side)}`
  const sub = m === 'EFFECT' ? effectType(c.racks.fx[r.n - 1].effect).type : m
  const shown = patchText(c, current[0])
  const currentBtn = <PortButton top={shown ? shown[0] : '----'} bottom={shown ? shown[1] : ''} on={!!shown} />
  const rack = (
    <div className="pn-step">
      <button type="button" className="sb step" onClick={() => step(-1)}>
        –
      </button>
      <div className="chs-port">
        <div>{unit}</div>
        <div className="op-src-name">{sub}</div>
      </div>
      <button type="button" className="sb step" onClick={() => step(1)}>
        +
      </button>
    </div>
  )
  return (
    <div className="ch-select vr-chs">
      <div className="chs-title">CH SELECT</div>
      <div className="chs-help">
        <span className="chs-q">?</span> Select candidate.
      </div>
      <div className="chs-top">
        {output ? rack : currentBtn}
        <span className="pn-arrow">▶</span>
        {output ? currentBtn : rack}
      </div>
      <div className="pn-select">
        <CategoryList
          items={cats.map((k) => (
            <span key={k.label} className="vr-cat">
              {k.label.replace(/ (CH|MIX|ST)/, '\n$1')}
            </span>
          ))}
          selected={catIdx}
          onSelect={(i) => editSurface((s) => void (s.rackSelect = { ...s.rackSelect!, category: i }))}
        />
        <div className="port-grid">
          {cat.ports.map((p) => {
            const [top, bottom] = channelButtonText(/^INS/.test(p) ? p.split(':')[1] : p)
            return (
              <PortButton
                key={p}
                top={top}
                bottom={bottom}
                on={current.includes(p)}
                onPress={() => editConsole((x) => (output ? pressRackOutput(x, sel.port, p) : pressRackInput(x, sel.port, p)))}
              />
            )
          })}
        </div>
      </div>
      <button type="button" className="chs-close" onClick={() => editSurface((s) => void (s.rackSelect = null))}>
        CLOSE
      </button>
    </div>
  )
}

/** Patchable rack ports of a kind, in rack order. */
function rackPortsInOrder(c: ConsoleState, kind: RackKind, input: boolean): string[] {
  const count = kind === 'geq' ? 16 : 8
  const out: string[] = []
  for (let n = 1; n <= count; n++) for (const side of rackSides(c, kind, n)) out.push(input ? rackIn(kind, n, side) : rackOut(kind, n, side))
  return out
}
