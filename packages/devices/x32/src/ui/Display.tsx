// The X32's 7" main display (800 × 480, UM p43-50), scaled into the bezel. HOME shows the selected
// channel (UM p46: In, Gate, EQ, Dyn, Out, Sends) with the six encoder fields; METERS shows every
// channel, bus and main LR. The curves are the mixer's own filters and dynamics (params.ts).

import { useEffect, useState } from 'react'
import { dynCurve } from '@audiovibe/cl5/dsp/dynDsp'
import { dynSettings, eqResponse, gateSettings } from '../audio/params'
import { defaultName, OFF_DB, stripIndex, type X32State } from '../model/state'
import { x32Meters } from '../audio/engine'
import { faderPos } from '../model/fader'
import { stripNumber } from '../model/banks'
import { selection } from './selection'
import { headAmp } from '../model/patch'
import { cueNumber } from '../model/cues'
import { encoders, INIT_ITEMS, SYSTEM, SETUP_TAB, TABS } from './screen/specs'
import { AssignPage, EffectsPage, HomeDetail, LibraryPage, LibraryTabs, MetersPage, MonitorPage, MuteGroupPage, PreampsPage, RoutingPage, ScenesPage, ScribblePage, SetupPage, UsbPage, UtilityPage } from './screen/Pages'
import { Rta } from './screen/Rta'
import { useStore } from 'zustand'
import { clock, usbStore } from '../audio/usb'

const W = 800
const H = 480
const FREQS = Array.from({ length: 96 }, (_, i) => 20 * Math.pow(1000, i / 95))

/** The console's clock: the computer's, moved by SETUP › global's time (setup.clockOffset). */
function useClock(offset: number): string {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  return new Date(now + offset).toTimeString().slice(0, 8)
}

/** A column of the HOME page: title on top, the rest below (light blue panel, X32 screen). */
function Col({ x, w, title, children }: { x: number; w: number; title: string; children?: React.ReactNode }) {
  return (
    <g transform={`translate(${x} 96)`}>
      <rect width={w} height={243} rx={6} className="x32d-col" />
      <text x={w / 2} y={22} className="x32d-coltitle">{title}</text>
      {children}
    </g>
  )
}

/** The yellow (on) / dark (off) tag under a column's graph. */
function Tag({ x, w, on, label }: { x: number; w: number; on: boolean; label: string }) {
  return (
    <g>
      <rect x={x} y={137} width={w} height={18} rx={2} className={on ? 'x32d-tag is-on' : 'x32d-tag'} />
      <text x={x + w / 2} y={151} className={on ? 'x32d-tagtext is-on' : 'x32d-tagtext'}>{label}</text>
    </g>
  )
}

/** A white value field. */
function Field({ x, w, y = 164, value }: { x: number; w: number; y?: number; value: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={15} className="x32d-field" />
      <text x={x + w / 2} y={y + 12} className="x32d-fieldtext" {...(value.length * 6.4 > w ? { textLength: w - 4, lengthAdjust: 'spacingAndGlyphs' as const } : {})}>{value}</text>
    </g>
  )
}

/** The small knob icon with its yellow arc (0-1). */
function Dial({ cx, cy, t, r = 13 }: { cx: number; cy: number; t: number; r?: number }) {
  const a0 = (-225 * Math.PI) / 180
  const a1 = ((-225 + 270 * Math.max(0, Math.min(1, t))) * Math.PI) / 180
  const big = 270 * t > 180 ? 1 : 0
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} className="x32d-dial" />
      {t > 0.005 && <path d={`M${cx + Math.cos(a0) * (r + 2)} ${cy + Math.sin(a0) * (r + 2)}A${r + 2} ${r + 2} 0 ${big} 1 ${cx + Math.cos(a1) * (r + 2)} ${cy + Math.sin(a1) * (r + 2)}`} className="x32d-dialarc" />}
      <line x1={cx} y1={cy} x2={cx + Math.cos(a1) * (r - 2)} y2={cy + Math.sin(a1) * (r - 2)} className="x32d-dialmark" />
    </g>
  )
}

/** A dynamics curve (in/out, −60…0 dB) in a w × h box. */
function DynGraph({ x, y, w, h, settings, on }: { x: number; y: number; w: number; h: number; settings: ReturnType<typeof gateSettings>; on: boolean }) {
  const pts = Array.from({ length: 41 }, (_, i) => {
    const inDb = -60 + (i * 60) / 40
    const out = settings ? Math.max(-60, Math.min(0, dynCurve(settings, inDb))) : inDb
    return `${x + ((inDb + 60) / 60) * w},${y + (-out / 60) * h}`
  })
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} className="x32d-graph" />
      <polyline points={pts.join(' ')} className={on ? 'x32d-curve' : 'x32d-curve is-off'} />
    </g>
  )
}

function EqGraph({ x, y, w, h, s }: { x: number; y: number; w: number; h: number; s: X32State }) {
  const sel = selection(s)
  const db = eqResponse(sel.c.eq, sel.kind === 'strip' ? sel.c.lowCut : null, FREQS)
  const pts = db.map((v, i) => `${x + (i / (FREQS.length - 1)) * w},${y + h / 2 - (Math.max(-18, Math.min(18, v)) / 18) * (h / 2)}`)
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} className="x32d-graph" />
      {s.rta.overlay > 0 && <Rta x={x} y={y} w={w} h={h} s={s} spectro={s.rta.options[4]} opacity={s.rta.overlay / 100} />}
      {[100, 1000, 10000].map((f) => {
        const gx = x + (Math.log10(f / 20) / 3) * w
        return <line key={f} x1={gx} x2={gx} y1={y} y2={y + h} className="x32d-grid" />
      })}
      <line x1={x} x2={x + w} y1={y + h / 2} y2={y + h / 2} className="x32d-grid" />
      <polyline points={pts.join(' ')} className={sel.c.eq.on ? 'x32d-curve' : 'x32d-curve is-off'} />
    </g>
  )
}

/** The In column's level (after the preamp). */
function InLevel({ k }: { k: number }) {
  const v = useStore(x32Meters, (m) => Math.round(Math.max(-99, m.stripIn[k] ?? -99)))
  const t = Math.max(0, Math.min(1, (v + 60) / 60))
  return <rect x={10} y={34 + 88 * (1 - t)} width={14} height={88 * t} className={v > -6 ? 'x32d-meter-hot' : 'x32d-meter'} />
}

const panText = (p: number) => (p === 0 ? 'C' : p < 0 ? `L${-p}` : `R${p}`)
const lvlT = (db: number) => (db <= OFF_DB ? 0 : (db + 60) / 70)

function Home({ s }: { s: X32State }) {
  const sel = selection(s)
  const strip = sel.kind === 'strip' ? sel.c : null
  // the head amp of the input the channel plays
  const ha = sel.kind === 'strip' ? s.strips[headAmp(s, sel.k)] : null
  const c = sel.c
  const pan = 'pan' in c ? c.pan : 0
  const sends = strip ? strip.sends : 'matrix' in c ? c.matrix : []
  return (
    <g>
      <rect x={22} y={88} width={772} height={290} rx={8} className="x32d-panel" />
      <Col x={30} w={98} title="In">
        <rect x={8} y={32} width={18} height={92} className="x32d-graph" />
        {strip && <InLevel k={stripIndex(s.ui.selected)} />}
        {strip && (
          <>
            {[['48V', ha!.phantom], ['Ø', strip.invert], ['Delay', strip.delay.on], ['Lo Cut', strip.lowCut.on]].map(([t, on], i) => (
              <g key={String(t)}>
                <rect x={32} y={34 + i * 22} width={11} height={11} rx={i < 2 ? 6 : 1} className={on ? 'x32d-check is-on' : 'x32d-check'} />
                <text x={47} y={44 + i * 22} className="x32d-small">{String(t)}</text>
              </g>
            ))}
          </>
        )}
        <Tag x={22} w={54} on={'link' in c && !!c.link} label="Link" />
        <Field x={22} w={54} value={ha ? `${ha.gain >= 0 ? '+' : ''}${ha.gain.toFixed(1)}` : ''} />
        <Dial cx={49} cy={206} t={ha ? (ha.gain + 12) / 72 : 0} />
        <text x={49} y={236} className="x32d-label">Gain</text>
      </Col>
      <Col x={131} w={104} title="Gate">
        {strip ? <DynGraph x={7} y={32} w={90} h={92} settings={gateSettings({ ...strip.gate, on: true })} on={strip.gate.on} /> : <rect x={7} y={32} width={90} height={92} className="x32d-graph" />}
        <Tag x={24} w={56} on={!!strip?.gate.on} label="Gate" />
        <Field x={24} w={56} value={strip ? strip.gate.threshold.toFixed(1) : ''} />
        <Dial cx={52} cy={206} t={strip ? (strip.gate.threshold + 80) / 80 : 0} />
        <text x={52} y={236} className="x32d-label">Thresh</text>
      </Col>
      <Col x={238} w={46} title="Ins">
        <line x1={23} y1={40} x2={23} y2={124} className="x32d-wire" />
        <circle cx={15} cy={78} r={4} className="x32d-port" />
        <circle cx={31} cy={78} r={4} className="x32d-port" />
        <Tag x={4} w={38} on={'insert' in c && c.insert > 0} label="Ins" />
      </Col>
      <Col x={287} w={162} title="EQ">
        <EqGraph x={7} y={32} w={148} h={92} s={s} />
        <Tag x={48} w={66} on={c.eq.on} label="EQ" />
      </Col>
      <Col x={452} w={104} title="Dynamics">
        <DynGraph x={7} y={32} w={90} h={92} settings={dynSettings({ ...c.dyn, on: true })} on={c.dyn.on} />
        <Tag x={24} w={56} on={c.dyn.on} label="Dyn" />
        <Field x={24} w={56} value={c.dyn.threshold.toFixed(1)} />
        <Dial cx={52} cy={206} t={(c.dyn.threshold + 60) / 60} />
        <text x={52} y={236} className="x32d-label">Thresh</text>
      </Col>
      <Col x={559} w={92} title="Out">
        <rect x={56} y={32} width={30} height={92} className="x32d-graph" />
        <rect x={63} y={32 + 80 * (1 - faderPos(c.fader))} width={16} height={12} rx={2} className="x32d-cap" />
        {'mono' in c && <><rect x={6} y={50} width={11} height={11} className={c.mono ? 'x32d-check is-on' : 'x32d-check'} /><text x={20} y={60} className="x32d-small">Mono</text></>}
        <rect x={6} y={72} width={11} height={11} className={c.mute ? 'x32d-check is-mute' : 'x32d-check'} /><text x={20} y={82} className="x32d-small">Mute</text>
        <Tag x={20} w={52} on={'lr' in c ? c.lr : true} label="LR" />
        <Field x={20} w={52} value={panText(pan)} />
        <Dial cx={46} cy={206} t={(pan + 100) / 200} />
        <text x={46} y={236} className="x32d-label">Pan</text>
      </Col>
      <g transform="translate(656 96)">
        <rect width={132} height={276} rx={6} className="x32d-col" />
        <text x={66} y={18} className="x32d-coltitle">{strip ? 'Busses' : 'Matrix'}</text>
        {sends.map((x, i) => (
          <g key={i} transform={`translate(6 ${26 + i * 15.5})`}>
            <rect width={14} height={12} rx={3} className={x.on ? 'x32d-num is-on' : 'x32d-num'} />
            <text x={7} y={10} className="x32d-numtext">{i + 1}</text>
            <rect x={18} y={1} width={100} height={10} rx={2} className="x32d-sendbg" />
            <rect x={18} y={1} width={100 * Math.max(0, lvlT(x.level))} height={10} rx={2} className="x32d-send" />
          </g>
        ))}
      </g>
      {/* SAFE, DCA, mute groups */}
      <g transform="translate(30 344)">
        <rect width={620} height={30} rx={4} className="x32d-col" />
        <text x={10} y={23} className="x32d-safe">SAFE</text>
        <text x={92} y={20} className="x32d-small">DCA</text>
        {Array.from({ length: 8 }, (_, i) => {
          const on = 'dca' in c && (c as { dca: boolean[] }).dca[i]
          return <g key={i}><rect x={124 + i * 22} y={7} width={17} height={17} rx={2} className={on ? 'x32d-num is-on' : 'x32d-num'} /><text x={132.5 + i * 22} y={20} className="x32d-numtext">{i + 1}</text></g>
        })}
        <text x={330} y={20} className="x32d-small">Mute Groups</text>
        {Array.from({ length: 6 }, (_, i) => {
          const on = 'muteGroups' in c && (c as { muteGroups: boolean[] }).muteGroups[i]
          return <g key={i}><rect x={410 + i * 26} y={7} width={18} height={17} rx={2} className={on ? 'x32d-num is-on' : 'x32d-num'} /><text x={419 + i * 26} y={20} className="x32d-numtext">{i + 1}</text></g>
        })}
      </g>
    </g>
  )
}

export function Display({ s, x, y, w, h }: { s: X32State; x: number; y: number; w: number; h: number }) {
  const clock = useClock(s.setup.clockOffset)
  const sel = selection(s)
  const id = s.ui.selected
  const { page, tab } = s.ui
  const c = sel.c
  if (s.ui.power !== 'on' || s.ui.locked) {
    // off: "safe to switch off"; starting; locked: an X (SETUP › global System)
    return (
      <svg className="x32-screen" style={{ left: x, top: y, width: w, height: h }} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="X32 display">
        <rect width={W} height={H} fill="#000" />
        {s.ui.power === 'on'
          ? <path d={`M${W / 2 - 90} ${H / 2 - 90}l180 180m0 -180l-180 180`} className="x32d-curve" strokeWidth={14} />
          : <text x={W / 2} y={H / 2} className="x32d-bigfield is-light">{s.ui.power === 'boot' ? 'X32' : 'POWER ON'}</text>}
      </svg>
    )
  }
  const encs = encoders(s)
  const tabs = TABS[page]
  const [loaded, next] = showLines(s)
  return (
    <svg className="x32-screen" style={{ left: x, top: y, width: w, height: h, filter: s.setup.lcd === 70 ? undefined : `brightness(${Math.min(1.15, 0.5 + s.setup.lcd / 140)})` }} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="X32 display">
      <rect width={W} height={H} className="x32d-bg" />
      {/* status bar: channel, scene, player, clock */}
      <rect x={4} y={4} width={98} height={60} rx={4} className="x32d-chbox" />
      <text x={10} y={18} className="x32d-chsmall">{c.name || defaultName(id)}</text>
      <circle cx={52} cy={38} r={9} className="x32d-micicon" />
      <rect x={104} y={4} width={5} height={60} className={`x32d-c-${c.color}`} />
      <text x={122} y={44} className="x32d-chnum">{stripNumber(id) || id}</text>
      <text x={180} y={30} className="x32d-scene">{loaded}</text>
      <rect x={178} y={36} width={136} height={16} rx={3} className="x32d-status" />
      <text x={184} y={48} className="x32d-statustext">{`next: ${next}`}</text>
      <rect x={320} y={8} width={176} height={44} rx={4} className="x32d-status" />
      <UsbStatus />
      <rect x={502} y={8} width={154} height={44} rx={4} className="x32d-status" />
      {/* AES50 A and B (nothing plugged), the clock (L: internal) and its rate, the card slot (X-USB) (UM p44) */}
      {([['A: -', 0, 0, false], [`L: ${s.setup.rate}`, 1, 0, true], ['B: -', 0, 1, false], ['C: X-USB', 1, 1, true]] as const).map(([t, cx, cy, ok]) => (
        <g key={t}>
          <rect x={508 + cx * 74} y={17 + cy * 18} width={7} height={7} className={ok ? 'x32d-okled is-on' : 'x32d-okled'} />
          <text x={519 + cx * 74} y={25 + cy * 18} className="x32d-statustext">{t}</text>
        </g>
      ))}
      <text x={664} y={44} className="x32d-clock">{clock.slice(0, 5)}</text>
      <text x={758} y={44} className="x32d-clocksec">{clock.slice(6, 8)}</text>
      {/* the page's tabs (PAGE ◀ ▶) */}
      {tabs.map((t, i) => {
        const tw = Math.min(112, 792 / tabs.length)
        return (
          <g key={t} transform={`translate(${8 + i * tw} 0)`}>
            <path d={`M0 88 V70 Q0 66 4 66 H${tw - 12} Q${tw - 8} 66 ${tw - 6} 70 L${tw - 4} 88 Z`} className={i === tab ? 'x32d-pagetab' : 'x32d-pagetab is-off'} />
            <text x={(tw - 4) / 2} y={83} className={i === tab ? 'x32d-pagetabtext' : 'x32d-pagetabtext is-off'}>{t}</text>
          </g>
        )
      })}
      <Body s={s} clock={clock} />
      {s.ui.confirm && (
        <g>
          <rect x={200} y={180} width={400} height={110} rx={8} className="x32d-col is-on" />
          <text x={400} y={224} className="x32d-coltitle">{confirmText(s, s.ui.confirm)}</text>
          <text x={400} y={262} className="x32d-coltitle">{s.ui.confirm.startsWith('info') ? 'OK ▶' : '◀ NO · YES ▶'}</text>
        </g>
      )}
      {/* encoder fields: what the six encoders under the screen do on this page */}
      {encs.map((e, i) => (
        <g key={i} transform={`translate(${4 + i * 133} 386)`}>
          <rect width={128} height={78} rx={5} className="x32d-enc" />
          {e.label && (
            <>
              {e.t !== undefined && <Dial cx={22} cy={30} t={e.t} r={14} />}
              <text x={e.t !== undefined ? 82 : 64} y={18} className="x32d-enclabel">{e.label}</text>
              <Field x={e.t !== undefined ? 46 : 10} w={e.t !== undefined ? 76 : 108} y={24} value={e.text} />
              <rect x={6} y={54} width={116} height={18} rx={2} className={e.on ? 'x32d-tag is-on' : 'x32d-tag'} />
              <text x={64} y={68} className={e.on ? 'x32d-tagtext is-on' : 'x32d-tagtext'}>{e.push || e.act || e.run ? e.pushLabel ?? 'push' : ''}</text>
            </>
          )}
        </g>
      ))}
    </svg>
  )
}

/** The status bar's player box: what the USB recorder does. */
function UsbStatus() {
  const u = useStore(usbStore)
  const f = u.loaded >= 0 ? u.files[u.loaded] : u.files[u.pick]
  const icon = { stop: '■', play: '▶', pause: '❚❚', rec: '●' }[u.status]
  return (
    <g>
      <text x={330} y={26} className={u.status === 'rec' ? 'x32d-statustext is-rec' : 'x32d-statustext'}>{`USB ${icon} ${u.status === 'rec' ? 'REC' : (f?.name ?? '—').slice(0, 14)}`}</text>
      <text x={330} y={44} className="x32d-statustext">{u.status === 'rec' ? clock(u.recSeconds) : `${clock(u.pos)}  -${clock(Math.max(0, u.length - u.pos))}`}</text>
    </g>
  )
}

/** The status bar's two scene lines: what is loaded and what GO loads next, in the list Show Control names. */
function showLines(s: X32State): [string, string] {
  const at = (list: ({ name: string } | null)[], k: number) => `${String(k).padStart(2, '0')}: ${list[k]?.name ?? ''}`
  const cue = (k: number) => (s.cues[k] ? `${cueNumber(s.cues[k].num)} ${s.cues[k].name}` : '')
  const mode = s.setup.showControl
  if (mode === 'Cues') return [s.ui.cueLoaded >= 0 ? cue(s.ui.cueLoaded) : '00: Default', cue(s.ui.cue)]
  return [s.ui.sceneLoaded >= 0 ? at(s.scenes, s.ui.sceneLoaded) : '00: Default', mode === 'Scenes' ? at(s.scenes, s.ui.scene).replace(':', '') : at(s.snippets, s.ui.snip).replace(':', '')]
}

/** The question a YES/NO box asks. */
function confirmText(s: X32State, what: string): string {
  const [kind, arg] = what.split(':')
  const cue = s.cues[Number(arg)]
  const name = cue ? cueNumber(cue.num) : ''
  if (kind === 'cue' || kind === 'delcue') return `${kind === 'cue' ? 'Load' : 'Delete'} cue ${name}?`
  if (kind === 'sys') return `${SYSTEM[Number(arg)]}?`
  if (kind === 'info') return 'No update file on USB'
  if (kind === 'load') return `Load scene ${String(Number(arg)).padStart(2, '0')}?`
  if (kind === 'save') return `Overwrite scene ${String(Number(arg)).padStart(2, '0')}?`
  if (kind === 'savebit') return `Overwrite snippet ${String(Number(arg)).padStart(2, '0')}?`
  if (kind === 'scene') return `Delete scene ${String(Number(arg)).padStart(2, '0')}?`
  return `Initialize ${INIT_ITEMS[Number(arg)] ?? ''}?`
}

function Body({ s, clock }: { s: X32State; clock: string }) {
  const { page, tab } = s.ui
  const sel = selection(s)
  switch (page) {
    case 'meters':
      return <MetersPage s={s} tab={tab} />
    case 'routing':
      return <RoutingPage s={s} />
    case 'setup':
      return tab === SETUP_TAB.scribble ? <ScribblePage s={s} /> : tab === SETUP_TAB.preamps ? <PreampsPage s={s} /> : <SetupPage s={s} clock={clock} />
    case 'library':
      return tab === 0 ? <LibraryPage s={s} /> : <LibraryTabs s={s} />
    case 'monitor':
      return <MonitorPage s={s} />
    case 'usb':
      return <UsbPage s={s} />
    case 'assign':
      return <AssignPage s={s} />
    case 'effects':
      return <EffectsPage s={s} />
    case 'mutegrp':
      return <MuteGroupPage s={s} />
    case 'utility':
      return <UtilityPage s={s} />
    case 'scenes':
      return <ScenesPage s={s} />
  }
  if (tab === 0) return <Home s={s} />
  const graph =
    tab === 2 && sel.kind === 'strip' ? <DynGraph x={20} y={126} w={300} h={240} settings={gateSettings({ ...sel.c.gate, on: true })} on={sel.c.gate.on} />
    : tab === 3 ? <DynGraph x={20} y={126} w={300} h={240} settings={dynSettings({ ...sel.c.dyn, on: true })} on={sel.c.dyn.on} />
    : tab === 4 ? <EqGraph x={20} y={126} w={760} h={240} s={s} />
    : null
  return <HomeDetail s={s} tab={tab} graph={graph} />
}
