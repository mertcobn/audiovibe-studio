// OUTPUT PORT window (RM p19) and the CH SELECT window it opens (RM p19-20).

import { channelLabel } from '../../../model/ids'
import {
  OUT_PORT_DELAY_MAX,
  OUT_PORT_GAIN_MAX,
  OUT_PORT_GAIN_MIN,
  OUTPUT_PORT_PAGES,
  portName,
  pressPortSource,
  SOURCE_CATEGORIES,
  sourceButtonText,
} from '../../../model/patch'
import type { Popup } from '../../../model/surface'
import { useStore } from '../../store'
import { knobAngle } from '../../params'
import { ScreenButton, ScreenKnob } from '../widgets'
import { CategoryList, PortButton, Window } from './Window'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { delayUnitLabel, formatDelay } from '../../../model/delay'
import { DelayScaleButton, DelayScaleWindow } from './DelayScale'

const DANTE_PAGES = 8

/** Name shown on the channel select button: channel label and name, or the direct out. */
function SourceName({ src }: { src: string | null }) {
  const c = useStore((s) => s.console)
  if (!src) return <div className="op-src empty">----</div>
  const ch = c.channels[src]
  if (ch) {
    return (
      <div className="op-src">
        <div>{channelLabel(src)}</div>
        <div className="op-src-name">{ch.name}</div>
      </div>
    )
  }
  const [a, b] = sourceButtonText(src)
  return (
    <div className="op-src">
      <div>{a}</div>
      <div className="op-src-name">{b}</div>
    </div>
  )
}

function PortColumn({ port, col }: { port: string; col: number }) {
  const c = useStore((s) => s.console)
  useKnobFocusSubscription()
  const { editPatch, editSurface } = useStore.getState()
  const st = c.patch.outPort[port]
  const scale = c.setup.delayScale
  const src = c.patch.output[port]
  return (
    <div className="op-col">
      <div className="op-port">{portName(port)}</div>
      <button type="button" className="op-src-btn" onClick={() => editSurface((s) => void (s.chSelect = { port, category: -1 }))}>
        <SourceName src={src} />
        <span className="sb-popup" />
      </button>
      <div className="op-delay">
        <div className="op-ms">{st.delayMs.toFixed(2)}ms</div>
        <ScreenKnob
          color="blue"
          size={34}
          angle={knobAngle(st.delayMs, 0, OUT_PORT_DELAY_MAX)}
          value={scale.unit === 'ms' ? undefined : formatDelay(st.delayMs, scale)}
          caption={scale.unit === 'ms' ? undefined : delayUnitLabel(scale)}
          {...knobFocus('op:delay', `delay@${col}`)}
        />
      </div>
      <ScreenButton variant="on" on={st.delayOn} className="op-btn" onPress={() => editPatch((p) => void (p.outPort[port].delayOn = !p.outPort[port].delayOn))}>
        DELAY
      </ScreenButton>
      <ScreenButton variant="on" on={st.phase} className={`op-btn ${st.phase ? 'phase-on' : ''}`} onPress={() => editPatch((p) => void (p.outPort[port].phase = !p.outPort[port].phase))}>
        ø
      </ScreenButton>
      <ScreenKnob color="white" size={30} angle={knobAngle(st.gain, OUT_PORT_GAIN_MIN, OUT_PORT_GAIN_MAX)} value={st.gain.toFixed(1)} caption="GAIN" {...knobFocus('op:gain', `gain@${col}`)} />
      <div className="op-meter">
        {['OVER', '-3', '-6', '-9', '-12', '-15', '-18', '-24', '-30', '-40', '-50', '-60'].map((m) => (
          <div key={m}>{m}</div>
        ))}
      </div>
    </div>
  )
}

export function OutputPortWindow() {
  const popup = useStore((s) => s.surface.popup) as Extract<Popup, { kind: 'OUTPUT_PORT' }>
  const chSelect = useStore((s) => s.surface.chSelect)
  const { editPopup } = useStore.getState()
  const page = OUTPUT_PORT_PAGES[popup.page]
  const second = popup.page >= DANTE_PAGES
  const tabs = second ? OUTPUT_PORT_PAGES.slice(DANTE_PAGES) : OUTPUT_PORT_PAGES.slice(0, DANTE_PAGES)
  const offset = second ? DANTE_PAGES : 0
  const setPage = (n: number) => editPopup((p) => p.kind === 'OUTPUT_PORT' && void (p.page = n))
  return (
    <Window
      title="OUTPUT PORT"
      blue
      titleExtra={<DelayScaleButton />}
    >
      <div className="op-body">
        <div className="op-cols">
          {/* Knob ids carry the column: multifunction knob n and TOUCH AND TURN reach column n (RM p19) */}
          {page.ports.map((p, i) => (
            <PortColumn key={p} port={p} col={i} />
          ))}
        </div>
        <div className="op-tabs" data-pages="window">
          {second && (
            <button type="button" className="op-tab more" onClick={() => setPage(0)}>
              ◂ DANTE
            </button>
          )}
          {tabs.map((t, i) => (
            <button key={t.label} type="button" className={`op-tab ${popup.page === i + offset ? 'on' : ''}`} onClick={() => setPage(i + offset)}>
              {t.label}
            </button>
          ))}
          {!second && (
            <button type="button" className="op-tab more" onClick={() => setPage(DANTE_PAGES)}>
              SLOT ▸
            </button>
          )}
        </div>
      </div>
      {chSelect && <ChSelectWindow />}
      {popup.scale && <DelayScaleWindow />}
    </Window>
  )
}

/** CH SELECT: pick the source channel for an output port (RM p19-20). */
function ChSelectWindow() {
  const sel = useStore((s) => s.surface.chSelect)!
  const c = useStore((s) => s.console)
  const { editSurface, editPatch } = useStore.getState()
  const src = c.patch.output[sel.port]
  const auto = Math.max(0, SOURCE_CATEGORIES.findIndex((x) => src !== null && x.ports.includes(src)))
  const catIdx = sel.category < 0 ? auto : sel.category
  const cat = SOURCE_CATEGORIES[catIdx]
  const ports = OUTPUT_PORT_PAGES.flatMap((p) => p.ports)
  const step = (d: number) => {
    const i = ports.indexOf(sel.port)
    editSurface((s) => void (s.chSelect = { port: ports[(i + d + ports.length) % ports.length], category: catIdx }))
  }
  const [t, b] = src ? sourceButtonText(src) : ['----', '']
  return (
    <div className="ch-select">
      <div className="chs-title">CH SELECT</div>
      <div className="chs-help">
        <span className="chs-q">?</span> Select candidate.
      </div>
      <div className="chs-top">
        <PortButton top={t} bottom={b} on={!!src} />
        <span className="pn-arrow">▶</span>
        <div className="pn-step">
          <button type="button" className="sb step" onClick={() => step(-1)}>
            –
          </button>
          <div className="chs-port">{portName(sel.port)}</div>
          <button type="button" className="sb step" onClick={() => step(1)}>
            +
          </button>
        </div>
      </div>
      <div className="pn-select">
        <CategoryList items={SOURCE_CATEGORIES.map((x) => x.label)} selected={catIdx} onSelect={(i) => editSurface((s) => void (s.chSelect = { ...s.chSelect!, category: i }))} />
        <div className={`port-grid ${cat.ports.length > 32 ? 'long' : ''}`}>
          {cat.ports.map((p) => {
            const [pt, pb] = sourceButtonText(p)
            return <PortButton key={p} top={pt} bottom={pb} on={src === p} onPress={() => editPatch((x) => pressPortSource(x, sel.port, p))} />
          })}
        </div>
      </div>
      <button type="button" className="chs-close" onClick={() => editSurface((s) => void (s.chSelect = null))}>
        CLOSE
      </button>
    </div>
  )
}
